import { Injectable, Logger } from "@nestjs/common";
import axios from "axios";
import * as crypto from "crypto";
import * as FormData from "form-data";
import { getConfig } from "src/config";
import { constants } from "src/config/constants";

const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
  getConfig();

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);

  constructor() {}

  async uploadImage(file: Express.Multer.File): Promise<string> {
    try {
      this.logger.log(`Uploading image to Cloudinary: ${file.originalname}`);

      // Generate timestamp and signature for signed upload
      const timestamp = Math.floor(Date.now() / 1000);

      // Create signature string (must be in alphabetical order)
      const params: Record<string, string | number> = {
        timestamp,
      };

      const sortedParams = Object.keys(params)
        .sort()
        .map(key => `${key}=${params[key]}`)
        .join("&");
      const stringToSign = sortedParams + CLOUDINARY_API_SECRET;
      const signature = crypto
        .createHash("sha1")
        .update(stringToSign)
        .digest("hex");

      const formData = new FormData();
      formData.append("file", file.buffer, file.originalname);
      formData.append("timestamp", timestamp.toString());
      formData.append("api_key", CLOUDINARY_API_KEY);
      formData.append("signature", signature);

      const response = await axios.post(
        `${constants.cloudinary.baseApiUrl}/${CLOUDINARY_CLOUD_NAME}/image/upload`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
          },
          timeout: 60000,
        },
      );

      const imageUrl = (response.data as { secure_url: string }).secure_url;
      this.logger.log(`Image uploaded successfully: ${imageUrl}`);

      return imageUrl;
    } catch (error) {
      this.logger.error(`Failed to upload image to Cloudinary:`, error);
      throw new Error(
        `Cloudinary upload failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
