import { IsNumber, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class RecurringItemDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  itemName: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  quantity: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;
}
