import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsUUID,
  Matches,
  Validate,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { EstadoSolicitud } from '../../solicitudes/entities/solicitud.entity';

@ValidatorConstraint({ name: 'rangoFechasValido', async: false })
class RangoFechasValido implements ValidatorConstraintInterface {
  validate(_hasta: string | undefined, args: ValidationArguments) {
    const filtros = args.object as ReportesFiltrosDto;
    return !filtros.desde || !filtros.hasta || filtros.desde <= filtros.hasta;
  }

  defaultMessage() {
    return 'La fecha desde no puede ser posterior a la fecha hasta';
  }
}

export class ReportesFiltrosDto {
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  desde?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @Validate(RangoFechasValido)
  hasta?: string;

  @IsOptional()
  @IsUUID()
  categoria?: string;

  @IsOptional()
  @IsEnum(EstadoSolicitud)
  estado?: EstadoSolicitud;
}
