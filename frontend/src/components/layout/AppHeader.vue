<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Avatar from 'primevue/avatar'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Menu from 'primevue/menu'
import { usePWAInstall } from '../../composables/usePWAInstall'
import OverlayBadge from 'primevue/overlaybadge'
import Popover from 'primevue/popover'
import AppBreadcrumb from './AppBreadcrumb.vue'
import AppProgressSpinner from './AppProgressSpinner.vue'
import { useTheme } from '../../composables/useTheme'
import { useSidebar } from '../../composables/useSidebar'
import { useAuthz, cerrarSesion } from '../../composables/auth/useAuthz'
import { usarNotificaciones, limpiarNotificacionesNuevas, type Notificacion } from '../../composables/notificaciones/useNotificaciones'

const props = defineProps<{
  etiquetaPerfilTecnico?: string
}>()

const router = useRouter()
const saliendo = ref(false)
const { isDark, toggle } = useTheme()
const { abrirMenuMovil } = useSidebar()
const { canInstall, promptInstall } = usePWAInstall()
const { usuario, hasAnyRole } = useAuthz()
const { solicitudesNuevas, notificaciones, marcarComoLeida, marcarTodasComoLeidas } = usarNotificaciones()

const popoverRef = ref<InstanceType<typeof Popover> | null>(null)
const menuUsuarioRef = ref<InstanceType<typeof Menu> | null>(null)
const notificacionSeleccionada = ref<Notificacion | null>(null)
const detalleNotificacionVisible = ref(false)

const autenticado = computed(() => hasAnyRole('cliente', 'tecnico', 'admin'))

function togglePopover(event: MouseEvent) {
  popoverRef.value?.toggle(event)
}

function toggleMenuUsuario(event: MouseEvent) {
  menuUsuarioRef.value?.toggle(event)
}

const iniciales = computed(() => {
  const u = usuario.value
  if (!u) return 'CA'
  return `${u.nombres?.[0] ?? ''}${u.apellidos?.[0] ?? ''}`.toUpperCase()
})

const rolLabel = computed(() => {
  switch (usuario.value?.rol) {
    case 'tecnico':
      return 'Técnico'
    case 'admin':
      return 'Administrador'
    default:
      return 'Cliente'
  }
})

const opcionesUsuario = computed(() => [
  { label: 'Mi cuenta', icon: 'pi pi-user', command: () => navegar('/cuenta') },
  { label: 'Mis direcciones', icon: 'pi pi-map-marker', command: () => navegar('/direcciones') },
  ...(canInstall.value ? [{ label: 'Instalar la app', icon: 'pi pi-download', command: promptInstall }] : []),
  { separator: true },
  {
    label: isDark.value ? 'Modo claro' : 'Modo oscuro',
    icon: isDark.value ? 'pi pi-sun' : 'pi pi-moon',
    command: toggle,
  },
  { separator: true },
  { label: 'Cerrar sesión', icon: 'pi pi-sign-out', class: 'menu-item-danger', command: logout },
])

function navegar(ruta: string) {
  if (ruta === router.currentRoute.value.path) return
  void router.push(ruta)
}

function irARecibidas() {
  limpiarNotificacionesNuevas()
  popoverRef.value?.hide()
  if (router.currentRoute.value.path !== '/solicitudes/recibidas') {
    void router.push('/solicitudes/recibidas')
  }
}

function irANotificacion(notif: Notificacion) {
  marcarComoLeida(notif.id)
  notificacionSeleccionada.value = notif
  detalleNotificacionVisible.value = true
  popoverRef.value?.hide()
}

function verSolicitudNotificacion() {
  detalleNotificacionVisible.value = false
  void router.push(`/solicitudes/${notificacionSeleccionada.value?.solicitudId}`)
}

function horaNotificacion(fecha: Date) {
  return fecha.toLocaleTimeString('es-EC', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Guayaquil',
  })
}

function logout() {
  saliendo.value = true
  cerrarSesion()
  router.push('/login')
}
</script>

<template>
  <div class="contents">
    <div
      v-if="saliendo"
      class="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--color-cloud)]/80 backdrop-blur-sm"
    >
      <AppProgressSpinner />
    </div>
    <header class="app-header">
      <div class="flex h-full items-center gap-2 px-3 sm:gap-3 sm:px-6">
        <Button
          v-if="autenticado"
          icon="pi pi-bars"
          text
          rounded
          severity="secondary"
          aria-label="Abrir menú"
          class="lg:!hidden"
          @click="abrirMenuMovil"
        />

        <RouterLink
          to="/"
          class="flex shrink-0 items-center gap-2"
          :class="{ 'lg:hidden': autenticado }"
          aria-label="CamelloApp, ir al inicio"
        >
          <img src="/logo-camello.webp" alt="" width="32" height="32" class="h-8 w-8 rounded-lg" />
          <span class="hidden text-[1.05rem] font-bold tracking-tight text-ink sm:inline">CamelloApp</span>
        </RouterLink>

        <AppBreadcrumb
          v-if="autenticado"
          :etiqueta-perfil-tecnico="props.etiquetaPerfilTecnico"
          class="min-w-0 flex-1"
        />
        <div v-else class="flex-1" />

        <div class="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <Button
            v-tooltip.bottom="isDark ? 'Modo claro' : 'Modo oscuro'"
            :icon="isDark ? 'pi pi-sun' : 'pi pi-moon'"
            text
            rounded
            severity="secondary"
            :aria-label="isDark ? 'Activar modo claro' : 'Activar modo oscuro'"
            class="!hidden sm:!inline-flex"
            @click="toggle"
          />

          <template v-if="autenticado">
            <OverlayBadge
              v-if="solicitudesNuevas > 0"
              :value="solicitudesNuevas > 9 ? '9+' : solicitudesNuevas"
              severity="danger"
              size="small"
              class="header-badge"
            >
              <Button
                icon="pi pi-bell"
                text
                rounded
                severity="secondary"
                :aria-label="`Notificaciones: ${solicitudesNuevas} sin leer`"
                @click="togglePopover"
              />
            </OverlayBadge>
            <Button
              v-else
              v-tooltip.bottom="'Notificaciones'"
              icon="pi pi-bell"
              text
              rounded
              severity="secondary"
              aria-label="Notificaciones de solicitudes"
              @click="togglePopover"
            />

            <Popover ref="popoverRef" :dismissable="true">
              <div class="w-[min(22rem,calc(100vw-2.5rem))]">
                <div class="flex items-center justify-between gap-2 px-1 pb-3">
                  <div>
                    <h3 class="text-sm font-semibold text-ink">Notificaciones</h3>
                    <p class="text-xs text-muted">
                      {{ solicitudesNuevas > 0 ? `${solicitudesNuevas} sin leer` : 'Estás al día' }}
                    </p>
                  </div>
                  <Button
                    v-if="solicitudesNuevas > 0"
                    label="Marcar como leídas"
                    text
                    size="small"
                    class="!px-2 !py-1 text-xs"
                    @click="marcarTodasComoLeidas"
                  />
                </div>
                <div class="-mx-1 max-h-80 overflow-y-auto border-t border-[var(--p-content-border-color)] pt-1">
                  <div v-if="notificaciones.length === 0" class="flex flex-col items-center gap-2 py-8 text-center">
                    <span class="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--p-surface-100)] text-muted dark:bg-[var(--p-surface-800)]">
                      <i class="pi pi-bell-slash" />
                    </span>
                    <p class="text-sm text-muted">Sin notificaciones</p>
                  </div>
                  <button
                    v-for="notif in notificaciones"
                    v-else
                    :key="notif.id"
                    type="button"
                    class="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-[var(--p-surface-100)] dark:hover:bg-[var(--p-surface-800)]"
                    @click="irANotificacion(notif)"
                  >
                    <span
                      class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                      :class="notif.tipo === 'solicitud.nueva' ? 'bg-pacific/10 text-pacific dark:text-pacific-300' : 'bg-coral/10 text-coral-700 dark:text-coral-300'"
                    >
                      <i :class="notif.tipo === 'solicitud.nueva' ? 'pi pi-plus' : 'pi pi-sync'" class="text-xs" />
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="block text-sm text-ink" :class="notif.leida ? 'font-normal text-muted' : 'font-semibold'">
                        {{ notif.titulo }}
                      </span>
                      <span class="block truncate text-xs text-muted">{{ notif.mensaje }}</span>
                      <span class="mt-0.5 block text-[11px] text-muted">{{ horaNotificacion(notif.fecha) }}</span>
                    </span>
                    <span v-if="!notif.leida" class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-pacific" aria-label="No leída" />
                  </button>
                </div>
                <div v-if="hasAnyRole('tecnico')" class="border-t border-[var(--p-content-border-color)] pt-2 text-center">
                  <Button label="Ver solicitudes recibidas" text size="small" class="w-full" @click="irARecibidas" />
                </div>
              </div>
            </Popover>

            <div class="mx-1 hidden h-6 w-px bg-[var(--p-content-border-color)] sm:block" />

            <button
              type="button"
              class="user-trigger"
              aria-haspopup="true"
              aria-label="Menú de usuario"
              @click="toggleMenuUsuario"
            >
              <Avatar :label="iniciales" shape="circle" class="user-avatar" />
              <span class="hidden min-w-0 text-left md:block">
                <span class="block max-w-[11rem] truncate text-sm font-semibold leading-tight text-ink">
                  {{ usuario?.nombres }} {{ usuario?.apellidos }}
                </span>
                <span class="block text-xs leading-tight text-muted">{{ rolLabel }}</span>
              </span>
              <i class="pi pi-chevron-down hidden text-[0.65rem] text-muted md:block" />
            </button>
            <Menu ref="menuUsuarioRef" :model="opcionesUsuario" popup class="user-menu">
              <template #start>
                <div class="flex items-center gap-3 px-3 pb-2 pt-3">
                  <Avatar :label="iniciales" shape="circle" class="user-avatar" />
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold text-ink">{{ usuario?.nombres }} {{ usuario?.apellidos }}</p>
                    <p class="truncate text-xs text-muted">{{ usuario?.email }}</p>
                  </div>
                </div>
              </template>
            </Menu>
          </template>

          <template v-else>
            <Button label="Iniciar sesión" text severity="secondary" size="small" @click="router.push('/login')" />
            <Button label="Crear cuenta" size="small" class="!hidden sm:!inline-flex" @click="router.push('/registro')" />
          </template>
        </div>
      </div>
    </header>

    <Dialog
      v-model:visible="detalleNotificacionVisible"
      modal
      header="Detalle de notificación"
      :style="{ width: 'min(32rem, calc(100vw - 2rem))' }"
    >
      <div v-if="notificacionSeleccionada" class="flex flex-col gap-4">
        <div class="flex items-start gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pacific/10 text-pacific dark:text-pacific-300">
            <i class="pi pi-bell" />
          </div>
          <div class="min-w-0">
            <h2 class="text-base font-semibold text-ink">{{ notificacionSeleccionada.titulo }}</h2>
            <p class="mt-0.5 text-xs text-muted">
              {{
                notificacionSeleccionada.fecha.toLocaleString('es-EC', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                  timeZone: 'America/Guayaquil',
                })
              }}
            </p>
          </div>
        </div>
        <div class="rounded-lg border border-[var(--p-content-border-color)] bg-[var(--color-cloud)] p-4">
          <p class="whitespace-pre-wrap break-words text-sm leading-6 text-ink">
            {{ notificacionSeleccionada.mensaje }}
          </p>
        </div>
      </div>
      <template v-if="notificacionSeleccionada?.solicitudId" #footer>
        <Button label="Cerrar" severity="secondary" @click="detalleNotificacionVisible = false" />
        <Button label="Ver solicitud" icon="pi pi-arrow-right" icon-pos="right" @click="verSolicitudNotificacion" />
      </template>
    </Dialog>
  </div>
</template>
