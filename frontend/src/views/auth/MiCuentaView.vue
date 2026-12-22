<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Avatar from 'primevue/avatar'
import Button from 'primevue/button'
import Card from 'primevue/card'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import ProgressBar from 'primevue/progressbar'
import Tag from 'primevue/tag'
import AppLayout from '../../components/layout/AppLayout.vue'
import AppPageHeader from '../../components/layout/AppPageHeader.vue'
import { useAuthz } from '../../composables/auth/useAuthz'
import { useAuth } from '../../composables/auth/useAuth'
import { useConfiguracionCuenta } from '../../composables/auth/useOnboarding'

const { usuario } = useAuthz()
const { cargando, actualizarMisDatos } = useAuth()
const { estado: configuracion, obtenerConfiguracion } = useConfiguracionCuenta()
const router = useRouter()

function telefonoActual() {
  return typeof usuario.value?.telefono === 'string' ? usuario.value.telefono : ''
}

const nombres = ref(usuario.value?.nombres ?? '')
const apellidos = ref(usuario.value?.apellidos ?? '')
const telefono = ref(telefonoActual())
const intentoGuardar = ref(false)

const rol = computed(() => usuario.value?.rol)

const rolInfo = computed(() => {
  switch (rol.value) {
    case 'tecnico':
      return { label: 'Técnico', icono: 'pi pi-wrench', severity: 'success' as const }
    case 'admin':
      return { label: 'Administrador', icono: 'pi pi-shield', severity: 'contrast' as const }
    default:
      return { label: 'Cliente', icono: 'pi pi-user', severity: 'info' as const }
  }
})

const iniciales = computed(() => {
  const u = usuario.value
  if (!u) return 'CA'
  return `${u.nombres?.[0] ?? ''}${u.apellidos?.[0] ?? ''}`.toUpperCase()
})

const cambios = computed(
  () =>
    nombres.value.trim() !== (usuario.value?.nombres ?? '') ||
    apellidos.value.trim() !== (usuario.value?.apellidos ?? '') ||
    telefono.value.trim() !== telefonoActual(),
)

const errores = computed(() => ({
  nombres: nombres.value.trim() ? '' : 'Los nombres no pueden quedar vacíos.',
  apellidos: apellidos.value.trim() ? '' : 'Los apellidos no pueden quedar vacíos.',
}))

const accesos = computed(() => {
  const lista: { label: string; descripcion: string; icono: string; ruta: string }[] = []
  if (rol.value === 'cliente') {
    lista.push({ label: 'Mis solicitudes', descripcion: 'Servicios que has pedido', icono: 'pi pi-list-check', ruta: '/solicitudes' })
  }
  if (rol.value === 'tecnico') {
    lista.push(
      { label: 'Perfil técnico', descripcion: 'Experiencia, servicios y tarifas', icono: 'pi pi-briefcase', ruta: '/perfil' },
      { label: 'Mi disponibilidad', descripcion: 'Días y horarios de atención', icono: 'pi pi-clock', ruta: '/disponibilidad' },
      { label: 'Mis certificaciones', descripcion: 'Documentos de respaldo', icono: 'pi pi-id-card', ruta: '/certificaciones' },
      { label: 'Mis reseñas', descripcion: 'Lo que opinan tus clientes', icono: 'pi pi-star', ruta: '/perfil#resenas' },
    )
  }
  lista.push(
    { label: 'Mis direcciones', descripcion: 'Dónde recibes o prestas servicios', icono: 'pi pi-map-marker', ruta: '/direcciones' },
    { label: 'Cambiar contraseña', descripcion: 'Te enviaremos un enlace a tu correo', icono: 'pi pi-lock', ruta: '/recuperar' },
    { label: 'Privacidad', descripcion: 'Aviso sobre el uso de tus datos', icono: 'pi pi-shield', ruta: '/privacidad' },
  )
  return lista
})

async function onGuardar() {
  intentoGuardar.value = true
  if (errores.value.nombres || errores.value.apellidos || !cambios.value) return
  const ok = await actualizarMisDatos({
    nombres: nombres.value.trim() || undefined,
    apellidos: apellidos.value.trim() || undefined,
    telefono: telefono.value.trim() || undefined,
  })
  if (ok) intentoGuardar.value = false
}

function descartar() {
  nombres.value = usuario.value?.nombres ?? ''
  apellidos.value = usuario.value?.apellidos ?? ''
  telefono.value = telefonoActual()
  intentoGuardar.value = false
}

onMounted(() => {
  const actual = usuario.value
  if (actual && actual.rol !== 'admin') void obtenerConfiguracion(actual)
})
</script>

<template>
  <AppLayout>
    <section class="app-page">
      <AppPageHeader
        titulo="Mi cuenta"
        subtitulo="Administra tu información personal y accede rápido a tu configuración."
        icono="pi pi-user"
      />

      <div class="grid items-start gap-5 lg:grid-cols-[20rem_1fr]">
        <!-- Columna lateral: resumen y accesos -->
        <div class="flex flex-col gap-5 lg:sticky lg:top-24">
          <Card>
            <template #content>
              <div class="flex flex-col items-center text-center">
                <Avatar :label="iniciales" shape="circle" class="user-avatar user-avatar--xl" />
                <h2 class="mt-3 text-lg font-semibold text-ink">{{ usuario?.nombres }} {{ usuario?.apellidos }}</h2>
                <p class="max-w-full truncate text-sm text-muted">{{ usuario?.email }}</p>
                <Tag :value="rolInfo.label" :icon="rolInfo.icono" :severity="rolInfo.severity" class="mt-3" />
              </div>

              <div
                v-if="configuracion && rol !== 'admin'"
                class="mt-5 border-t border-[var(--p-content-border-color)] pt-4"
              >
                <div class="flex items-center justify-between text-xs">
                  <span class="font-semibold text-ink">Configuración de la cuenta</span>
                  <span class="text-muted">{{ configuracion.porcentaje }} %</span>
                </div>
                <ProgressBar :value="configuracion.porcentaje" :show-value="false" class="config-progress mt-2" />
                <p v-if="configuracion.completo" class="mt-2 flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                  <i class="pi pi-check-circle text-xs" /> Todo completo
                </p>
                <Button
                  v-else
                  label="Completar configuración"
                  icon="pi pi-arrow-right"
                  icon-pos="right"
                  size="small"
                  text
                  class="mt-1 !px-0"
                  @click="router.push({ name: 'configuracion-inicial' })"
                />
              </div>
            </template>
          </Card>

          <Card>
            <template #content>
              <p class="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Accesos rápidos</p>
              <nav class="-mx-2 flex flex-col">
                <RouterLink
                  v-for="acceso in accesos"
                  :key="acceso.ruta"
                  :to="acceso.ruta"
                  class="group flex items-center gap-3 rounded-lg px-2 py-2.5 no-underline transition-colors hover:bg-[var(--p-surface-100)] dark:hover:bg-[var(--p-surface-800)]"
                >
                  <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pacific-50 text-pacific-600 dark:bg-pacific-900/40 dark:text-pacific-300">
                    <i :class="acceso.icono" class="text-sm" />
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm font-medium text-ink">{{ acceso.label }}</span>
                    <span class="block truncate text-xs text-muted">{{ acceso.descripcion }}</span>
                  </span>
                  <i class="pi pi-chevron-right text-xs text-muted transition-transform group-hover:translate-x-0.5" />
                </RouterLink>
              </nav>
            </template>
          </Card>
        </div>

        <!-- Formulario de datos personales -->
        <Card>
          <template #content>
            <form novalidate @submit.prevent="onGuardar">
              <div class="mb-5">
                <h2 class="text-base font-semibold text-ink">Información personal</h2>
                <p class="mt-1 text-sm text-muted">Estos datos se muestran a los clientes y técnicos con los que trabajas.</p>
              </div>

              <div class="grid gap-4 sm:grid-cols-2">
                <div class="flex flex-col gap-1.5">
                  <label for="nombres" class="text-sm font-medium text-ink">Nombres</label>
                  <InputText
                    id="nombres"
                    v-model="nombres"
                    autocomplete="given-name"
                    :invalid="intentoGuardar && Boolean(errores.nombres)"
                  />
                  <small v-if="intentoGuardar && errores.nombres" class="field-error">{{ errores.nombres }}</small>
                </div>
                <div class="flex flex-col gap-1.5">
                  <label for="apellidos" class="text-sm font-medium text-ink">Apellidos</label>
                  <InputText
                    id="apellidos"
                    v-model="apellidos"
                    autocomplete="family-name"
                    :invalid="intentoGuardar && Boolean(errores.apellidos)"
                  />
                  <small v-if="intentoGuardar && errores.apellidos" class="field-error">{{ errores.apellidos }}</small>
                </div>

                <div class="flex flex-col gap-1.5 sm:col-span-2">
                  <label for="email" class="text-sm font-medium text-ink">Correo electrónico</label>
                  <IconField>
                    <InputIcon class="pi pi-envelope text-muted" />
                    <InputText id="email" :model-value="usuario?.email" type="email" disabled class="w-full" />
                  </IconField>
                  <small class="text-xs text-muted">El correo es tu usuario de acceso y no se puede modificar.</small>
                </div>

                <div class="flex flex-col gap-1.5 sm:col-span-2">
                  <label for="telefono" class="text-sm font-medium text-ink">
                    Teléfono <span class="font-normal text-muted">(opcional)</span>
                  </label>
                  <IconField>
                    <InputIcon class="pi pi-phone text-muted" />
                    <InputText id="telefono" v-model="telefono" type="tel" autocomplete="tel" placeholder="0999 999 999" class="w-full" />
                  </IconField>
                </div>
              </div>

              <div class="mt-6 flex flex-col-reverse gap-2 border-t border-[var(--p-content-border-color)] pt-4 sm:flex-row sm:items-center sm:justify-end">
                <span v-if="cambios" class="text-xs text-muted sm:mr-auto">Tienes cambios sin guardar.</span>
                <Button
                  label="Descartar"
                  severity="secondary"
                  variant="outlined"
                  :disabled="!cambios || cargando"
                  @click="descartar"
                />
                <Button
                  type="submit"
                  label="Guardar cambios"
                  icon="pi pi-check"
                  :loading="cargando"
                  :disabled="!cambios"
                />
              </div>
            </form>
          </template>
        </Card>
      </div>
    </section>
  </AppLayout>
</template>
