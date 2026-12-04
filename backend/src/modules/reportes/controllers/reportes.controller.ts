import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../auth/decorators/roles.decorator';
import { RolUsuario } from '../../usuarios/entities/usuario.entity';
import { ReportesFiltrosDto } from '../dtos/reportes-filtros.dto';
import { ReportesService } from '../services/reportes.service';

@Controller('reportes')
@Roles(RolUsuario.ADMIN)
export class ReportesController {
  constructor(private readonly reportesService: ReportesService) {}

  @Get('resumen')
  resumen(@Query() filtros: ReportesFiltrosDto) {
    return this.reportesService.obtenerResumen(filtros);
  }

  @Get('solicitudes')
  solicitudes(@Query() filtros: ReportesFiltrosDto) {
    return this.reportesService.listarSolicitudes(filtros);
  }

  @Get('demanda-categoria')
  demandaPorCategoria(@Query() filtros: ReportesFiltrosDto) {
    return this.reportesService.obtenerDemandaPorCategoria(filtros);
  }

  @Get('tiempos-servicio')
  tiemposServicio(@Query() filtros: ReportesFiltrosDto) {
    return this.reportesService.obtenerTiemposServicio(filtros);
  }
}
