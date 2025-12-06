import { IsNumber } from 'class-validator';

export class TimePassageDto {
  @IsNumber()
  pairs_count: number;
}
