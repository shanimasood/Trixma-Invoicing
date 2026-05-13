import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class BillEntriesDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  entryIds: string[];
}
