import {
  Body,
  Controller,
  Post,
  UploadedFiles,
  UseInterceptors,
} from "@nestjs/common";
import { VideoGenerationService } from "./video-generation.service";
import { AnyFilesInterceptor } from "@nestjs/platform-express";

@Controller("api/video-generation")
export class VideoGenerationController {
  constructor(
    private readonly videoGenerationService: VideoGenerationService,
  ) {}

  @Post("then-and-now")
  @UseInterceptors(AnyFilesInterceptor())
  async generateThenAndNowVideo(
    @UploadedFiles() files: Express.Multer.File[],
    @Body("pairs_count") pairsCount: string,
  ) {
    return this.videoGenerationService.generateThenAndNowVideo(
      files,
      pairsCount,
    );
  }
}
