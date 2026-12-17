<script setup lang="ts">
import Button from 'primevue/button'
import type { Solicitud } from '../../types/solicitudes'

interface AccionesDisponibles {
  esMiSolicitud: boolean
  esTecnico: boolean
  esAdmin: boolean
  esSolicitudDirecta: boolean
  puedeCancelar: boolean
  puedeReportarNoLlegada: boolean
  puedeCalificar: boolean
  puedeAceptarSolicitudDirigida: boolean
  puedePostular: boolean
  puedeRegistrarLlegada: boolean
  puedeCompletar: boolean
  puedeRechazarOferta: boolean
  esSolicitudDirigidaParaTecnico: boolean
}

defineProps<{
  solicitud: Solicitud
  acciones: AccionesDisponibles
  procesando: boolean
  fechaHora: (valor: string | Date | null | undefined) => string
}>()

const emit = defineEmits<{
  buscarTecnico: []
  cancelar: []
  reportarNoLlegada: []
  calificar: []
  aceptarSolicitudDirigida: []
  postular: []
  registrarLlegada: []
  completar: []
  rechazarOferta: []
}>()
</script>

<template>
  <div class="surface-panel p-5">
    <h2 class="text-sm font-semibold text-ink">Acciones disponibles</h2>
    <div class="mt-3 flex flex-col gap-2">
      <template v-if="acciones.esMiSolicitud">
        <Button
          v-if="
            acciones.esSolicitudDirecta &&
            (solicitud.estado === 'rechazada' || solicitud.estado === 'expirada')
          "
          label="Buscar otro técnico"
          icon="pi pi-search"
          @click="emit('buscarTecnico')"
        />
        <Button
          v-if="acciones.puedeCancelar"
          label="Cancelar solicitud"
          icon="pi pi-times"
          severity="warn"
          variant="outlined"
          @click="emit('cancelar')"
        />
        <div
          v-if="solicitud.estado === 'aceptada' && !solicitud.fecha_llegada_tecnico"
          class="rounded-lg bg-cloud p-3 text-xs text-muted"
        >
          <p>
            La hora indicada es propuesta. Si el técnico no llega, podrás reportarlo después de 30 minutos de tolerancia; el reporte será revisado por administración.
          </p>
          <Button
            v-if="acciones.puedeReportarNoLlegada"
            label="Reportar que no llegó"
            icon="pi pi-exclamation-triangle"
            severity="warn"
            variant="outlined"
            class="mt-3 w-full"
            @click="emit('reportarNoLlegada')"
          />
        </div>
        <p
          v-if="solicitud.estado === 'aceptada' && solicitud.fecha_llegada_tecnico"
          class="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800"
        >
          El técnico registró su llegada a las {{ fechaHora(solicitud.fecha_llegada_tecnico) }}. La cancelación normal no crea una inasistencia.
        </p>
        <Button
          v-if="acciones.puedeCalificar"
          label="Calificar servicio"
          icon="pi pi-star"
          @click="emit('calificar')"
        />
        <p
          v-if="solicitud.estado === 'pendiente'"
          class="rounded-lg bg-cloud p-3 text-xs text-muted"
        >
          <i class="pi pi-users mr-1" />
          Esperando propuestas de técnicos.
        </p>
        <p
          v-else-if="solicitud.estado === 'completada' && solicitud.calificacion"
          class="rounded-lg bg-cloud p-3 text-xs text-muted"
        >
          <i class="pi pi-check-circle mr-1" />Servicio finalizado y calificado.
        </p>
      </template>

      <template v-if="acciones.esTecnico">
        <Button
          v-if="acciones.puedeAceptarSolicitudDirigida"
          label="Aceptar solicitud"
          icon="pi pi-check"
          :loading="procesando"
          @click="emit('aceptarSolicitudDirigida')"
        />
        <Button
          v-if="acciones.puedePostular"
          label="Postular a este trabajo"
          icon="pi pi-send"
          @click="emit('postular')"
        />
        <Button
          v-else-if="solicitud.estado === 'pendiente' && !solicitud.tecnico"
          label="Ya postulaste"
          icon="pi pi-clock"
          severity="secondary"
          variant="outlined"
          disabled
        />
        <Button
          v-if="acciones.puedeRegistrarLlegada"
          label="Registrar que llegué"
          icon="pi pi-map-marker"
          :loading="procesando"
          @click="emit('registrarLlegada')"
        />
        <Button
          v-if="acciones.puedeCompletar"
          label="Marcar como completada"
          icon="pi pi-flag"
          @click="emit('completar')"
        />
        <Button
          v-if="acciones.puedeRechazarOferta"
          label="Rechazar oferta"
          icon="pi pi-times"
          severity="warn"
          variant="outlined"
          @click="emit('rechazarOferta')"
        />
        <p
          v-if="acciones.esSolicitudDirigidaParaTecnico"
          class="rounded-lg bg-cloud p-3 text-xs text-muted"
        >
          <i class="pi pi-clock mr-1" />El cliente te envió una solicitud directa.
          Respóndela antes de que venza el plazo.
        </p>
        <p
          v-else-if="solicitud.estado === 'aceptada' && !solicitud.fecha_llegada_tecnico"
          class="rounded-lg bg-cloud p-3 text-xs text-muted"
        >
          <i class="pi pi-check-circle mr-1" />Servicio aceptado. Registra tu llegada desde el lugar antes de iniciar la completación.
        </p>
      </template>

      <p v-if="acciones.esAdmin" class="rounded-lg bg-cloud p-3 text-xs text-muted">
        <i class="pi pi-shield mr-1" />Vista de administrador, sin acciones disponibles.
      </p>
    </div>
  </div>
</template>
