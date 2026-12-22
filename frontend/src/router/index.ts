import { createRouter, createWebHistory } from 'vue-router'
import { tieneToken, leerUsuario, type RolUsuario } from '../composables/auth/useAuthz'
import { obtenerConfiguracion } from '../composables/auth/useOnboarding'

const CLAVE_GUIA_SESION = 'configuracion_guiada'

declare module 'vue-router' {
  interface RouteMeta {
    publica?: boolean
    permitirSesion?: boolean
    roles?: RolUsuario[]
    etiqueta?: string
  }
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('../views/home/HomeView.vue'), meta: { publica: true } },
    {
      path: '/tecnico/:id',
      name: 'tecnico-publico',
      component: () => import('../views/perfil/TecnicoPerfilPublicoView.vue'),
      meta: { publica: true, permitirSesion: true, etiqueta: 'Perfil del técnico' },
    },
    {
      path: '/directorio',
      name: 'directorio-tecnicos',
      component: () => import('../views/tecnicos/DirectorioTecnicosView.vue'),
      meta: { roles: ['cliente'], etiqueta: 'Técnicos' },
    },
    { path: '/perfil', name: 'perfil', component: () => import('../views/perfil/PerfilTecnicoView.vue'), meta: { roles: ['tecnico'] } },
    { path: '/categorias', name: 'categorias', component: () => import('../views/admin/CategoriasView.vue'), meta: { roles: ['admin'] } },
    { path: '/usuarios', name: 'usuarios', component: () => import('../views/admin/UsuariosView.vue'), meta: { roles: ['admin'] } },
    // La gestión de técnicos vive ahora en Gestión de usuarios (filtro "Técnicos").
    { path: '/tecnicos', name: 'tecnicos', redirect: { name: 'usuarios', query: { tipo: 'tecnico' } } },
    {
      path: '/admin/inasistencias',
      name: 'admin-inasistencias',
      component: () => import('../views/admin/InasistenciasView.vue'),
      meta: { roles: ['admin'], etiqueta: 'Reportes de inasistencia' },
    },
    {
      path: '/reportes',
      name: 'reportes',
      component: () => import('../views/admin/ReportesView.vue'),
      meta: { roles: ['admin'], etiqueta: 'Reportes' },
    },
    {
      path: '/direcciones',
      name: 'direcciones',
      component: () => import('../views/direcciones/MisDireccionesView.vue'),
      meta: { roles: ['cliente', 'tecnico', 'admin'] },
    },
    {
      path: '/disponibilidad',
      name: 'disponibilidad',
      component: () => import('../views/disponibilidad/MiDisponibilidadView.vue'),
      meta: { roles: ['tecnico'] },
    },
    {
      path: '/solicitudes',
      name: 'solicitudes',
      component: () => import('../views/solicitudes/MisSolicitudesView.vue'),
      meta: { roles: ['cliente'] },
    },
    {
      path: '/solicitudes/recibidas',
      name: 'solicitudes-recibidas',
      component: () => import('../views/solicitudes/SolicitudesRecibidasView.vue'),
      meta: { roles: ['tecnico'] },
    },
    {
      path: '/solicitudes/:id',
      name: 'solicitud-detalle',
      component: () => import('../views/solicitudes/SolicitudDetalleView.vue'),
      meta: { roles: ['cliente', 'tecnico', 'admin'], etiqueta: 'Detalle de solicitud' },
    },
    {
      path: '/certificaciones',
      name: 'certificaciones',
      component: () => import('../views/certificaciones/MisCertificacionesView.vue'),
      meta: { roles: ['tecnico'] },
    },
    { path: '/login', name: 'login', component: () => import('../views/auth/LoginView.vue'), meta: { publica: true } },
    { path: '/registro', name: 'registro', component: () => import('../views/auth/RegisterView.vue'), meta: { publica: true } },
    {
      path: '/privacidad',
      name: 'privacidad',
      component: () => import('../views/auth/PrivacidadView.vue'),
      meta: { publica: true, permitirSesion: true, etiqueta: 'Aviso de privacidad' },
    },
    {
      path: '/configuracion-inicial',
      name: 'configuracion-inicial',
      component: () => import('../views/auth/OnboardingView.vue'),
      meta: { roles: ['cliente', 'tecnico'], etiqueta: 'Configuración inicial' },
    },
    { path: '/recuperar', name: 'recuperar', component: () => import('../views/auth/RecuperarPasswordView.vue'), meta: { publica: true } },
    { path: '/resetear', name: 'resetear', component: () => import('../views/auth/ResetPasswordView.vue'), meta: { publica: true } },
    {
      path: '/cuenta',
      name: 'cuenta',
      component: () => import('../views/auth/MiCuentaView.vue'),
      meta: { roles: ['cliente', 'tecnico', 'admin'] },
    },
  ],
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { top: 0 }
  },
})

function tieneSesion() {
  return Boolean(tieneToken() && leerUsuario())
}

router.beforeEach(async (to) => {
  const esPublica = to.meta.publica === true

  if (tieneSesion() && esPublica && !to.meta.permitirSesion && to.name !== 'home') {
    return { name: 'home' }
  }
  if (!tieneSesion() && !esPublica) {
    return { name: 'login' }
  }

  const usuario = leerUsuario()
  const roles = to.meta.roles
  if (roles?.length) {
    if (!usuario || !roles.includes(usuario.rol)) {
      return { name: 'home' }
    }
  }

  // Al entrar a la app, guía a las cuentas incompletas al asistente de configuración
  // (una vez por sesión; después se les recuerda con la alerta y al intentar solicitar/postular).
  if (to.name === 'home' && usuario && usuario.rol !== 'admin') {
    if (sessionStorage.getItem(CLAVE_GUIA_SESION) !== usuario.id) {
      const estado = await obtenerConfiguracion(usuario)
      if (estado) sessionStorage.setItem(CLAVE_GUIA_SESION, usuario.id)
      if (estado && !estado.completo) return { name: 'configuracion-inicial' }
    }
  }
})

export default router