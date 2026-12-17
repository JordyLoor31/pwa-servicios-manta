import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDefined,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export enum OrdenExplorarTecnicos {
  CERCANIA = 'cercania',
  CALIFICACION = 'calificacion',
  TARIFA = 'tarifa',
}

export class ExplorarTecnicosDto {
  @IsOptional()
  @IsUUID('4')
  categoria_id?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  calificacion_min?: number;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  verificado?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ValidateIf((dto: ExplorarTecnicosDto) => dto.lng !== undefined)
  @IsDefined()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @ValidateIf((dto: ExplorarTecnicosDto) => dto.lat !== undefined)
  @IsDefined()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @IsOptional()
  @IsEnum(OrdenExplorarTecnicos)
  orden?: OrdenExplorarTecnicos;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  limit = 12;
}
