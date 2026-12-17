<script setup lang="ts">
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Rating from 'primevue/rating'
import Tag from 'primevue/tag'
import type { TecnicoExploracion } from '../../types/perfil-tecnico'

const props = defineProps<{
  tecnico: TecnicoExploracion
  cargandoSolicitud?: boolean
}>()
const router = useRouter()
const emit = defineEmits<{ solicitar: [tecnico: TecnicoExploracion] }>()

function precio(valor: number) {
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(valor)
}

function distancia(valor: number) {
  return new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 }).format(valor)
}

function verPerfil() {
  void router.push({ name: 'tecnico-publico', params: { id: props.tecnico.id } })
}
</script>

<template>
  <article class="surface-panel flex h-full flex-col p-4 sm:p-5">
    <div class="flex items-start gap-3">
      <img
        v-if="props.tecnico.avatar_url"
        :src="props.tecnico.avatar_url"
        :alt="`Foto de ${props.tecnico.nombres} ${props.tecnico.apellidos}`"
        class="h-16 w-16 shrink-0 rounded-full object-cover"
        loading="lazy"
      />
      <div
        v-else
        class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-pacific/10 text-xl font-semibold text-pacific"
        aria-hidden="true"
      >
        {{ props.tecnico.nombres.charAt(0) }}
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-1.5">
          <h2 class="truncate font-semibold text-ink">
            {{ props.tecnico.nombres }} {{ props.tecnico.apellidos }}
          </h2>
          <Tag
            v-if="props.tecnico.verificado"
            value="Verificado"
            icon="pi pi-verified"
            severity="success"
          />
        </div>
        <div class="mt-1 flex flex-wrap items-center gap-2">
          <template v-if="props.tecnico.total_calificaciones > 0">
            <Rating
              :model-value="Math.round(props.tecnico.calificacion_promedio)"
              readonly
              :cancel="false"
              :aria-label="`Calificación promedio: ${props.tecnico.calificacion_promedio} de 5`"
            />
            <span class="text-xs text-muted">
              {{ props.tecnico.calificacion_promedio.toFixed(1) }}
              ({{ props.tecnico.total_calificaciones }})
            </span>
          </template>
          <Tag v-else value="Nuevo" icon="pi pi-sparkles" severity="info" />
        </div>
      </div>
    </div>

    <div class="mt-4 flex flex-wrap gap-1.5">
      <Tag
        v-for="categoria in props.tecnico.categorias"
        :key="categoria.id"
        :value="categoria.nombre"
        :icon="categoria.icono ?? undefined"
        severity="secondary"
      />
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink">
      <span v-if="props.tecnico.tarifa_desde != null" class="font-medium text-pacific">
        Desde {{ precio(props.tecnico.tarifa_desde) }}
      </span>
      <span v-if="props.tecnico.distancia_km != null" class="text-muted">
        <i class="pi pi-map-marker mr-1" aria-hidden="true" />
        {{ distancia(props.tecnico.distancia_km) }} km
      </span>
      <Tag
        v-if="props.tecnico.cubre === true"
        value="Cubre tu zona"
        icon="pi pi-check-circle"
        severity="success"
      />
    </div>

    <div class="mt-auto flex flex-wrap gap-2 pt-5">
      <Button
        label="Ver perfil"
        severity="secondary"
        variant="outlined"
        class="flex-1"
        @click="verPerfil"
      />
      <Button
        label="Solicitar"
        icon="pi pi-send"
        class="flex-1"
        :loading="props.cargandoSolicitud"
        :disabled="props.cargandoSolicitud"
        @click="emit('solicitar', props.tecnico)"
      />
    </div>
  </article>
</template>
