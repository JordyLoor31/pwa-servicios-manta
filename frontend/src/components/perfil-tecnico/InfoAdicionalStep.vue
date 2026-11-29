<script setup lang="ts">
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'

defineEmits<{ volver: []; continuar: [] }>()

const accesos = [
  {
    ruta: '/disponibilidad',
    icono: 'pi pi-clock',
    titulo: 'Horario de atención',
    descripcion: 'Define los días y horas en que atiendes. Es obligatorio para postularte.',
  },
  {
    ruta: '/certificaciones',
    icono: 'pi pi-id-card',
    titulo: 'Certificaciones',
    descripcion: 'Sube documentos que acrediten tu experiencia (opcional).',
  },
]
</script>

<template>
  <div class="flex flex-col gap-4">
    <div>
      <h3 class="text-base font-semibold text-ink">Información adicional</h3>
      <p class="mt-1 text-sm text-muted">
        Completa estos apartados para generar más confianza con tus clientes.
      </p>
    </div>
    <div class="grid gap-3 sm:grid-cols-2">
      <RouterLink
        v-for="acceso in accesos"
        :key="acceso.ruta"
        :to="acceso.ruta"
        class="list-card group flex items-start gap-3 no-underline"
      >
        <span class="page-header-icon !flex shrink-0">
          <i :class="acceso.icono" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="flex items-center justify-between gap-2 text-sm font-semibold text-ink">
            {{ acceso.titulo }}
            <i class="pi pi-arrow-right text-xs text-muted transition-transform group-hover:translate-x-0.5" />
          </span>
          <span class="mt-1 block text-xs leading-relaxed text-muted">{{ acceso.descripcion }}</span>
        </span>
      </RouterLink>
    </div>
  </div>
  <div class="flex justify-between border-t border-[var(--p-content-border-color)] pt-4 mt-5">
    <Button label="Volver" icon="pi pi-arrow-left" severity="secondary" variant="outlined" @click="$emit('volver')" />
    <Button label="Continuar" icon="pi pi-arrow-right" icon-pos="right" @click="$emit('continuar')" />
  </div>
</template>
