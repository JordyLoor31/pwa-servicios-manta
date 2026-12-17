import { Transform } from 'class-transformer';
import { IsNumber, IsUUID, Max, Min } from 'class-validator';

export class VerificarCoberturaQueryDto {
  @IsUUID()
  tecnico_id: string;

  @Transform(({ value }) => (value === undefined ? undefined : Number(value)))
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @Transform(({ value }) => (value === undefined ? undefined : Number(value)))
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;
}
