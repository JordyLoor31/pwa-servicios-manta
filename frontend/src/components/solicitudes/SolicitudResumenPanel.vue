<script setup lang="ts">
import Rating from 'primevue/rating'
import Tag from 'primevue/tag'
import type { Solicitud } from '../../types/solicitudes'
import { estadoLabel, estadoSeveridad } from '../../utils/solicitudes'

defineProps<{
  solicitud: Solicitud
  fechaHora: (valor: string | Date | null | undefined) => string
}>()
</script>

<template>
  <div class="surface-panel p-5 text-sm">
    <h2 class="text-sm font-semibold text-ink">Resumen</h2>
    <dl class="mt-3 flex flex-col gap-2">
      <div class="flex items-start justify-between gap-3">
        <dt class="text-muted">Estado</dt>
        <dd>
          <Tag
            :value="estadoLabel(solicitud.estado)"
            :severity="estadoSeveridad(solicitud.estado)"
          />
        </dd>
      </div>
      <div class="flex items-start justify-between gap-3">
        <dt class="text-muted">Cliente</dt>
        <dd class="text-right text-ink">
          {{ solicitud.cliente.nombres }} {{ solicitud.cliente.apellidos }}
        </dd>
      </div>
      <div v-if="solicitud.tecnico" class="flex items-start justify-between gap-3">
        <dt class="text-muted">Técnico</dt>
        <dd class="text-right text-ink">
          {{ solicitud.tecnico.nombres }} {{ solicitud.tecnico.apellidos }}
        </dd>
      </div>
      <div v-if="solicitud.duracion_oferta_minutos" class="flex items-start justify-between gap-3">
        <dt class="text-muted">Publicación</dt>
        <dd class="text-right text-ink">{{ solicitud.duracion_oferta_minutos }} minutos</dd>
      </div>
      <div v-if="solicitud.fecha_aceptacion" class="flex items-start justify-between gap-3">
        <dt class="text-muted">Aceptada</dt>
        <dd class="text-right text-ink">{{ fechaHora(solicitud.fecha_aceptacion) }}</dd>
      </div>
      <div v-if="solicitud.fecha_completada" class="flex items-start justify-between gap-3">
        <dt class="text-muted">Completada</dt>
        <dd class="text-right text-ink">{{ fechaHora(solicitud.fecha_completada) }}</dd>
      </div>
    </dl>
  </div>

  <div v-if="solicitud.calificacion" class="surface-panel p-5 text-sm">
    <h2 class="text-sm font-semibold text-ink">Calificación del servicio</h2>
    <p v-if="solicitud.calificacion.tipo_servicio" class="mt-1 text-xs text-muted">
      {{
        solicitud.categorias?.find(
          (categoria) => categoria.id === solicitud.calificacion?.categoria_id,
        )?.nombre
      }}
      <span>· {{ solicitud.calificacion.tipo_servicio }}</span>
    </p>
    <Rating
      :model-value="solicitud.calificacion.calificacion"
      readonly
      :cancel="false"
      class="mt-2"
    />
    <p v-if="solicitud.calificacion.comentario" class="mt-2 whitespace-pre-line text-ink">
      {{ solicitud.calificacion.comentario }}
    </p>
  </div>
</template>
