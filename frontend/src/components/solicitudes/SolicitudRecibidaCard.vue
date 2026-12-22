<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import type { Solicitud } from '../../types/solicitudes'
import {
  estadoSeveridad,
  estadoLabel,
  formatearPropuestaLlegada,
  esSolicitudDirectaIdentificable,
  ofertaExpirada,
  tiempoRestanteOferta,
} from '../../utils/solicitudes'
import { urlOpenStreetMap } from '../../utils/openStreetMap'

const props = defineProps<{
  solicitud: Solicitud
  ahora: number
  tarifaDirecta?: {
    tipo_servicio: string
    precio: number
    unidad_cobro: 'por_hora' | 'por_servicio' | 'por_visita'
  } | null
  cargandoTarifa?: boolean
}>()

const emit = defineEmits<{
  postular: []
  aceptar: []
  completar: []
  rechazar: []
  verDetalle: []
}>()

const esSolicitudDirecta = computed(() => esSolicitudDirectaIdentificable(props.solicitud))
const esPendienteDirecta = computed(
  () => esSolicitudDirecta.value && props.solicitud.estado === 'pendiente',
)
const plazoVencido = computed(() =>
  ofertaExpirada(props.solicitud.fecha_expiracion_oferta, props.ahora),
)

function moneda(valor: number) {
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(valor)
}

function unidadCobro(unidad: string) {
  if (unidad === 'por_hora') return 'por hora'
  if (unidad === 'por_servicio') return 'por servicio'
  return 'por visita'
}

</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex items-center gap-2">
      <i class="pi pi-user text-pacific" />
      <span class="font-semibold text-ink">
        {{ solicitud.cliente.nombres }} {{ solicitud.cliente.apellidos }}
      </span>
      <Tag :value="estadoLabel(solicitud.estado)" :severity="estadoSeveridad(solicitud.estado)" />
      <Tag v-if="esSolicitudDirecta" value="Solicitud directa" icon="pi pi-send" severity="info" />
    </div>
    <div class="flex gap-2">
      <Button
        v-if="esPendienteDirecta"
        label="Aceptar solicitud"
        icon="pi pi-check"
        size="small"
        :disabled="plazoVencido || cargandoTarifa || !tarifaDirecta"
        @click="emit('aceptar')"
      />
      <Button
        v-if="solicitud.estado === 'pendiente' && !solicitud.tecnico && !solicitud.postulado_por_mi"
        label="Postular a este trabajo"
        icon="pi pi-send"
        size="small"
        :disabled="solicitud.tecnico_cubre_zona === false"
        @click="emit('postular')"
      />
      <Button
        v-if="solicitud.estado === 'pendiente' && solicitud.postulado_por_mi"
        label="Ya postulaste"
        icon="pi pi-clock"
        severity="secondary"
        variant="outlined"
        size="small"
        disabled
      />
      <Button
        v-if="solicitud.estado === 'aceptada'"
        label="Completar"
        icon="pi pi-flag"
        size="small"
        @click="emit('completar')"
      />
      <Button
        v-if="esPendienteDirecta"
        label="Rechazar"
        icon="pi pi-times"
        severity="warn"
        variant="outlined"
        size="small"
        @click="emit('rechazar')"
      />
      <Button
        label="Ver detalle"
        icon="pi pi-eye"
        severity="secondary"
        variant="outlined"
        size="small"
        @click="emit('verDetalle')"
      />
    </div>
  </div>
  <div v-if="esSolicitudDirecta" class="mt-3 rounded-lg border border-pacific/10 bg-pacific/5 p-3 text-sm">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="font-medium text-ink">
        <i class="pi pi-hourglass mr-1" aria-hidden="true" />
        Tiempo restante para responder:
        {{ tiempoRestanteOferta(solicitud.fecha_expiracion_oferta, props.ahora) }}
      </span>
      <span v-if="tarifaDirecta" class="font-semibold text-pacific">
        Tarifa: {{ moneda(tarifaDirecta.precio) }} {{ unidadCobro(tarifaDirecta.unidad_cobro) }}
      </span>
    </div>
    <p v-if="cargandoTarifa" class="mt-1 text-xs text-muted">Consultando la tarifa de tu perfil...</p>
    <p v-else-if="!tarifaDirecta" class="mt-1 text-xs text-amber-800">
      No encontramos una tarifa para este servicio. Actualiza tus tarifas antes de aceptar.
      <RouterLink to="/perfil" class="font-semibold underline">Ir a mi perfil</RouterLink>
    </p>
    <p v-if="plazoVencido" class="mt-1 text-xs font-medium text-red-700">
      El plazo para responder ya venció.
    </p>
  </div>
  <p class="mt-3 text-sm text-ink">{{ solicitud.descripcion }}</p>
  <div v-if="solicitud.categorias?.length" class="mt-2 flex flex-col gap-1.5">
    <div
      v-for="categoria in solicitud.categorias"
      :key="categoria.id"
      class="flex flex-wrap items-center gap-1.5"
    >
      <Tag :value="categoria.nombre" severity="info" />
      <Tag
        v-for="tipo in solicitud.tipos_servicio_por_categoria?.[categoria.id] ?? []"
        :key="tipo"
        :value="tipo"
        severity="secondary"
        size="small"
      />
    </div>
  </div>
  <p class="mt-1 text-sm text-muted">
    <i class="pi pi-map-marker mr-1" />{{ solicitud.direccion || 'Dirección no indicada' }}
    <a
      v-if="solicitud.direccion"
      :href="urlOpenStreetMap({ direccion: solicitud.direccion, latitud: solicitud.direccion_latitud, longitud: solicitud.direccion_longitud })"
      target="_blank"
      rel="noopener"
      class="ml-2 text-pacific"
    >Abrir en OpenStreetMap</a>
  </p>
  <div class="mt-2 flex flex-wrap gap-3 text-xs text-muted">
    <span>
      <i class="pi pi-calendar mr-1" />
      {{ new Date(solicitud.fecha_solicitud).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' }) }}
    </span>
    <span
      v-if="formatearPropuestaLlegada(solicitud.fecha_propuesta, solicitud.hora_propuesta)"
      class="font-medium text-pacific"
    >
      <i class="pi pi-clock mr-1" />
      Llegada propuesta:
      {{ formatearPropuestaLlegada(solicitud.fecha_propuesta, solicitud.hora_propuesta) }}
    </span>
    <span v-if="solicitud.unidad_cobro" class="font-medium text-pacific">
      <i class="pi pi-tag mr-1" />
      {{
        solicitud.unidad_cobro === 'por_hora'
          ? 'Cobro por hora'
          : solicitud.unidad_cobro === 'por_servicio'
            ? 'Cobro por servicio'
            : 'Cobro por visita'
      }}
    </span>
    <span v-if="solicitud.tecnico_distancia_km != null">
      <i class="pi pi-map-marker mr-1" />
      A {{ solicitud.tecnico_distancia_km.toFixed(2) }} km de tu ubicación
    </span>
    <span v-if="solicitud.tecnico_cubre_zona === false" class="font-medium text-amber-600">
      <i class="pi pi-exclamation-triangle mr-1" />
      Fuera de tu cobertura{{ solicitud.tecnico_radio_cobertura_km != null ? ` (${solicitud.tecnico_radio_cobertura_km} km)` : '' }}
    </span>
    <span v-else-if="solicitud.tecnico_cubre_zona" class="text-emerald-700">
      <i class="pi pi-check-circle mr-1" />Dentro de tu cobertura
    </span>
    <span v-if="solicitud.motivo_rechazo" class="text-red-500">
      <i class="pi pi-comment mr-1" />{{ solicitud.motivo_rechazo }}
    </span>
  </div>
</template>
