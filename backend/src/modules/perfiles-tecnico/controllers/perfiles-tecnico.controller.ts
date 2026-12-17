import {
  BadRequestException,
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { PerfilesTecnicoService } from '../services/perfiles-tecnico.service';
import { CreatePerfilTecnicoDto } from '../dtos/create-perfil-tecnico.dto';
import { UpdatePerfilTecnicoDto } from '../dtos/update-perfil-tecnico.dto';
import { ReemplazarCategoriasDto } from '../dtos/reemplazar-categorias.dto';
import { ReemplazarTarifasDto } from '../dtos/reemplazar-tarifas.dto';
import { ReemplazarDisponibilidadDto } from '../dtos/reemplazar-disponibilidad.dto';
import { CrearCertificacionDto } from '../dtos/crear-certificacion.dto';
import { RevisarCertificacionDto } from '../dtos/revisar-certificacion.dto';
import { ExplorarTecnicosDto } from '../dtos/explorar-tecnicos.dto';
import { Public } from '../../auth/decorators/public.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, type AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { RolUsuario } from '../../usuarios/entities/usuario.entity';
import {
  parseCategorias,
  validarDia,
  validarFecha,
  validarUuidOpcional,
} from './perfiles-tecnico.controller.helpers';

@Controller('perfiles-tecnico')
export class PerfilesTecnicoController {
  constructor(private readonly perfilesTecnicoService: PerfilesTecnicoService) {}

  @Roles(RolUsuario.TECNICO, RolUsuario.ADMIN)
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePerfilTecnicoDto,
  ) {
    const datos = {
      ...dto,
      usuario_id: user.rol === RolUsuario.ADMIN ? dto.usuario_id : user.id,
    };
    return this.perfilesTecnicoService.create(datos);
  }

  @Roles(RolUsuario.ADMIN)
  @Get('admin')
  listarAdmin(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('q', new DefaultValuePipe('')) q: string,
  ) {
    return this.perfilesTecnicoService.listarTecnicosAdmin(page, limit, q || undefined);
  }

  @Roles(RolUsuario.ADMIN)
  @Get('admin/:usuarioId')
  detalleAdmin(@Param('usuarioId', ParseUUIDPipe) usuarioId: string) {
    return this.perfilesTecnicoService.detalleTecnicoAdmin(usuarioId);
  }

  @Public()
  @Get()
  findAll() {
    return this.perfilesTecnicoService.findAllPublic();
  }

  @Public()
  @Get('directorio')
  directorio() {
    return this.perfilesTecnicoService.directorioPublic();
  }

  @Public()
  @Get('explorar')
  explorar(@Query() dto: ExplorarTecnicosDto) {
    return this.perfilesTecnicoService.explorar(dto);
  }

  @Public()
  @Get('disponibles/horas')
  horarios(
    @Query('dia', new DefaultValuePipe(-1), ParseIntPipe) dia: number,
    @Query('categorias') categorias?: string,
    @Query('tecnico') tecnico?: string,
  ) {
    if (!validarDia(dia)) {
      return [];
    }
    validarUuidOpcional(tecnico, 'tecnico debe ser un UUID válido');
    const idsCategorias = parseCategorias(categorias);
    return this.perfilesTecnicoService.horariosDisponibles(dia, idsCategorias, tecnico);
  }

  @Public()
  @Get('disponibles/por-dia')
  porDia(
    @Query('dia', new DefaultValuePipe(-1), ParseIntPipe) dia: number,
    @Query('categorias') categorias?: string,
  ) {
    if (!validarDia(dia)) {
      return [];
    }
    const idsCategorias = parseCategorias(categorias);
    return this.perfilesTecnicoService.disponiblesPorDia(dia, idsCategorias);
  }

  @Public()
  @Get('disponibles/por-fecha')
  porFecha(
    @Query('fecha') fecha?: string,
    @Query('categorias') categorias?: string,
    @Query('tecnico') tecnico?: string,
  ) {
    validarFecha(fecha);
    validarUuidOpcional(tecnico, 'tecnico debe ser un UUID válido');
    const idsCategorias = parseCategorias(categorias);
    return this.perfilesTecnicoService.disponiblesPorFecha(fecha, idsCategorias, tecnico);
  }

  @Public()
  @Get('disponibles/horas/por-fecha')
  horasPorFecha(
    @Query('fecha') fecha?: string,
    @Query('tecnico') tecnico?: string,
    @Query('categorias') categorias?: string,
  ) {
    validarFecha(fecha);
    if (!tecnico) {
      throw new BadRequestException('tecnico es requerido y debe ser un UUID válido');
    }
    validarUuidOpcional(tecnico, 'tecnico es requerido y debe ser un UUID válido');
    const idsCategorias = parseCategorias(categorias);
    return this.perfilesTecnicoService.horariosDisponiblesPorFecha(fecha, tecnico, idsCategorias);
  }

  @Public()
  @Get('disponibles')
  disponibles(
    @Query('dia', new DefaultValuePipe(-1), ParseIntPipe) dia: number,
    @Query('hora', new DefaultValuePipe('')) hora: string,
    @Query('categorias') categorias?: string,
  ) {
    if (!validarDia(dia) || !/^\d{2}:\d{2}$/.test(hora) || hora > '23:59') {
      return this.perfilesTecnicoService.directorioPublic();
    }
    const idsCategorias = parseCategorias(categorias);
    return this.perfilesTecnicoService.disponiblesPublic(dia, hora, idsCategorias);
  }

  @Public()
  @Get(':usuarioId/perfil-publico')
  perfilPublico(@Param('usuarioId', ParseUUIDPipe) usuarioId: string) {
    return this.perfilesTecnicoService.perfilPublico(usuarioId);
  }

  @Public()
  @Get(':usuarioId')
  findOne(@Param('usuarioId', ParseUUIDPipe) usuarioId: string) {
    return this.perfilesTecnicoService.findOnePublic(usuarioId);
  }

  @Roles(RolUsuario.TECNICO, RolUsuario.ADMIN)
  @Put(':usuarioId')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Body() dto: UpdatePerfilTecnicoDto,
  ) {
    this.asegurarPropioOAdmin(user, usuarioId);
    return this.perfilesTecnicoService.update(usuarioId, dto);
  }

  @Roles(RolUsuario.ADMIN)
  @Delete(':usuarioId')
  remove(@Param('usuarioId', ParseUUIDPipe) usuarioId: string) {
    return this.perfilesTecnicoService.remove(usuarioId);
  }

  @Roles(RolUsuario.ADMIN)
  @Post(':usuarioId/verificar')
  verificar(@Param('usuarioId', ParseUUIDPipe) usuarioId: string) {
    return this.perfilesTecnicoService.verificar(usuarioId);
  }

  @Roles(RolUsuario.ADMIN)
  @Delete(':usuarioId/verificar')
  desverificar(@Param('usuarioId', ParseUUIDPipe) usuarioId: string) {
    return this.perfilesTecnicoService.desverificar(usuarioId);
  }

  @Roles(RolUsuario.TECNICO, RolUsuario.ADMIN)
  @Post(':usuarioId/servicios-completados')
  registrarServicioCompletado(
    @CurrentUser() user: AuthenticatedUser,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
  ) {
    this.asegurarPropioOAdmin(user, usuarioId);
    return this.perfilesTecnicoService.registrarServicioCompletado(usuarioId);
  }

  @Roles(RolUsuario.TECNICO, RolUsuario.ADMIN)
  @Put(':usuarioId/categorias')
  reemplazarCategorias(
    @CurrentUser() user: AuthenticatedUser,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Body() dto: ReemplazarCategoriasDto,
  ) {
    this.asegurarPropioOAdmin(user, usuarioId);
    return this.perfilesTecnicoService.reemplazarCategorias(usuarioId, dto.categoria_ids);
  }

  @Public()
  @Get(':usuarioId/categorias')
  obtenerCategorias(@Param('usuarioId', ParseUUIDPipe) usuarioId: string) {
    return this.perfilesTecnicoService.obtenerCategorias(usuarioId);
  }

  @Public()
  @Get(':usuarioId/tarifas')
  obtenerTarifas(@Param('usuarioId', ParseUUIDPipe) usuarioId: string) {
    return this.perfilesTecnicoService.obtenerTarifas(usuarioId);
  }

  @Roles(RolUsuario.TECNICO, RolUsuario.ADMIN)
  @Put(':usuarioId/tarifas')
  reemplazarTarifas(
    @CurrentUser() user: AuthenticatedUser,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Body() dto: ReemplazarTarifasDto,
  ) {
    this.asegurarPropioOAdmin(user, usuarioId);
    return this.perfilesTecnicoService.reemplazarTarifas(usuarioId, dto.tarifas);
  }

  @Public()
  @Get(':usuarioId/disponibilidad')
  obtenerDisponibilidad(@Param('usuarioId', ParseUUIDPipe) usuarioId: string) {
    return this.perfilesTecnicoService.obtenerDisponibilidad(usuarioId);
  }

  @Roles(RolUsuario.TECNICO, RolUsuario.ADMIN)
  @Put(':usuarioId/disponibilidad')
  reemplazarDisponibilidad(
    @CurrentUser() user: AuthenticatedUser,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Body() dto: ReemplazarDisponibilidadDto,
  ) {
    this.asegurarPropioOAdmin(user, usuarioId);
    return this.perfilesTecnicoService.reemplazarDisponibilidad(usuarioId, dto.disponibilidad);
  }

  @Roles(RolUsuario.TECNICO, RolUsuario.ADMIN)
  @Delete(':usuarioId/disponibilidad')
  eliminarDisponibilidad(
    @CurrentUser() user: AuthenticatedUser,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
  ) {
    this.asegurarPropioOAdmin(user, usuarioId);
    return this.perfilesTecnicoService.eliminarDisponibilidad(usuarioId);
  }

  @Roles(RolUsuario.TECNICO, RolUsuario.ADMIN)
  @Get(':usuarioId/certificaciones')
  obtenerCertificaciones(
    @CurrentUser() user: AuthenticatedUser,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
  ) {
    this.asegurarPropioOAdmin(user, usuarioId);
    return this.perfilesTecnicoService.obtenerCertificaciones(usuarioId);
  }

  @Roles(RolUsuario.TECNICO, RolUsuario.ADMIN)
  @Post(':usuarioId/certificaciones')
  agregarCertificacion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Body() dto: CrearCertificacionDto,
  ) {
    this.asegurarPropioOAdmin(user, usuarioId);
    return this.perfilesTecnicoService.agregarCertificacion(usuarioId, dto);
  }

  @Roles(RolUsuario.TECNICO, RolUsuario.ADMIN)
  @Delete(':usuarioId/certificaciones/:certificacionId')
  eliminarCertificacion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Param('certificacionId', ParseUUIDPipe) certificacionId: string,
  ) {
    this.asegurarPropioOAdmin(user, usuarioId);
    return this.perfilesTecnicoService.eliminarCertificacion(usuarioId, certificacionId);
  }

  @Roles(RolUsuario.ADMIN)
  @Put(':usuarioId/certificaciones/:certificacionId/revisar')
  revisarCertificacion(
    @Param('certificacionId', ParseUUIDPipe) certificacionId: string,
    @Body() dto: RevisarCertificacionDto,
  ) {
    return this.perfilesTecnicoService.revisarCertificacion(certificacionId, dto);
  }

  private asegurarPropioOAdmin(user: AuthenticatedUser, usuarioId: string) {
    if (user.rol !== RolUsuario.ADMIN && usuarioId !== user.id) {
      throw new ForbiddenException('Solo puedes gestionar tu propio perfil');
    }
  }
}
