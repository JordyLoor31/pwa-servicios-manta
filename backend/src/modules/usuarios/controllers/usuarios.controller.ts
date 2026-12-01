import { Controller, ForbiddenException, Get, Post, Body, Param, ParseUUIDPipe, Query, DefaultValuePipe, ParseIntPipe, Patch } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { UsuariosService } from '../services/usuarios.service';
import { CreateUsuarioDto } from '../dtos/create-usuario.dto';
import { UpdateEstadoUsuarioDto } from '../dtos/update-estado-usuario.dto';
import { ActualizarUsuarioDto } from '../dtos/actualizar-usuario.dto';
import { Public } from '../../auth/decorators/public.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, type AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { RolUsuario } from '../entities/usuario.entity';

@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post()
  create(@Body() createUsuarioDto: CreateUsuarioDto) {
    return this.usuariosService.createPublic(createUsuarioDto);
  }

  @Roles(RolUsuario.ADMIN)
  @Post('admin')
  createAdmin(@Body() createUsuarioDto: CreateUsuarioDto) {
    return this.usuariosService.create(createUsuarioDto);
  }

  @Roles(RolUsuario.ADMIN)
  @Get()
  findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('q', new DefaultValuePipe('')) q: string,
    @Query('rol', new DefaultValuePipe('')) rol: string,
  ) {
    const rolValido = Object.values(RolUsuario).includes(rol as RolUsuario)
      ? (rol as RolUsuario)
      : undefined;
    return this.usuariosService.findAll(page, limit, q || undefined, rolValido);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    if (user.rol !== RolUsuario.ADMIN && id !== user.id) {
      throw new ForbiddenException('Solo puedes consultar tu propio perfil');
    }
    return this.usuariosService.findOne(id);
  }

  @Patch('me')
  actualizarMiPerfil(
    @CurrentUser() user: AuthenticatedUser,
    @Body() actualizarUsuarioDto: ActualizarUsuarioDto,
  ) {
    return this.usuariosService.actualizarMiPerfil(user.id, actualizarUsuarioDto);
  }

  @Roles(RolUsuario.ADMIN)
  @Patch(':id/estado')
  cambiarEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateEstadoUsuarioDto: UpdateEstadoUsuarioDto,
  ) {
    return this.usuariosService.cambiarEstado(id, updateEstadoUsuarioDto.estado);
  }
}
