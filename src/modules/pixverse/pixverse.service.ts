import { Injectable, Logger } from "@nestjs/common";
import axios, { AxiosInstance } from "axios";
import { spawn } from "child_process";
import * as fs from "fs";

import { constants } from "src/config/constants";
import { getConfig } from "src/config";

const { PIXVERSE_API_KEY } = getConfig();

interface PixverseUploadResponse {
  ErrCode: number;
  ErrMsg: string;
  Resp: {
    img_id: number;
  };
}

interface PixverseTransitionResponse {
  ErrCode: number;
  ErrMsg: string;
  Resp: {
    video_id: number;
  };
}

interface PixverseStatusResponse {
  ErrCode: number;
  ErrMsg: string;
  Resp: {
    status: number;
    url?: string;
    // Other fields from documentation
    create_time?: string;
    id?: number;
    modify_time?: string;
    negative_prompt?: string;
    outputHeight?: number;
    outputWidth?: number;
    prompt?: string;
    resolution_ratio?: number;
    seed?: number;
    size?: number;
    style?: string;
  };
}

@Injectable()
export class PixverseService {
  private readonly logger = new Logger(PixverseService.name);
  private readonly httpClient: AxiosInstance;
  private readonly baseUrl = constants.pixverse.baseApiUrl;

  constructor() {
    this.httpClient = axios.create({
      baseURL: this.baseUrl,
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 60000, // 60 seconds timeout for video generation
    });
  }

  async uploadImage(imageUrl: string): Promise<number> {
    try {
      this.logger.log(`Uploading image: ${imageUrl}`);

      // Download image
      const imageResponse = await axios.get(imageUrl, {
        responseType: "arraybuffer",
        timeout: 30000,
      });

      // Save image to temporary file
      const buffer = Buffer.from(imageResponse.data);
      const tempFileName = `/tmp/pixverse_image_${Date.now()}.jpg`;
      fs.writeFileSync(tempFileName, buffer);

      try {
        // Use curl to upload the image (more reliable for multipart/form-data)
        const traceId = this.generateTraceId();
        const curlArgs = [
          "-X",
          "POST",
          `${this.baseUrl}/openapi/v2/image/upload`,
          "-H",
          `API-KEY: ${PIXVERSE_API_KEY}`,
          "-H",
          `Ai-Trace-Id: ${traceId}`,
          "-F",
          `image=@${tempFileName}`,
          "-s", // silent mode
        ];

        this.logger.log(
          `Executing curl with args: ${curlArgs
            .join(" ")
            .replace(/API-KEY: [^\s]+/, "API-KEY: ***")}`,
        );

        const response = await new Promise<string>((resolve, reject) => {
          const curl = spawn("curl", curlArgs, {
            stdio: ["pipe", "pipe", "pipe"],
          });

          let stdout = "";
          let stderr = "";

          curl.stdout.on("data", (data: Buffer) => {
            stdout += data.toString();
          });

          curl.stderr.on("data", (data: Buffer) => {
            stderr += data.toString();
          });

          curl.on("close", code => {
            if (code === 0) {
              resolve(stdout);
            } else {
              reject(new Error(`Curl failed with code ${code}: ${stderr}`));
            }
          });

          curl.on("error", error => {
            reject(error);
          });
        });

        // Parse JSON response
        const parsedResponse = JSON.parse(response) as PixverseUploadResponse;

        if (parsedResponse.ErrCode !== 0) {
          this.logger.error(`Pixverse upload response:`, parsedResponse);
          throw new Error(
            `Pixverse upload failed: ${parsedResponse.ErrMsg || "Unknown error"}`,
          );
        }

        this.logger.log(
          `Image uploaded successfully, ID: ${parsedResponse.Resp.img_id}`,
        );
        return parsedResponse.Resp.img_id;
      } finally {
        // Clean up temporary file
        try {
          fs.unlinkSync(tempFileName);
        } catch (cleanupError) {
          this.logger.warn(
            `Failed to clean up temp file ${tempFileName}:`,
            cleanupError,
          );
        }
      }
    } catch (error) {
      this.logger.error(`Failed to upload image ${imageUrl}:`, error);
      throw new Error(
        `Image upload failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async createTransition(
    firstFrameImgId: number,
    lastFrameImgId: number,
    prompt: string,
    duration: number = 5,
    quality: string = "540p",
    aspectRatio?: string,
  ): Promise<number> {
    try {
      this.logger.log(
        `Creating transition between images ${firstFrameImgId} and ${lastFrameImgId}`,
      );

      const requestData: any = {
        prompt,
        model: "v4",
        duration,
        quality,
        first_frame_img: firstFrameImgId,
        last_frame_img: lastFrameImgId,
        seed: 0,
      };

      // Note: transition API doesn't support aspect_ratio, only text-to-video API does
      if (aspectRatio) {
        this.logger.warn(
          `Aspect ratio ${aspectRatio} requested but transition API doesn't support it. Video will be generated in default format and converted by Shotstack.`,
        );
      }

      const response = await this.httpClient.post<PixverseTransitionResponse>(
        "/openapi/v2/video/transition/generate",
        requestData,
        {
          headers: {
            "API-KEY": PIXVERSE_API_KEY,
            "Ai-Trace-Id": this.generateTraceId(),
          },
        },
      );

      if (response.data.ErrCode !== 0) {
        throw new Error(`Pixverse transition failed: ${response.data.ErrMsg}`);
      }

      this.logger.log(
        `Transition created successfully, video ID: ${response.data.Resp.video_id}`,
      );
      return response.data.Resp.video_id;
    } catch (error) {
      this.logger.error("Failed to create transition:", error);
      throw error;
    }
  }

  async getVideoStatus(
    videoId: number,
  ): Promise<{ status: string; videoUrl?: string }> {
    try {
      const response = await this.httpClient.get<PixverseStatusResponse>(
        `/openapi/v2/video/result/${videoId}`,
        {
          headers: {
            "API-KEY": PIXVERSE_API_KEY,
            "Ai-Trace-Id": this.generateTraceId(),
          },
        },
      );

      if (response.data.ErrCode !== 0) {
        throw new Error(`Failed to get video status: ${response.data.ErrMsg}`);
      }

      // Convert numeric status to string status
      let statusString: string;
      const numericStatus = response.data.Resp.status;

      switch (numericStatus) {
        case 1:
          statusString = "done";
          break;
        case 5:
          statusString = "generating";
          break;
        case 7:
          statusString = "failed"; // Contents moderation failed
          break;
        case 8:
          statusString = "failed"; // Generation failed
          break;
        default:
          statusString = "unknown";
      }

      return {
        status: statusString,
        videoUrl: response.data.Resp.url,
      };
    } catch (error) {
      this.logger.error(`Failed to get video status for ID ${videoId}:`, error);
      throw error;
    }
  }

  async waitForVideoCompletion(
    videoId: number,
    maxAttempts: number = 60,
  ): Promise<string> {
    this.logger.log(`Waiting for video ${videoId} to complete...`);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const { status, videoUrl } = await this.getVideoStatus(videoId);

      if (status === "done" && videoUrl) {
        this.logger.log(`Video ${videoId} completed successfully`);
        return videoUrl;
      }

      if (status === "failed") {
        throw new Error(`Video generation failed for ID ${videoId}`);
      }

      this.logger.log(
        `Video ${videoId} status: ${status}, attempt ${attempt}/${maxAttempts}`,
      );
      await this.sleep(5000); // Wait 5 seconds before next check
    }

    throw new Error(`Video generation timeout for ID ${videoId}`);
  }

  private generateTraceId(): string {
    return `trace-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
