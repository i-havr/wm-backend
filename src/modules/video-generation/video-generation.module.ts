import { Module } from "@nestjs/common";
import { VideoGenerationController } from "./video-generation.controller";
import { VideoGenerationService } from "./video-generation.service";
import { PixverseService } from "../pixverse/pixverse.service";
import { CloudinaryService } from "../cloudinary/cloudinary.service";

@Module({
  imports: [],
  controllers: [VideoGenerationController],
  providers: [VideoGenerationService, PixverseService, CloudinaryService],
  exports: [VideoGenerationService],
})
export class VideoGenerationModule {}
