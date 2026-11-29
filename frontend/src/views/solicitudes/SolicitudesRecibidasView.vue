<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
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
import { useSolicitudes } from '../../composables/solicitudes/useSolicitudes'
import { limpiarNotificacionesNuevas } from '../../composables/notificaciones/useNotificaciones'
import { useSolicitudEvents, type EventoSolicitud } from '../../composables/solicitudes/useSolicitudEvents'
import type { Solicitud } from '../../types/solicitudes'

const router = useRouter()
const toast = useToast()
const propuestaVisible = ref(false)
const ofertaPostular = ref<Solicitud | null>(null)

const {
  solicitudes,
  cargando,
  total,
  page,
  totalPaginas,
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
  void cargar()
}

const { estado: estadoConfiguracion, dialogoVisible: configuracionPendienteVisible, verificar } =
  useRequiereConfiguracion()

async function abrirPostulacion(solicitud: Solicitud) {
  if (!(await verificar())) return
  ofertaPostular.value = solicitud
  propuestaVisible.value = true
}

function verDetalle(solicitud: Solicitud) {
  void router.push({ name: 'solicitud-detalle', params: { id: solicitud.id } })
}

useSolicitudEvents({
  nueva: onSolicitudNueva,
  actualizada: () => void cargar(),
})

limpiarNotificacionesNuevas()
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

      <div v-else class="flex flex-col gap-3">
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
            @postular="abrirPostulacion(item as Solicitud)"
            @completar="abrirConfirmarCompletacion(item as Solicitud)"
            @rechazar="confirmarRechazar(item as Solicitud)"
            @ver-detalle="verDetalle(item as Solicitud)"
          />
        </div>

        <div v-if="total > 0" class="mt-4 flex items-center justify-center gap-3">
          <Button
            icon="pi pi-chevron-left"
            severity="secondary"
            variant="outlined"
            :disabled="page <= 1"
            aria-label="Página anterior"
            @click="irPagina(page - 1)"
          />
          <span class="text-sm text-muted">Página {{ page }} de {{ totalPaginas }}</span>
          <Button
            icon="pi pi-chevron-right"
            severity="secondary"
            variant="outlined"
            :disabled="page >= totalPaginas"
            aria-label="Página siguiente"
            @click="irPagina(page + 1)"
          />
        </div>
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

      <ConfirmarCompletacionDialog
        :visible="confirmarCompletacionVisible"
        :solicitud-id="solicitudActiva?.id ?? ''"
        @close="cerrarConfirmarCompletacion"
        @confirmado="cerrarConfirmarCompletacion"
      />
    </section>
  </AppLayout>
</template>
