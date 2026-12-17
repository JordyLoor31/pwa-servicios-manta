<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Paginator, { type PageState } from 'primevue/paginator'
import Skeleton from 'primevue/skeleton'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import AppLayout from '../../components/layout/AppLayout.vue'
import AppPageHeader from '../../components/layout/AppPageHeader.vue'
import SolicitudRecibidaCard from '../../components/solicitudes/SolicitudRecibidaCard.vue'
import ConfirmarCompletacionDialog from '../../components/solicitudes/ConfirmarCompletacionDialog.vue'
import ConfiguracionPendienteDialog from '../../components/onboarding/ConfiguracionPendienteDialog.vue'
import { useRequiereConfiguracion } from '../../composables/auth/useOnboarding'
import PostularDialog from '../../components/solicitudes/PostularDialog.vue'
import { SOLICITUDES_POR_PAGINA } from '../../composables/solicitudes/useSolicitudListado'
import { useSolicitudes } from '../../composables/solicitudes/useSolicitudes'
import { limpiarNotificacionesNuevas } from '../../composables/notificaciones/useNotificaciones'
import { useSolicitudEvents, type EventoSolicitud } from '../../composables/solicitudes/useSolicitudEvents'
import { useAuthz } from '../../composables/auth/useAuthz'
import { perfilTecnicoApi } from '../../services/perfil-tecnico'
import { solicitudesApi } from '../../services/solicitudes'
import type { PerfilPublico } from '../../types/perfil-tecnico'
import type { Solicitud } from '../../types/solicitudes'
import { ofertaExpirada, tiempoRestanteOferta } from '../../utils/solicitudes'

const router = useRouter()
const listaRef = ref<HTMLElement | null>(null)
const toast = useToast()
const propuestaVisible = ref(false)
const ofertaPostular = ref<Solicitud | null>(null)
const aceptarDirectaVisible = ref(false)
const procesandoAceptacion = ref(false)
const tarifasPropias = ref<PerfilPublico['tarifas']>([])
const cargandoTarifas = ref(true)
const errorTarifas = ref('')
const ahora = ref(Date.now())
let reloj: number | undefined
const { usuario } = useAuthz()

const {
  solicitudes,
  cargando,
  total,
  page,
  solicitudActiva,
  confirmarAccionVisible,
  motivoRechazo,
  confirmarRechazar,
  ejecutarAccion,
  cerrarConfirmacion,
  cargar,
  irPagina,
} = useSolicitudes()

const confirmarCompletacionVisible = ref(false)

function abrirConfirmarCompletacion(solicitud: Solicitud) {
  solicitudActiva.value = solicitud
  confirmarCompletacionVisible.value = true
}

function cerrarConfirmarCompletacion() {
  confirmarCompletacionVisible.value = false
}

const placeholders = Array.from({ length: 3 }, (_, i) => ({ id: `skeleton-${i}` }))

function onSolicitudNueva(event: CustomEvent<EventoSolicitud>) {
  const payload = event.detail
  const cliente = payload?.solicitud?.cliente
  toast.add({
    severity: 'success',
    summary: 'Nueva solicitud',
    detail: `${cliente?.nombres ?? 'Un cliente'} quiere un servicio. Ábrela para responder.`,
    life: 6000,
  })
  void cargar({ retrocederSiVacia: true })
}

const { estado: estadoConfiguracion, dialogoVisible: configuracionPendienteVisible, verificar } =
  useRequiereConfiguracion()

async function abrirPostulacion(solicitud: Solicitud) {
  if (!(await verificar())) return
  ofertaPostular.value = solicitud
  propuestaVisible.value = true
}

function verDetalle(solicitud: Solicitud) {
  void router.push({
    name: 'solicitud-detalle',
    params: { id: solicitud.id },
    query: page.value > 1 ? { page: String(page.value) } : {},
  })
}

function tarifaParaSolicitud(solicitud: Solicitud | null) {
  if (!solicitud?.tecnico || !solicitud.categorias || solicitud.categorias.length !== 1) return null
  const categoriaId = solicitud.categorias[0].id
  const tipo =
    solicitud.tipos_servicio_por_categoria?.[categoriaId]?.[0] ??
    solicitud.tipos_servicio?.[0]
  if (!tipo) return null
  return tarifasPropias.value.find(
    (tarifa) => tarifa.categoria_id === categoriaId && tarifa.tipo_servicio === tipo,
  ) ?? null
}

function prepararAceptacion(solicitud: Solicitud) {
  solicitudActiva.value = solicitud
  aceptarDirectaVisible.value = true
}

async function aceptarSolicitudDirigida() {
  const solicitud = solicitudActiva.value
  if (!solicitud) return
  if (ofertaExpirada(solicitud.fecha_expiracion_oferta, ahora.value)) {
    aceptarDirectaVisible.value = false
    toast.add({
      severity: 'warn',
      summary: 'Plazo vencido',
      detail: 'Esta solicitud ya no está disponible para aceptar.',
      life: 3500,
    })
    await cargar({ retrocederSiVacia: true })
    return
  }
  if (!tarifaParaSolicitud(solicitud)) {
    toast.add({
      severity: 'warn',
      summary: 'Falta una tarifa',
      detail: 'Configura una tarifa para este tipo de servicio antes de aceptar.',
      life: 4000,
    })
    return
  }
  procesandoAceptacion.value = true
  try {
    await solicitudesApi.aceptarSolicitudDirigida(solicitud.id)
    aceptarDirectaVisible.value = false
    toast.add({ severity: 'success', summary: 'Solicitud aceptada', life: 3500 })
    await cargar({ retrocederSiVacia: true })
  } catch (err) {
    toast.add({
      severity: 'error',
      summary: 'No se pudo aceptar la solicitud',
      detail: err instanceof Error ? err.message : 'Inténtalo nuevamente.',
      life: 4500,
    })
  } finally {
    procesandoAceptacion.value = false
  }
}

async function cargarTarifasPropias() {
  const tecnicoId = usuario.value?.id
  if (!tecnicoId) {
    cargandoTarifas.value = false
    return
  }
  try {
    const perfil = await perfilTecnicoApi.obtenerPerfilPublico(tecnicoId)
    tarifasPropias.value = perfil.tarifas
  } catch (err) {
    errorTarifas.value =
      err instanceof Error ? err.message : 'No se pudieron consultar tus tarifas.'
    toast.add({
      severity: 'error',
      summary: 'No se pudieron consultar tus tarifas',
      detail: errorTarifas.value,
      life: 4500,
    })
  } finally {
    cargandoTarifas.value = false
  }
}

useSolicitudEvents({
  nueva: onSolicitudNueva,
  actualizada: () => void cargar({ retrocederSiVacia: true }),
})

limpiarNotificacionesNuevas()
onMounted(() => {
  void cargarTarifasPropias()
  reloj = window.setInterval(() => {
    ahora.value = Date.now()
  }, 30_000)
})
onUnmounted(() => {
  if (reloj !== undefined) window.clearInterval(reloj)
})

async function cambiarPagina(evento: PageState) {
  await irPagina(evento.page + 1)
  await nextTick()
  listaRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <AppLayout>
    <section class="app-page">

      <AppPageHeader titulo="Solicitudes recibidas" icono="pi pi-inbox">
        <template #subtitulo>Tienes {{ total }} {{ total === 1 ? 'solicitud' : 'solicitudes' }} de clientes en Manta.</template>
      </AppPageHeader>

      <div v-if="solicitudes.length === 0 && !cargando" class="empty-state">
        <span class="empty-state-icon"><i class="pi pi-inbox" /></span>
        <p class="text-sm font-semibold text-ink">Sin solicitudes por ahora</p>
        <p class="text-sm text-muted">Aún no has recibido solicitudes de servicios.</p>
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
          <SolicitudRecibidaCard
            v-else
            :solicitud="item as Solicitud"
            :ahora="ahora"
            :tarifa-directa="tarifaParaSolicitud(item as Solicitud)"
            :cargando-tarifa="cargandoTarifas"
            @postular="abrirPostulacion(item as Solicitud)"
            @aceptar="prepararAceptacion(item as Solicitud)"
            @completar="abrirConfirmarCompletacion(item as Solicitud)"
            @rechazar="confirmarRechazar(item as Solicitud)"
            @ver-detalle="verDetalle(item as Solicitud)"
          />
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

      <ConfiguracionPendienteDialog
        v-model:visible="configuracionPendienteVisible"
        :estado="estadoConfiguracion"
        titulo="Antes de postularte"
      />
      <PostularDialog
        v-model:visible="propuestaVisible"
        :solicitud="ofertaPostular"
        @enviada="cargar"
      />

      <Dialog
        v-model:visible="confirmarAccionVisible"
        header="Rechazar solicitud"
        modal
        class="w-full max-w-sm"
      >
        <div class="flex flex-col gap-2">
          <p class="text-sm text-ink">
            Indica al cliente el motivo por el que no puedes atender esta solicitud.
          </p>
          <label for="motivo" class="text-sm font-medium text-ink">Motivo del rechazo *</label>
          <Textarea
            id="motivo"
            v-model="motivoRechazo"
            rows="3"
            auto-resize
            placeholder="Ej.: No atiendo esa zona, la reparación supera mis especialidades."
          />
        </div>
        <template #footer>
          <div class="flex justify-end gap-2">
            <Button label="Cancelar" severity="secondary" @click="cerrarConfirmacion" />
            <Button label="Rechazar" icon="pi pi-times" severity="warn" @click="ejecutarAccion" />
          </div>
        </template>
      </Dialog>

      <Dialog
        v-model:visible="aceptarDirectaVisible"
        header="Aceptar solicitud directa"
        modal
        class="w-full max-w-sm"
      >
        <div v-if="solicitudActiva" class="flex flex-col gap-3 text-sm">
          <p class="text-ink">
            ¿Aceptas la solicitud de
            <strong>{{ solicitudActiva.cliente.nombres }} {{ solicitudActiva.cliente.apellidos }}</strong>?
          </p>
          <p class="rounded-lg bg-cloud p-3 text-muted">
            <span class="font-medium text-ink">Tiempo restante:</span>
            {{ tiempoRestanteOferta(solicitudActiva.fecha_expiracion_oferta, ahora) }}
          </p>
          <div v-if="tarifaParaSolicitud(solicitudActiva)" class="rounded-lg bg-pacific/5 p-3">
            <p class="font-medium text-ink">Tarifa que se aplicará</p>
            <p class="mt-1 text-pacific">
              {{ tarifaParaSolicitud(solicitudActiva)?.tipo_servicio }}:
              {{
                new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })
                  .format(tarifaParaSolicitud(solicitudActiva)?.precio ?? 0)
              }}
              por visita
            </p>
          </div>
          <p v-else class="rounded-lg bg-amber-50 p-3 text-amber-800">
            No hay una tarifa configurada para este servicio. Actualiza tu perfil antes de aceptar.
          </p>
        </div>
        <template #footer>
          <div class="flex justify-end gap-2">
            <Button label="Cancelar" severity="secondary" @click="aceptarDirectaVisible = false" />
            <Button
              label="Aceptar solicitud"
              icon="pi pi-check"
              :loading="procesandoAceptacion"
              :disabled="!tarifaParaSolicitud(solicitudActiva) || ofertaExpirada(solicitudActiva?.fecha_expiracion_oferta, ahora)"
              @click="aceptarSolicitudDirigida"
            />
          </div>
        </template>
      </Dialog>

      <ConfirmarCompletacionDialog
        :visible="confirmarCompletacionVisible"
        :solicitud-id="solicitudActiva?.id ?? ''"
        @close="cerrarConfirmarCompletacion"
        @confirmado="cerrarConfirmarCompletacion"
      />
    </section>
  </AppLayout>
</template>
