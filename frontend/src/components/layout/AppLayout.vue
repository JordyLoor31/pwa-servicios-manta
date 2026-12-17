<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import Drawer from 'primevue/drawer'
import AppHeader from './AppHeader.vue'
import AppSidebar from './AppSidebar.vue'
import ConfiguracionPendienteAlert from '../onboarding/ConfiguracionPendienteAlert.vue'
import { useAuthz } from '../../composables/auth/useAuthz'
import { useConfiguracionCuenta } from '../../composables/auth/useOnboarding'
import { useSidebar } from '../../composables/useSidebar'

const props = defineProps<{
  etiquetaPerfilTecnico?: string
}>()

const route = useRoute()
const { usuario, hasAnyRole } = useAuthz()
const { colapsado, menuMovilVisible, alternarColapso, cerrarMenuMovil } = useSidebar()
const { estado, obtenerConfiguracion } = useConfiguracionCuenta()

const conSidebar = computed(() => hasAnyRole('cliente', 'tecnico', 'admin'))

const mostrarAlertaConfiguracion = computed(
  () =>
    Boolean(estado.value && !estado.value.completo) &&
    estado.value?.usuarioId === usuario.value?.id &&
    route.name !== 'configuracion-inicial',
)

watch(
  () => route.fullPath,
  () => {
    cerrarMenuMovil()
    const actual = usuario.value
    if (actual && actual.rol !== 'admin') void obtenerConfiguracion(actual)
  },
  { immediate: true },
)
</script>

<template>
  <div
    class="app-shell"
    :class="{ 'app-shell--sidebar': conSidebar, 'app-shell--collapsed': conSidebar && colapsado }"
  >
    <aside v-if="conSidebar" class="app-sidebar" aria-label="Menú lateral">
      <AppSidebar :colapsado="colapsado" @alternar-colapso="alternarColapso" />
    </aside>

    <div class="app-main">
      <AppHeader :etiqueta-perfil-tecnico="props.etiquetaPerfilTecnico" />
      <div class="app-content">
        <div v-if="mostrarAlertaConfiguracion && estado" class="app-alert-slot">
          <ConfiguracionPendienteAlert :estado="estado" />
        </div>
        <slot />
      </div>
    </div>

    <Drawer
      v-if="conSidebar"
      v-model:visible="menuMovilVisible"
      position="left"
      :show-close-icon="false"
      class="app-mobile-drawer"
      :pt="{ header: { class: '!hidden' }, content: { class: '!p-0' } }"
    >
      <AppSidebar movil @navegar="cerrarMenuMovil" />
    </Drawer>
  </div>
</template>
