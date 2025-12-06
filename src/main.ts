import { NestFactory } from "@nestjs/core";
import { AppModule } from "./modules/app/app.module";
import { getConfig } from "./config";

const { APP_PORT, FRONTEND_URL } = getConfig();

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS for frontend requests
  app.enableCors({
    origin: FRONTEND_URL,
    credentials: true,
  });

  await app.listen(APP_PORT);
}

bootstrap().catch(error => {
  console.error("Failed to bootstrap application", error);
  process.exit(1);
});
