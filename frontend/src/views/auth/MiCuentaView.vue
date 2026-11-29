<script setup lang="ts">
import { computed, ref } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Label from 'primevue/label'
import Toast from 'primevue/toast'
import Divider from 'primevue/divider'
import Avatar from 'primevue/avatar'
import Badge from 'primevue/badge'
import AppLayout from '../../components/layout/AppLayout.vue'
import AppProgressSpinner from '../../components/layout/AppProgressSpinner.vue'
import { useRouter } from 'vue-router'
import { useAuthz } from '../../composables/auth/useAuthz'
import { useAuth } from '../../composables/auth/useAuth'

const { usuario } = useAuthz()
const { cargando, actualizarMisDatos } = useAuth()
const router = useRouter()

const nombres = ref(usuario.value?.nombres ?? '')
const apellidos = ref(usuario.value?.apellidos ?? '')
const telefono = ref(
  typeof usuario.value?.telefono === 'string' && usuario.value.telefono ? usuario.value.telefono : '',
)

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

const iniciales = computed(() => {
  const u = usuario.value
  if (!u) return 'CA'
  return `${u.nombres?.[0] ?? ''}${u.apellidos?.[0] ?? ''}`.toUpperCase()
})

async function onGuardar() {
  await actualizarMisDatos({
    nombres: nombres.value || undefined,
    apellidos: apellidos.value || undefined,
    telefono: telefono.value || undefined,
  })
}
</script>

<template>
  <AppLayout>
    <div v-if="cargando" class="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--color-cloud)]/80 backdrop-blur-sm">
      <AppProgressSpinner />
    </div>
    <section class="app-page flex">
      <Toast />

      <div class="w-full max-w-2xl mx-auto space-y-5">
        <!-- Header con avatar y rol -->
        <Card>
          <template #content>
            <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Avatar size="xlarge" shape="circle" :label="iniciales" class="user-avatar user-avatar--xl" />
              <div class="min-w-0 flex-1">
                <h1 class="truncate text-xl font-bold tracking-tight text-ink sm:text-2xl">
                  {{ usuario?.nombres }} {{ usuario?.apellidos }}
                </h1>
                <p class="truncate text-sm text-muted">{{ usuario?.email }}</p>
                <div class="mt-2.5 flex flex-wrap items-center gap-2">
                  <Badge :value="rolLabel" :severity="usuario?.rol === 'tecnico' ? 'success' : usuario?.rol === 'admin' ? 'danger' : 'info'" />
                  <span class="flex items-center gap-1 text-xs text-muted">
                    <i class="pi pi-verified text-xs text-emerald-600 dark:text-emerald-400" />
                    Cuenta verificada
                  </span>
                </div>
              </div>
            </div>
          </template>
        </Card>

        <!-- Datos personales -->
        <Card>
          <template #title>
            <div class="flex items-center gap-2">
              <i class="pi pi-user text-pacific" />
              <span>Datos personales</span>
            </div>
          </template>
          <template #content>
            <form class="space-y-4" @submit.prevent="onGuardar">
              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div class="flex flex-col gap-2">
                  <Label for="nombres">Nombres</Label>
                  <InputText id="nombres" v-model="nombres" type="text" />
                </div>
                <div class="flex flex-col gap-2">
                  <Label for="apellidos">Apellidos</Label>
                  <InputText id="apellidos" v-model="apellidos" type="text" />
                </div>
              </div>
              <div class="flex justify-end">
                <Button label="Guardar cambios" icon="pi pi-check" class="w-full sm:w-auto" :loading="cargando" type="submit" />
              </div>
            </form>
          </template>
        </Card>

        <!-- Contacto -->
        <Card>
          <template #title>
            <div class="flex items-center gap-2">
              <i class="pi pi-phone text-pacific" />
              <span>Contacto</span>
            </div>
          </template>
          <template #content>
            <div class="space-y-4">
              <div class="flex flex-col gap-2">
                <Label for="email">Correo electrónico</Label>
                <InputText id="email" :model-value="usuario?.email" type="email" disabled />
                <p class="text-xs text-muted">El correo no se puede modificar desde aquí.</p>
              </div>
              <div class="flex flex-col gap-2">
                <Label for="telefono">Teléfono</Label>
                <InputText id="telefono" v-model="telefono" type="tel" placeholder="0999 999 999" />
              </div>
            </div>
          </template>
        </Card>

        <!-- Información de cuenta -->
        <Card>
          <template #title>
            <div class="flex items-center gap-2">
              <i class="pi pi-id-card text-pacific" />
              <span>Tipo de cuenta</span>
            </div>
          </template>
          <template #content>
            <div class="flex flex-col gap-2">
              <Label for="rol">Rol</Label>
              <div class="flex items-center gap-3">
                <InputText id="rol" :model-value="rolLabel" disabled class="flex-1" />
                <Badge :value="rolLabel" :severity="usuario?.rol === 'tecnico' ? 'success' : usuario?.rol === 'admin' ? 'danger' : 'info'" size="large" />
              </div>
            </div>
          </template>
        </Card>

        <!-- Perfil técnico (solo técnicos) -->
        <Card v-if="usuario?.rol === 'tecnico'" class="border-pacific/20 bg-pacific/5">
          <template #title>
            <div class="flex items-center gap-2">
              <i class="pi pi-briefcase text-pacific" />
              <span>Perfil de técnico</span>
            </div>
          </template>
          <template #content>
            <div class="space-y-3">
              <p class="text-sm text-muted">Completa tu perfil público, disponibilidad, certificaciones y tarifas.</p>
              <Divider />
              <div class="grid grid-cols-2 gap-3">
                <Button label="Perfil público" icon="pi pi-user-edit" severity="secondary" class="w-full" @click="router.push('/perfil')" />
                <Button label="Disponibilidad" icon="pi pi-calendar-clock" severity="secondary" class="w-full" @click="router.push('/disponibilidad')" />
                <Button label="Certificaciones" icon="pi pi-id-card" severity="secondary" class="w-full" @click="router.push('/certificaciones')" />
                <Button label="Tarifas" icon="pi pi-dollar" severity="secondary" class="w-full" @click="router.push('/perfil#tarifas')" />
                <Button label="Mis reseñas" icon="pi pi-star" severity="secondary" class="w-full" @click="router.push('/perfil#resenas')" />
              </div>
            </div>
          </template>
        </Card>

        <!-- Acciones rápidas -->
        <Card>
          <template #title>
            <div class="flex items-center gap-2">
              <i class="pi pi-cog text-pacific" />
              <span>Acciones rápidas</span>
            </div>
          </template>
          <template #content>
            <div class="flex flex-wrap gap-3">
              <Button label="Mis solicitudes" icon="pi pi-list-check" severity="secondary" class="w-full sm:w-auto" @click="router.push('/solicitudes')" />
              <Button label="Mis direcciones" icon="pi pi-map-marker" severity="secondary" class="w-full sm:w-auto" @click="router.push('/direcciones')" />
              <Button label="Cambiar contraseña" icon="pi pi-lock" severity="secondary" class="w-full sm:w-auto" @click="router.push('/recuperar')" />
            </div>
          </template>
        </Card>
      </div>
    </section>
  </AppLayout>
</template>