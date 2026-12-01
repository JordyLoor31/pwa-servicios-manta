<script setup lang="ts">
import Button from 'primevue/button'
import { usePWAInstall } from '../../composables/usePWAInstall'

const { canInstall, promptInstall } = usePWAInstall()
</script>

<template>
  <div v-if="canInstall" class="rounded-lg bg-pacific-50 p-3 dark:bg-pacific-900/30">
    <p class="mb-2 text-xs leading-relaxed text-muted">
      Instala CamelloApp en tu teléfono para abrirla como una app y recibir avisos.
    </p>
    <Button label="Instalar la app" icon="pi pi-download" size="small" class="w-full" @click="promptInstall" />
  </div>
</template>
