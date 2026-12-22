import { describe, expect, it, jest } from '@jest/globals';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { EstadoUsuario, RolUsuario } from '../../usuarios/entities/usuario.entity';
import { UsuariosService } from '../../usuarios/services/usuarios.service';
import { JwtAuthGuard } from './jwt-auth.guard';

function createContext() {
  const request = {
    headers: { authorization: 'Bearer jwt-de-prueba' },
  };
  const context = {
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
  return { context, request };
}

describe('JwtAuthGuard account state', () => {
  function crearGuard(estado: EstadoUsuario) {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const jwtService = {
      verifyAsync: jest.fn().mockResolvedValue({
        sub: 'usuario-1',
        email: 'token@example.com',
        rol: RolUsuario.CLIENTE,
      }),
    };
    const usuariosService = {
      findOne: jest.fn().mockResolvedValue({
        id: 'usuario-1',
        email: 'usuario-actual@example.com',
        rol: RolUsuario.TECNICO,
        estado,
      }),
    };
    const guard = new JwtAuthGuard(
      reflector,
      jwtService as unknown as JwtService,
      usuariosService as unknown as UsuariosService,
    );
    return { guard, usuariosService };
  }

  it('rejects a valid token belonging to a suspended user', async () => {
    const { guard, usuariosService } = crearGuard(EstadoUsuario.SUSPENDIDO);
    const { context } = createContext();

    await expect(guard.canActivate(context)).rejects.toThrow(
      'Tu cuenta está suspendida o inactiva',
    );
    expect(usuariosService.findOne).toHaveBeenCalledWith('usuario-1');
  });

  it('accepts a valid token belonging to an active user and uses current account data', async () => {
    const { guard } = crearGuard(EstadoUsuario.ACTIVO);
    const { context, request } = createContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request).toHaveProperty('user', {
      id: 'usuario-1',
      email: 'usuario-actual@example.com',
      rol: RolUsuario.TECNICO,
    });
  });
});
