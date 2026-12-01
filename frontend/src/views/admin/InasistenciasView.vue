<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Skeleton from 'primevue/skeleton'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import { RouterLink } from 'vue-router'
import AppLayout from '../../components/layout/AppLayout.vue'
import AppPageHeader from '../../components/layout/AppPageHeader.vue'
import { solicitudesApi, type ReporteNoLlegada } from '../../services/solicitudes'

const toast = useToast()
const reportes = ref<ReporteNoLlegada[]>([])
const cargando = ref(false)
const error = ref('')
const procesandoId = ref<string | null>(null)
const notas = ref<Record<string, string>>({})

onMounted(() => {
  void cargar()
})

async function cargar() {
  cargando.value = true
  error.value = ''
  try {
    reportes.value = await solicitudesApi.listarReportesNoLlegada()
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'No se pudieron cargar los reportes'
  } finally {
    cargando.value = false
  }
}

async function revisar(reporte: ReporteNoLlegada, decision: 'confirmada' | 'descartada') {
  procesandoId.value = reporte.solicitud_id
  try {
    await solicitudesApi.revisarNoLlegada(
      reporte.solicitud_id,
      decision,
      notas.value[reporte.solicitud_id]?.trim() || undefined,
    )
    toast.add({
      severity: 'success',
      summary: decision === 'confirmada' ? 'Inasistencia confirmada' : 'Reporte descartado',
      detail:
        decision === 'confirmada'
          ? 'El contador público del técnico refleja ahora esta inasistencia.'
          : 'El reporte no afecta el contador público del técnico.',
      life: 3500,
    })
    await cargar()
  } catch (err) {
    toast.add({
      severity: 'error',
      summary: 'No se pudo revisar el reporte',
      detail: err instanceof Error ? err.message : 'Intenta nuevamente.',
      life: 4000,
    })
  } finally {
    procesandoId.value = null
  }
}

function fechaHora(fecha: string | null, hora?: string | null) {
  if (!fecha) return 'No indicada'
  const valor = hora
    ? new Date(`${fecha.slice(0, 10)}T${hora.slice(0, 5)}:00-05:00`)
    : new Date(fecha)
  return Number.isNaN(valor.getTime())
    ? `${fecha}${hora ? ` ${hora}` : ''}`
    : valor.toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: hora ? 'short' : undefined })
}
</script>

<template>
  <AppLayout>
    <section class="app-page">
      <AppPageHeader
        titulo="Reportes de inasistencia"
        subtitulo="Revisa la información antes de confirmar o descartar cada reporte. Solo los confirmados aparecen en el perfil público."
        icono="pi pi-exclamation-triangle"
      >
        <template #acciones>
          <Button
            label="Actualizar"
            icon="pi pi-refresh"
            severity="secondary"
            variant="outlined"
            :loading="cargando"
            @click="cargar"
          />
        </template>
      </AppPageHeader>

      <div v-if="error" class="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
        <i class="pi pi-exclamation-triangle mr-1" />{{ error }}
      </div>

      <div v-else-if="cargando" class="flex flex-col gap-4">
        <Skeleton v-for="fila in 3" :key="fila" height="14rem" />
      </div>

      <div v-else-if="!reportes.length" class="surface-panel empty-state">
        <span class="empty-state-icon"><i class="pi pi-check-circle" /></span>
        <p class="text-sm font-semibold text-ink">No hay reportes pendientes</p>
        <p class="max-w-sm text-sm text-muted">Cuando un cliente reporte que el técnico no llegó, aparecerá aquí.</p>
      </div>

      <div v-else class="flex flex-col gap-4">
        <article
          v-for="reporte in reportes"
          :key="reporte.solicitud_id"
          class="surface-panel p-5"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p class="font-semibold text-ink">
                {{ reporte.tecnico_nombres }} {{ reporte.tecnico_apellidos }}
              </p>
              <p class="mt-1 text-sm text-muted">
                Reportado por {{ reporte.cliente_nombres }} {{ reporte.cliente_apellidos }}
              </p>
            </div>
            <RouterLink
              :to="{ name: 'solicitud-detalle', params: { id: reporte.solicitud_id } }"
              class="text-sm font-medium text-pacific underline"
            >
              Ver solicitud
            </RouterLink>
          </div>

          <dl class="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt class="text-xs text-muted">Hora propuesta</dt>
              <dd class="mt-1 text-ink">{{ fechaHora(reporte.fecha_propuesta, reporte.hora_propuesta) }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Fecha del reporte</dt>
              <dd class="mt-1 text-ink">{{ fechaHora(reporte.fecha_reporte) }}</dd>
            </div>
          </dl>

          <div class="mt-4 rounded-lg bg-[var(--p-surface-100)] p-3 dark:bg-[var(--p-surface-800)]">
            <p class="text-xs font-medium text-muted">Motivo informado</p>
            <p class="mt-1 whitespace-pre-line text-sm text-ink">{{ reporte.motivo }}</p>
          </div>
          <p class="mt-3 text-sm text-ink">{{ reporte.descripcion }}</p>

          <label :for="`nota-${reporte.solicitud_id}`" class="mt-4 block text-sm font-medium text-ink">
            Nota administrativa (opcional)
          </label>
          <Textarea
            :id="`nota-${reporte.solicitud_id}`"
            v-model="notas[reporte.solicitud_id]"
            rows="2"
            auto-resize
            maxlength="500"
            class="mt-2 w-full"
          />

          <div class="mt-4 flex flex-wrap justify-end gap-2">
            <Button
              label="Descartar reporte"
              icon="pi pi-times"
              severity="secondary"
              variant="outlined"
              :loading="procesandoId === reporte.solicitud_id"
              :disabled="Boolean(procesandoId)"
              @click="revisar(reporte, 'descartada')"
            />
            <Button
              label="Confirmar inasistencia"
              icon="pi pi-check"
              severity="danger"
              :loading="procesandoId === reporte.solicitud_id"
              :disabled="Boolean(procesandoId)"
              @click="revisar(reporte, 'confirmada')"
            />
          </div>
        </article>
      </div>
    </section>
  </AppLayout>
</template>
