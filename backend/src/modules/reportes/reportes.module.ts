import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriaServicio } from '../categorias/entities/categoria-servicio.entity';
import { CalificacionTecnico } from '../solicitudes/entities/calificacion-tecnico.entity';
import { Solicitud } from '../solicitudes/entities/solicitud.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { ReportesController } from './controllers/reportes.controller';
import { ReportesService } from './services/reportes.service';

@Module({
  imports: [TypeOrmModule.forFeature([Solicitud, Usuario, CalificacionTecnico, CategoriaServicio])],
  controllers: [ReportesController],
  providers: [ReportesService],
})
export class ReportesModule {}
