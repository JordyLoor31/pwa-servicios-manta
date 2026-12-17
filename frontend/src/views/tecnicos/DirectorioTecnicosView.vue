<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Paginator, { type PageState } from 'primevue/paginator'
import Select from 'primevue/select'
import Skeleton from 'primevue/skeleton'
import { useToast } from 'primevue/usetoast'
import AppLayout from '../../components/layout/AppLayout.vue'
import AppPageHeader from '../../components/layout/AppPageHeader.vue'
import ConfiguracionPendienteDialog from '../../components/onboarding/ConfiguracionPendienteDialog.vue'
import TecnicoCard from '../../components/tecnicos/TecnicoCard.vue'
import { useRequiereConfiguracion } from '../../composables/auth/useOnboarding'
import { categoriasApi } from '../../services/categorias'
import { direccionesApi } from '../../services/direcciones'
import { perfilTecnicoApi } from '../../services/perfil-tecnico'
import type { CategoriaServicio } from '../../types/categorias'
import type { Direccion } from '../../types/direcciones'
import type {
  OrdenExploracionTecnicos,
  TecnicoExploracion,
} from '../../types/perfil-tecnico'
import type { Solicitud, TecnicoSolicitudPreseleccionado } from '../../types/solicitudes'
import { prepararTecnicoParaSolicitud } from '../../utils/tecnicoSolicitud'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const categorias = ref<CategoriaServicio[]>([])
const tecnicos = ref<TecnicoExploracion[]>([])
const direccionPrincipal = ref<Direccion | null>(null)
const categoriaId = ref<string | null>(null)
const calificacionMin = ref<number | null>(null)
const verificado = ref(false)
const busqueda = ref('')
const orden = ref<OrdenExploracionTecnicos>('calificacion')
const pagina = ref(1)
const total = ref(0)
const cargando = ref(true)
const error = ref('')
const errorDireccion = ref('')
const errorCategorias = ref('')
const queryInicializada = ref(false)
const solicitudDirectaVisible = ref(false)
const solicitudDirectaMontada = ref(false)
const tecnicoSeleccionado = ref<TecnicoSolicitudPreseleccionado | null>(null)
const cargandoTecnicoId = ref<string | null>(null)
const limite = 12
const NuevaSolicitudDialog = defineAsyncComponent(
  () => import('../../components/solicitudes/NuevaSolicitudDialog.vue'),
)
const {
  estado: estadoConfiguracion,
  dialogoVisible: configuracionPendienteVisible,
  verificar,
} = useRequiereConfiguracion()

const opcionesCalificacion = [
  { label: 'Cualquier calificación', value: null },
  { label: '0 estrellas o más', value: 0 },
  { label: '1 estrella o más', value: 1 },
  { label: '2 estrellas o más', value: 2 },
  { label: '3 estrellas o más', value: 3 },
  { label: '4 estrellas o más', value: 4 },
  { label: '5 estrellas', value: 5 },
]
const opcionesOrden = computed<{ label: string; value: OrdenExploracionTecnicos }[]>(() => [
  ...(direccionPrincipal.value ? [{ label: 'Cercanía', value: 'cercania' as const }] : []),
  { label: 'Mejor calificados', value: 'calificacion' },
  { label: 'Menor tarifa', value: 'tarifa' },
])

const etiquetaOrden = computed(
  () => opcionesOrden.value.find((opcion) => opcion.value === orden.value)?.label ?? 'Mejor calificados',
)

function leerTexto(valor: unknown) {
  return typeof valor === 'string' ? valor : ''
}

function leerFiltrosDesdeUrl() {
  const query = route.query
  categoriaId.value = leerTexto(query.categoria_id) || null
  const puntuacionTexto = leerTexto(query.calificacion_min)
  const puntuacion = puntuacionTexto ? Number(puntuacionTexto) : Number.NaN
  calificacionMin.value =
    Number.isFinite(puntuacion) && puntuacion >= 0 && puntuacion <= 5 ? puntuacion : null
  verificado.value = leerTexto(query.verificado) === 'true'
  busqueda.value = leerTexto(query.q)
  const ordenUrl = leerTexto(query.orden)
  orden.value =
    (ordenUrl === 'cercania' && Boolean(direccionPrincipal.value)) ||
    ordenUrl === 'calificacion' ||
    ordenUrl === 'tarifa'
      ? ordenUrl
      : direccionPrincipal.value
        ? 'cercania'
        : 'calificacion'
  const paginaUrl = Number(leerTexto(query.page))
  pagina.value = Number.isInteger(paginaUrl) && paginaUrl > 0 ? paginaUrl : 1
}

function queryFiltros() {
  return {
    ...(categoriaId.value ? { categoria_id: categoriaId.value } : {}),
    ...(calificacionMin.value != null ? { calificacion_min: String(calificacionMin.value) } : {}),
    ...(verificado.value ? { verificado: 'true' } : {}),
    ...(busqueda.value.trim() ? { q: busqueda.value.trim() } : {}),
    ...(orden.value ? { orden: orden.value } : {}),
    ...(pagina.value > 1 ? { page: String(pagina.value) } : {}),
  }
}

function serializarQuery(query: Record<string, unknown>) {
  return Object.keys(query)
    .sort()
    .map((key) => `${key}=${String(query[key])}`)
    .join('&')
}

function actualizarUrl() {
  const query = queryFiltros()
  const actual = serializarQuery(route.query as Record<string, unknown>)
  const siguiente = serializarQuery(query)
  if (actual === siguiente) {
    void cargar()
    return
  }
  void router.replace({ query })
}

function aplicarFiltros() {
  pagina.value = 1
  actualizarUrl()
}

function limpiarFiltros() {
  categoriaId.value = null
  calificacionMin.value = null
  verificado.value = false
  busqueda.value = ''
  orden.value = direccionPrincipal.value ? 'cercania' : 'calificacion'
  pagina.value = 1
  actualizarUrl()
}

function cambiarPagina(evento: PageState) {
  pagina.value = evento.page + 1
  actualizarUrl()
}

async function cargar() {
  cargando.value = true
  error.value = ''
  try {
    const filtros: Parameters<typeof perfilTecnicoApi.explorar>[0] = {
      ...(categoriaId.value ? { categoria_id: categoriaId.value } : {}),
      ...(calificacionMin.value != null ? { calificacion_min: calificacionMin.value } : {}),
      ...(verificado.value ? { verificado: true } : {}),
      ...(busqueda.value.trim() ? { q: busqueda.value.trim() } : {}),
      orden: orden.value,
      page: pagina.value,
      limit: limite,
      ...(direccionPrincipal.value
        ? { lat: direccionPrincipal.value.latitud, lng: direccionPrincipal.value.longitud }
        : {}),
    }
    const respuesta = await perfilTecnicoApi.explorar(filtros)
    tecnicos.value = respuesta.data
    total.value = respuesta.total
    if (respuesta.page !== pagina.value) {
      pagina.value = respuesta.page
      void router.replace({ query: queryFiltros() })
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'No se pudo cargar el directorio de técnicos.'
    tecnicos.value = []
    total.value = 0
  } finally {
    cargando.value = false
  }
}

async function solicitarTecnico(tecnico: TecnicoExploracion) {
  if (!(await verificar())) return
  cargandoTecnicoId.value = tecnico.id
  try {
    const perfil = await perfilTecnicoApi.obtenerPerfilPublico(tecnico.id)
    tecnicoSeleccionado.value = prepararTecnicoParaSolicitud(perfil)
    solicitudDirectaMontada.value = true
    solicitudDirectaVisible.value = true
  } catch (err) {
    toast.add({
      severity: 'error',
      summary: 'No se pudo abrir la solicitud',
      detail: err instanceof Error ? err.message : 'No se pudo cargar el perfil y las tarifas del técnico.',
      life: 4500,
    })
  } finally {
    cargandoTecnicoId.value = null
  }
}

function quitarTecnico() {
  tecnicoSeleccionado.value = null
}

async function onSolicitudCreada(solicitud: Solicitud) {
  await router.push({ name: 'solicitud-detalle', params: { id: solicitud.id } })
}

async function iniciar() {
  const [resultadoDirecciones, resultadoCategorias] = await Promise.allSettled([
    direccionesApi.listar(),
    categoriasApi.listarActivas(),
  ])
  if (resultadoDirecciones.status === 'fulfilled') {
    direccionPrincipal.value = resultadoDirecciones.value.find((direccion) => direccion.es_principal) ?? null
  } else {
    errorDireccion.value =
      resultadoDirecciones.reason instanceof Error
        ? resultadoDirecciones.reason.message
        : 'No se pudo consultar la dirección principal.'
  }
  if (resultadoCategorias.status === 'fulfilled') {
    categorias.value = resultadoCategorias.value
  } else {
    errorCategorias.value =
      resultadoCategorias.reason instanceof Error
        ? resultadoCategorias.reason.message
        : 'No se pudieron cargar las categorías.'
  }
  leerFiltrosDesdeUrl()
  queryInicializada.value = true
  if (
    serializarQuery(route.query as Record<string, unknown>) !==
    serializarQuery(queryFiltros())
  ) {
    await router.replace({ query: queryFiltros() })
    return
  }
  await cargar()
}

watch(
  () => route.query,
  () => {
    if (!queryInicializada.value) return
    leerFiltrosDesdeUrl()
    void cargar()
  },
)

onMounted(() => {
  void iniciar()
})
</script>

<template>
  <AppLayout>
    <section class="app-page">
      <AppPageHeader
        titulo="Encuentra un técnico"
        subtitulo="Explora profesionales y compara sus servicios, tarifas y reseñas."
        icono="pi pi-users"
      />

      <Message v-if="errorDireccion" severity="warn" :closable="false" class="mb-4">
        No pudimos consultar tu dirección principal. El directorio seguirá ordenado por calificación.
      </Message>
      <Message v-if="errorCategorias" severity="warn" :closable="false" class="mb-4">
        Las categorías no están disponibles en este momento; puedes buscar por nombre.
      </Message>

      <div class="surface-panel mb-5 p-4 sm:p-5">
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div class="flex flex-col gap-1.5">
            <label for="directorio-busqueda" class="text-sm font-medium text-ink">Buscar técnico</label>
            <InputText
              id="directorio-busqueda"
              v-model="busqueda"
              placeholder="Nombre o apellido"
              @keyup.enter="aplicarFiltros"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="directorio-categoria" class="text-sm font-medium text-ink">Categoría</label>
            <Select
              id="directorio-categoria"
              v-model="categoriaId"
              :options="categorias"
              option-label="nombre"
              option-value="id"
              show-clear
              placeholder="Todas las categorías"
              class="w-full"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="directorio-calificacion" class="text-sm font-medium text-ink">Calificación mínima</label>
            <Select
              id="directorio-calificacion"
              v-model="calificacionMin"
              :options="opcionesCalificacion"
              option-label="label"
              option-value="value"
              class="w-full"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="directorio-orden" class="text-sm font-medium text-ink">Ordenar por</label>
            <Select
              id="directorio-orden"
              v-model="orden"
              :options="opcionesOrden"
              option-label="label"
              option-value="value"
              class="w-full"
            />
          </div>
        </div>
        <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label for="directorio-verificado" class="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <Checkbox id="directorio-verificado" v-model="verificado" binary />
            Solo técnicos verificados
          </label>
          <div class="flex gap-2">
            <Button
              label="Limpiar"
              severity="secondary"
              variant="outlined"
              @click="limpiarFiltros"
            />
            <Button label="Aplicar filtros" icon="pi pi-search" @click="aplicarFiltros" />
          </div>
        </div>
      </div>

      <div v-if="error" class="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
        <p><i class="pi pi-exclamation-triangle mr-1" />{{ error }}</p>
        <Button label="Reintentar" icon="pi pi-refresh" size="small" class="mt-3" @click="cargar" />
      </div>

      <div v-if="cargando" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div v-for="n in 6" :key="n" class="surface-panel p-4">
          <div class="flex items-center gap-3">
            <Skeleton shape="circle" size="4rem" />
            <div class="flex-1">
              <Skeleton width="70%" height="1rem" />
              <Skeleton width="45%" height="0.8rem" class="mt-2" />
            </div>
          </div>
          <Skeleton width="100%" height="2rem" class="mt-4" />
          <Skeleton width="55%" height="1rem" class="mt-4" />
          <Skeleton width="100%" height="2.5rem" class="mt-5" />
        </div>
      </div>

      <template v-else-if="!error">
        <div v-if="tecnicos.length" class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p class="text-sm text-muted">
            {{ total }} {{ total === 1 ? 'técnico encontrado' : 'técnicos encontrados' }}
          </p>
          <p class="text-xs text-muted">Orden: {{ etiquetaOrden }}</p>
        </div>

        <div v-if="tecnicos.length" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <TecnicoCard
            v-for="tecnico in tecnicos"
            :key="tecnico.id"
            :tecnico="tecnico"
            :cargando-solicitud="cargandoTecnicoId === tecnico.id"
            @solicitar="solicitarTecnico"
          />
        </div>

        <div v-else class="empty-state">
          <span class="empty-state-icon"><i class="pi pi-search" /></span>
          <p class="text-sm font-semibold text-ink">No encontramos técnicos</p>
          <p class="text-sm text-muted">Prueba cambiar la búsqueda o quitar algún filtro.</p>
        </div>

        <Paginator
          v-if="total > limite"
          :first="(pagina - 1) * limite"
          :rows="limite"
          :total-records="total"
          template="PrevPageLink PageLinks NextPageLink"
          class="mt-5"
          @page="cambiarPagina"
        />
      </template>

      <NuevaSolicitudDialog
        v-if="solicitudDirectaMontada"
        v-model:visible="solicitudDirectaVisible"
        :tecnico-preseleccionado="tecnicoSeleccionado"
        @quitar-tecnico="quitarTecnico"
        @creada="onSolicitudCreada"
      />
      <ConfiguracionPendienteDialog
        v-model:visible="configuracionPendienteVisible"
        :estado="estadoConfiguracion"
        titulo="Antes de solicitar a un técnico"
      />
    </section>
  </AppLayout>
</template>
