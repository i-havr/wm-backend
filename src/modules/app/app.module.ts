import { MiddlewareConsumer, Module } from "@nestjs/common";
import { VideoGenerationModule } from "src/modules/video-generation/video-generation.module";
import { AppLoggerMiddleware } from "./app.middleware";

@Module({
  imports: [VideoGenerationModule],
  controllers: [],
  providers: [],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(AppLoggerMiddleware).forRoutes("*");
  }
}
