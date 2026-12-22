import { describe, expect, it, jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { MailService } from '../../mail/mail.service';
import { EstadoUsuario, RolUsuario } from '../../usuarios/entities/usuario.entity';
import { UsuariosService } from '../../usuarios/services/usuarios.service';
import { AuthService } from './auth.service';

describe('AuthService login account state', () => {
  async function crearServicio(estado: EstadoUsuario) {
    const usuario = {
      id: 'usuario-1',
      nombres: 'Ada',
      apellidos: 'Lovelace',
      email: 'ada@example.com',
      password_hash: await bcrypt.hash('password-segura', 4),
      rol: RolUsuario.CLIENTE,
      estado,
    };
    const usuariosService = {
      findByEmail: jest.fn().mockResolvedValue(usuario),
      asegurarPerfilTecnico: jest.fn().mockResolvedValue(undefined),
    };
    const jwtService = { signAsync: jest.fn().mockResolvedValue('jwt-de-prueba') };
    const service = new AuthService(
      usuariosService as unknown as UsuariosService,
      jwtService as unknown as JwtService,
      {} as ConfigService,
      {} as MailService,
    );
    return { service, jwtService };
  }

  it('rejects a suspended user at password login', async () => {
    const { service } = await crearServicio(EstadoUsuario.SUSPENDIDO);

    await expect(
      service.login({ email: 'ada@example.com', password: 'password-segura' }),
    ).rejects.toThrow('Tu cuenta está suspendida o inactiva');
  });

  it('allows an active user at password login', async () => {
    const { service, jwtService } = await crearServicio(EstadoUsuario.ACTIVO);

    await expect(
      service.login({ email: 'ada@example.com', password: 'password-segura' }),
    ).resolves.toMatchObject({ access_token: 'jwt-de-prueba' });
    expect(jwtService.signAsync).toHaveBeenCalledTimes(1);
  });
});
