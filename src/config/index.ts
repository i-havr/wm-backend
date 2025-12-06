import "reflect-metadata";
import "dotenv/config";

import { Expose, plainToClass } from "class-transformer";
import { IsNotEmpty, IsString } from "class-validator";

export class ConfigDto {
  @Expose()
  @IsString()
  @IsNotEmpty()
  APP_PORT!: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  FRONTEND_URL!: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  PIXVERSE_API_KEY!: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  CLOUDINARY_CLOUD_NAME!: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  CLOUDINARY_API_KEY!: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  CLOUDINARY_API_SECRET!: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  APP_FEATURE_SWAGGER: string;
}

export enum EConfigKeys {
  APP_PORT = "APP_PORT",
  FRONTEND_URL = "FRONTEND_URL",

  PIXVERSE_API_KEY = "PIXVERSE_API_KEY",

  CLOUDINARY_CLOUD_NAME = "CLOUDINARY_CLOUD_NAME",
  CLOUDINARY_API_KEY = "CLOUDINARY_API_KEY",
  CLOUDINARY_API_SECRET = "CLOUDINARY_API_SECRET",

  APP_FEATURE_SWAGGER = "APP_FEATURE_SWAGGER",
}

export const getConfig = (): ConfigDto => {
  const config = plainToClass(ConfigDto, process.env, {
    enableImplicitConversion: true,
    excludeExtraneousValues: true,
  });

  return config;
};
