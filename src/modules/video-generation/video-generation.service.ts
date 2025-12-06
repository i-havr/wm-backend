import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { PixverseService } from "../pixverse/pixverse.service";
import { CloudinaryService } from "../cloudinary/cloudinary.service";

export interface ImagePair {
  image_before: Express.Multer.File;
  image_after: Express.Multer.File;
}

@Injectable()
export class VideoGenerationService {
  private readonly logger = new Logger(VideoGenerationService.name);

  constructor(
    private pixverseService: PixverseService,
    private cloudinaryService: CloudinaryService,
  ) {}

  async generateThenAndNowVideo(
    files: Express.Multer.File[],
    pairsCount: string,
  ): Promise<{
    allVideoUrls: string[];
  }> {
    if (!files || files.length === 0) {
      throw new BadRequestException("No files uploaded");
    }

    const count = parseInt(pairsCount, 10);

    if (isNaN(count) || count <= 0) {
      throw new BadRequestException("Invalid pairs_count");
    }

    // Group files into pairs
    const imagePairs: ImagePair[] = [];

    for (let i = 0; i < count; i++) {
      const imageBefore = files.find(
        file => file.fieldname === `image_before_${i}`,
      );

      const imageAfter = files.find(
        file => file.fieldname === `image_after_${i}`,
      );

      if (!imageBefore || !imageAfter) {
        throw new BadRequestException(
          `Missing images for pair ${i + 1}. Expected image_before_${i} and image_after_${i}`,
        );
      }

      imagePairs.push({
        image_before: imageBefore,
        image_after: imageAfter,
      });
    }

    this.logger.log("Starting video generation process");
    this.logger.log(`Total image pairs to process: ${imagePairs.length}`);

    // console.log("HERE =================");
    // return {
    //   allVideoUrls: [],
    // };

    try {
      const videos: string[] = [];

      for (let i = 0; i < imagePairs.length; i++) {
        const pair = imagePairs[i];
        this.logger.log(`Processing image pair ${i + 1}/${imagePairs.length}`);

        // Upload images to Cloudinary
        this.logger.log(`Uploading image_before to Cloudinary...`);
        const imageBeforeUrl = await this.cloudinaryService.uploadImage(
          pair.image_before,
        );

        this.logger.log(`Uploading image_after to Cloudinary...`);
        const imageAfterUrl = await this.cloudinaryService.uploadImage(
          pair.image_after,
        );

        this.logger.log(
          `Images uploaded: before=${imageBeforeUrl}, after=${imageAfterUrl}`,
        );

        // Upload images to Pixverse
        this.logger.log(`Uploading images to Pixverse...`);
        const firstFrameImgId =
          await this.pixverseService.uploadImage(imageBeforeUrl);
        const lastFrameImgId =
          await this.pixverseService.uploadImage(imageAfterUrl);

        // Create transition video
        const prompt = `Smooth transition of the character. The character transforms naturally over time.`;
        this.logger.log(`Creating transition video for pair ${i + 1}...`);
        const videoId = await this.pixverseService.createTransition(
          firstFrameImgId,
          lastFrameImgId,
          prompt,
          8, // 8 seconds duration
          "540p",
        );

        // Wait for video completion
        const transitionVideoUrl =
          await this.pixverseService.waitForVideoCompletion(videoId);

        this.logger.log(
          `Video generated successfully for pair ${i + 1}: ${transitionVideoUrl}`,
        );

        videos.push(transitionVideoUrl);
      }

      return {
        allVideoUrls: videos,
      };
    } catch (error) {
      this.logger.error("Video generation failed:", error);
      throw new Error(
        `Video generation failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
