<script setup lang="ts">
import Button from 'primevue/button'
import { usePWAInstall } from '../../composables/usePWAInstall'

const { instalado, plataforma, tienePromptNativo, promptInstall, mostrarInstrucciones } = usePWAInstall()

function instalarAndroid() {
  // En Android con Chrome se usa la instalación nativa; si no está disponible, se muestran los pasos.
  if (plataforma !== 'ios' && tienePromptNativo.value) void promptInstall()
  else mostrarInstrucciones('android')
}
</script>

<template>
  <section class="surface-panel grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
    <div>
      <div class="mb-2 flex items-center gap-2 text-pacific-600 dark:text-pacific-300"><i class="pi pi-mobile" /><span class="text-xs font-semibold uppercase tracking-wider">Llévala contigo</span></div>
      <h2 class="text-xl font-bold tracking-tight text-ink sm:text-2xl">CamelloApp, siempre a tu alcance</h2>
      <p class="mt-2 max-w-xl text-sm leading-6 text-muted">Instala la aplicación en Android o iOS para solicitar servicios y recibir actualizaciones en tiempo real.</p>
    </div>
    <p v-if="instalado" class="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
      <i class="pi pi-check-circle" /> Ya tienes la app instalada
    </p>
    <div v-else class="flex flex-wrap gap-3">
      <Button label="Android" icon="pi pi-android" @click="instalarAndroid" />
      <Button label="iPhone / iPad" icon="pi pi-apple" outlined severity="secondary" @click="mostrarInstrucciones('ios')" />
    </div>
  </section>
</template>
