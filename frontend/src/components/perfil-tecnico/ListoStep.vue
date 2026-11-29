<script setup lang="ts">
import Button from 'primevue/button'

defineEmits<{ inicio: [] }>()
</script>

<template>
  <div class="mx-auto flex min-h-56 max-w-md flex-col items-center justify-center gap-3 py-4 text-center">
    <span class="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
      <i class="pi pi-check" />
    </span>
    <h3 class="text-lg font-semibold text-ink">¡Perfil actualizado!</h3>
    <p class="text-sm leading-relaxed text-muted">
      Tus datos profesionales, servicios y tarifas quedaron guardados. Puedes volver a cualquier paso para
      editarlos cuando quieras.
    </p>
    <Button label="Volver al inicio" icon="pi pi-home" class="mt-2" @click="$emit('inicio')" />
  </div>
</template>
