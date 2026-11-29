<script setup lang="ts">
import Button from 'primevue/button'

defineProps<{
  canInstall: boolean
  isIOS: boolean
  showIosHint: boolean
}>()

const emit = defineEmits<{
  install: []
}>()
</script>

<template>
  <div v-if="canInstall" class="rounded-lg bg-pacific-50 p-3 dark:bg-pacific-900/30">
    <Button label="Instalar la app" icon="pi pi-download" size="small" class="w-full" severity="primary" @click="emit('install')" />
    <p v-if="showIosHint" class="mt-2 text-xs leading-relaxed text-muted">
      En {{ isIOS ? 'iOS' : 'Android' }}: toca el botón Compartir y elige
      «{{ isIOS ? 'Añadir a pantalla de inicio' : 'Añadir a la pantalla de inicio' }}» para instalar CamelloApp.
    </p>
  </div>
</template>
