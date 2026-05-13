import { IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class AdjustStockDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  delta: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
