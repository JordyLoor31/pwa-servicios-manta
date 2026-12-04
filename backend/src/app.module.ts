import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsuariosModule } from './modules/usuarios/usuarios.module';
import { PerfilesTecnicoModule } from './modules/perfiles-tecnico/perfiles-tecnico.module';
import { CategoriasModule } from './modules/categorias/categorias.module';
import { DireccionesModule } from './modules/direcciones/direcciones.module';
import { SolicitudesModule } from './modules/solicitudes/solicitudes.module';
import { PagosModule } from './modules/pagos/pagos.module';
import { ChatModule } from './modules/chat/chat.module';
import { NotificacionesModule } from './modules/notificaciones/notificaciones.module';
import { NotificacionesPushModule } from './modules/notificaciones-push/notificaciones-push.module';
import { AuthModule } from './modules/auth/auth.module';
import { MailModule } from './modules/mail/mail.module';
import { ReportesModule } from './modules/reportes/reportes.module';
import { Usuario } from './modules/usuarios/entities/usuario.entity';
import { PerfilTecnico } from './modules/perfiles-tecnico/entities/perfil-tecnico.entity';
import { DisponibilidadTecnico } from './modules/perfiles-tecnico/entities/disponibilidad-tecnico.entity';
import { CertificacionTecnico } from './modules/perfiles-tecnico/entities/certificacion-tecnico.entity';
import { TecnicoCategoria } from './modules/perfiles-tecnico/entities/tecnico-categoria.entity';
import { TarifaTecnico } from './modules/perfiles-tecnico/entities/tarifa-tecnico.entity';
import { CategoriaServicio } from './modules/categorias/entities/categoria-servicio.entity';
import { Direccion } from './modules/direcciones/entities/direccion.entity';
import { Solicitud } from './modules/solicitudes/entities/solicitud.entity';
import { PostulacionSolicitud } from './modules/solicitudes/entities/postulacion-solicitud.entity';
import { SolicitudCategoria } from './modules/solicitudes/entities/solicitud-categoria.entity';
import { SuscripcionPush } from './modules/notificaciones-push/entities/suscripcion-push.entity';
import { ReservaServicio } from './modules/solicitudes/entities/reserva-servicio.entity';
import { CalificacionTecnico } from './modules/solicitudes/entities/calificacion-tecnico.entity'; 
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100,
      },
    ]),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const databaseUrl = config.get<string>('DATABASE_URL');
        const entities = [
          Usuario,
          PerfilTecnico,
          DisponibilidadTecnico,
          CertificacionTecnico,
          TecnicoCategoria,
          TarifaTecnico,
          CategoriaServicio,
          Direccion,
          Solicitud,
          PostulacionSolicitud,
          SolicitudCategoria,
          ReservaServicio,
          CalificacionTecnico,
          SuscripcionPush,
        ];
        if (databaseUrl) {
          return {
            type: 'postgres',
            url: databaseUrl,
            ssl: { rejectUnauthorized: true },
            entities,
            synchronize: false,
          };
        }

        return {
          type: 'postgres',
          host: config.get<string>('DB_HOST'),
          port: config.get<number>('DB_PORT'),
          username: config.get<string>('DB_USER'),
          password: config.get<string>('DB_PASS'),
          database: config.get<string>('DB_NAME'),
          entities,
          synchronize: false,
        };
      },
    }),
    UsuariosModule,
    AuthModule,
    MailModule,
    PerfilesTecnicoModule,
    CategoriasModule,
    DireccionesModule,
    SolicitudesModule,
    PagosModule,
    ChatModule,
    NotificacionesModule,
    NotificacionesPushModule,
    ReportesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
