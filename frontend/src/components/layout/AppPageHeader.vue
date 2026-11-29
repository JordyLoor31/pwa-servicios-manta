<script setup lang="ts">
defineProps<{
  titulo: string
  subtitulo?: string
  icono?: string
}>()
</script>

<template>
  <div class="page-header">
    <div class="flex min-w-0 items-start gap-3.5">
      <span v-if="icono" class="page-header-icon" aria-hidden="true">
        <i :class="icono" />
      </span>
      <div class="min-w-0">
        <h1 class="page-header-title">{{ titulo }}</h1>
        <p v-if="subtitulo || $slots.subtitulo" class="page-header-subtitle">
          <slot name="subtitulo">{{ subtitulo }}</slot>
        </p>
      </div>
    </div>
    <div v-if="$slots.acciones" class="page-header-actions">
      <slot name="acciones" />
    </div>
  </div>
</template>
