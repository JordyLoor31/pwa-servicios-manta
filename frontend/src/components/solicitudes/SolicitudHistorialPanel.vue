<script setup lang="ts">
import Timeline from 'primevue/timeline'

interface EventoSolicitud {
  fechaTexto: string
  titulo: string
  descripcion?: string
  icon: string
}

defineProps<{
  eventos: EventoSolicitud[]
}>()
</script>

<template>
  <div class="surface-panel p-5">
    <h2 class="text-lg font-semibold text-ink">Historial de la solicitud</h2>
    <p class="mt-1 text-sm text-muted">
      Desde que se publicó la oferta hasta la finalización del servicio.
    </p>
    <Timeline :value="eventos" class="mt-5">
      <template #opposite="{ item }">
        <p class="pr-2 text-xs text-muted">{{ item.fechaTexto }}</p>
      </template>
      <template #marker="{ item }">
        <div class="flex h-8 w-8 items-center justify-center rounded-full bg-pacific text-white">
          <i :class="item.icon" class="text-xs" />
        </div>
      </template>
      <template #content="{ item }">
        <div class="rounded-lg border border-pacific/10 bg-cloud/60 p-3">
          <p class="font-medium text-ink">{{ item.titulo }}</p>
          <p v-if="item.descripcion" class="mt-1 text-xs text-muted">
            {{ item.descripcion }}
          </p>
        </div>
      </template>
    </Timeline>
  </div>
</template>
