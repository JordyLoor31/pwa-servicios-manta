<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import Drawer from 'primevue/drawer'
import AppHeader from './AppHeader.vue'
import AppSidebar from './AppSidebar.vue'
import { useAuthz } from '../../composables/auth/useAuthz'
import { useSidebar } from '../../composables/useSidebar'

const route = useRoute()
const { hasAnyRole } = useAuthz()
const { colapsado, menuMovilVisible, alternarColapso, cerrarMenuMovil } = useSidebar()

const conSidebar = computed(() => hasAnyRole('cliente', 'tecnico', 'admin'))

watch(
  () => route.fullPath,
  () => cerrarMenuMovil(),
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
      <AppHeader />
      <div class="app-content">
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
