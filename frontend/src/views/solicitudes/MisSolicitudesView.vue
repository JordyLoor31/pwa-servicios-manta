<script setup lang="ts">
import { defineAsyncComponent, nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Paginator, { type PageState } from 'primevue/paginator'
import Skeleton from 'primevue/skeleton'
import SelectButton from 'primevue/selectbutton'
import Tag from 'primevue/tag'
import AppLayout from '../../components/layout/AppLayout.vue'
import AppPageHeader from '../../components/layout/AppPageHeader.vue'
import ConfiguracionPendienteDialog from '../../components/onboarding/ConfiguracionPendienteDialog.vue'
import { useRequiereConfiguracion } from '../../composables/auth/useOnboarding'
import CalificarServicioDialog from '../../components/solicitudes/CalificarServicioDialog.vue'
import { SOLICITUDES_POR_PAGINA } from '../../composables/solicitudes/useSolicitudListado'
import { useSolicitudes } from '../../composables/solicitudes/useSolicitudes'
import type { EstadoSolicitud, Solicitud } from '../../types/solicitudes'
import {
  estadoSeveridad,
  estadoLabel,
  esSolicitudDirectaIdentificable,
  formatearPropuestaLlegada,
} from '../../utils/solicitudes'
import { useSolicitudEvents } from '../../composables/solicitudes/useSolicitudEvents'

const router = useRouter()
const listaRef = ref<HTMLElement | null>(null)

const {
  solicitudes,
  cargando,
  total,
  page,
  filtroEstado,
  formAbierto,
  cambiarFiltroEstado,
  abrirFormulario,
  cargar,
  irPagina,
} = useSolicitudes()

const { estado: estadoConfiguracion, dialogoVisible: configuracionPendienteVisible, verificar } =
  useRequiereConfiguracion()

// El formulario de solicitud (calendario, autocompletado) solo se descarga al abrirlo.
const NuevaSolicitudDialog = defineAsyncComponent(
  () => import('../../components/solicitudes/NuevaSolicitudDialog.vue'),
)
const formularioMontado = ref(false)

async function nuevaSolicitud() {
  if (await verificar()) {
    formularioMontado.value = true
    abrirFormulario()
  }
}

const calificarVisible = ref(false)
const solicitudCalificar = ref<Solicitud | null>(null)

const FRECUENCIAS: { valor: 'todos' | EstadoSolicitud; label: string }[] = [
  { valor: 'todos', label: 'Todos' },
  { valor: 'pendiente', label: 'Pendiente' },
  { valor: 'aceptada', label: 'Aceptada' },
  { valor: 'completada', label: 'Completada' },
  { valor: 'rechazada', label: 'Rechazada' },
  { valor: 'cancelada', label: 'Cancelada' },
]

const placeholders = Array.from({ length: 3 }, (_, i) => ({ id: `skeleton-${i}` }))

async function onCreada(creada: Solicitud) {
  await cargar({ retrocederSiVacia: true })
  await router.push({
    name: 'solicitud-detalle',
    params: { id: creada.id },
    query: page.value > 1 ? { page: String(page.value) } : {},
  })
}

function abrirDetalle(solicitud: Solicitud) {
  void router.push({
    name: 'solicitud-detalle',
    params: { id: solicitud.id },
    query: page.value > 1 ? { page: String(page.value) } : {},
  })
}

function abrirCalificar(solicitud: Solicitud) {
  solicitudCalificar.value = solicitud
  calificarVisible.value = true
}

function cerrarCalificar() {
  calificarVisible.value = false
}

async function onCalificada() {
  await cargar({ retrocederSiVacia: true })
}

useSolicitudEvents({ actualizada: () => void cargar({ retrocederSiVacia: true }) })

async function cambiarPagina(evento: PageState) {
  await irPagina(evento.page + 1)
  await nextTick()
  listaRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <AppLayout>
    <section class="app-page">

      <AppPageHeader titulo="Mis solicitudes" icono="pi pi-list-check">
        <template #subtitulo>{{ total }} {{ total === 1 ? 'solicitud' : 'solicitudes' }} de servicio a técnicos.</template>
        <template #acciones>
          <Button label="Nueva solicitud" icon="pi pi-plus" @click="nuevaSolicitud" />
        </template>
      </AppPageHeader>

      <div class="-mx-1 mb-5 overflow-x-auto px-1 pb-1">
        <SelectButton
          :model-value="filtroEstado"
          :options="FRECUENCIAS"
          option-label="label"
          option-value="valor"
          :allow-empty="false"
          aria-label="Filtrar por estado"
          class="filter-segmented"
          @update:model-value="cambiarFiltroEstado"
        />
      </div>

      <div v-if="solicitudes.length === 0 && !cargando" class="empty-state">
        <span class="empty-state-icon"><i class="pi pi-inbox" /></span>
        <p class="text-sm font-semibold text-ink">Sin solicitudes</p>
        <p class="text-sm text-muted">Aún no has solicitado ningún servicio.</p>
        <Button label="Solicitar mi primer servicio" icon="pi pi-plus" class="mt-3" @click="nuevaSolicitud" />
      </div>

      <div v-else ref="listaRef" class="flex flex-col gap-3">
        <div
          v-for="item in cargando ? placeholders : solicitudes"
          :key="item.id"
          class="list-card"
        >
          <template v-if="cargando">
            <div class="flex items-center justify-between">
              <Skeleton width="7rem" height="1.5rem" />
              <Skeleton width="5rem" height="1.25rem" />
            </div>
            <Skeleton width="100%" height="0.9rem" class="mt-3" />
            <Skeleton width="45%" height="0.8rem" class="mt-2" />
          </template>
          <template v-else>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <i class="pi pi-wrench text-pacific" />
                <span class="font-semibold text-ink">
                  {{ (item as Solicitud).tecnico?.nombres ?? 'Técnico' }} {{ (item as Solicitud).tecnico?.apellidos ?? 'por asignar' }}
                </span>
                <Tag
                  :value="estadoLabel((item as Solicitud).estado)"
                  :severity="estadoSeveridad((item as Solicitud).estado)"
                />
                <Tag
                  v-if="esSolicitudDirectaIdentificable(item as Solicitud)"
                  value="Solicitud directa"
                  icon="pi pi-send"
                  severity="info"
                />
                <Tag
                  v-else-if="(item as Solicitud).tecnico"
                  value="Técnico asignado"
                  icon="pi pi-user"
                  severity="secondary"
                />
              </div>
              <div class="flex flex-wrap gap-2">
                <Button
                  v-if="(item as Solicitud).estado === 'completada' && !(item as Solicitud).calificacion"
                  label="Calificar"
                  icon="pi pi-star"
                  size="small"
                  @click="abrirCalificar(item as Solicitud)"
                />
                <Button
                  label="Ver detalle"
                  icon="pi pi-eye"
                  severity="secondary"
                  variant="outlined"
                  size="small"
                  @click="abrirDetalle(item as Solicitud)"
                />
              </div>
            </div>
            <p class="mt-3 text-sm text-ink">{{ (item as Solicitud).descripcion }}</p>
            <p class="mt-1 text-sm text-muted">
              <i class="pi pi-map-marker mr-1" />{{ (item as Solicitud).direccion || 'Dirección no indicada' }}
            </p>
            <div class="mt-2 flex flex-wrap gap-3 text-xs text-muted">
              <span>
                <i class="pi pi-calendar mr-1" />
                {{ new Date((item as Solicitud).fecha_solicitud).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' }) }}
              </span>
              <span v-if="formatearPropuestaLlegada((item as Solicitud).fecha_propuesta, (item as Solicitud).hora_propuesta)">
                <i class="pi pi-clock mr-1" />
                Llegada propuesta:
                {{ formatearPropuestaLlegada((item as Solicitud).fecha_propuesta, (item as Solicitud).hora_propuesta) }}
              </span>
              <span v-if="(item as Solicitud).motivo_rechazo" class="text-red-500">
                <i class="pi pi-comment mr-1" />{{ (item as Solicitud).motivo_rechazo }}
              </span>
            </div>
          </template>
        </div>

        <Paginator
          v-if="total > SOLICITUDES_POR_PAGINA"
          :first="(page - 1) * SOLICITUDES_POR_PAGINA"
          :rows="SOLICITUDES_POR_PAGINA"
          :total-records="total"
          template="PrevPageLink PageLinks NextPageLink"
          class="mt-5"
          @page="cambiarPagina"
        />
      </div>

      <NuevaSolicitudDialog v-if="formularioMontado" v-model:visible="formAbierto" @creada="onCreada" />
      <ConfiguracionPendienteDialog
        v-model:visible="configuracionPendienteVisible"
        :estado="estadoConfiguracion"
        titulo="Antes de crear una solicitud"
      />
      <CalificarServicioDialog
        :visible="calificarVisible"
        :solicitud="solicitudCalificar"
        @close="cerrarCalificar"
        @calificada="onCalificada"
      />
    </section>
  </AppLayout>
</template>
