import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class RevisarNoLlegadaDto {
  @IsIn(['confirmada', 'descartada'])
  decision: 'confirmada' | 'descartada';

  @IsString()
  @MaxLength(500)
  @IsOptional()
  nota?: string;
}
