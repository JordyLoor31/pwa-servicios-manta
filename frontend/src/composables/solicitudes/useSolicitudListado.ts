import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import { solicitudesApi } from '../../services/solicitudes'
import type { EstadoSolicitud, Solicitud } from '../../types/solicitudes'

export const SOLICITUDES_POR_PAGINA = 5
const QUERY_RETROCEDER_PAGINA = 'retrocederPagina'

function leerPagina(valor: unknown) {
  const texto = Array.isArray(valor) ? valor[0] : valor
  const pagina = Number(texto)
  return Number.isInteger(pagina) && pagina > 0 ? pagina : 1
}

export function useSolicitudListado(esCliente: { value: boolean }) {
  const toast = useToast()
  const route = useRoute()
  const router = useRouter()
  const solicitudes = ref<Solicitud[]>([])
  const total = ref(0)
  const page = ref(leerPagina(route.query.page))
  const cargando = ref(false)
  const filtroEstado = ref<'todos' | EstadoSolicitud>('todos')
  let cargaActual = 0
  const totalPaginas = computed(() =>
    Math.max(1, Math.ceil(total.value / SOLICITUDES_POR_PAGINA)),
  )
  const rutaApi = () => (esCliente.value ? '/solicitudes/mis' : '/solicitudes/recibidas')

  function sincronizarPaginaUrl() {
    const query = { ...route.query }
    if (page.value > 1) query.page = String(page.value)
    else delete query.page
    delete query[QUERY_RETROCEDER_PAGINA]

    const paginaUrl = page.value > 1 ? String(page.value) : undefined
    if (route.query.page === paginaUrl && route.query[QUERY_RETROCEDER_PAGINA] === undefined) {
      return
    }
    void router.replace({ query })
  }

  async function cargar(opciones: { retrocederSiVacia?: boolean } = {}) {
    const idCarga = ++cargaActual
    const retrocederSiVacia =
      opciones.retrocederSiVacia ?? route.query[QUERY_RETROCEDER_PAGINA] === 'anterior'
    cargando.value = true
    try {
      while (true) {
        const respuesta = await solicitudesApi.listar(
          rutaApi(),
          page.value,
          SOLICITUDES_POR_PAGINA,
          filtroEstado.value === 'todos' ? undefined : filtroEstado.value,
        )
        if (idCarga !== cargaActual) return
        total.value = respuesta.total
        const datosPagina =
          respuesta.data.length > SOLICITUDES_POR_PAGINA
            ? respuesta.data.slice(
                (page.value - 1) * SOLICITUDES_POR_PAGINA,
                page.value * SOLICITUDES_POR_PAGINA,
              )
            : respuesta.data
        const paginas = Math.max(
          1,
          Math.ceil(respuesta.total / SOLICITUDES_POR_PAGINA),
        )
        const paginaVacia = page.value > 1 && datosPagina.length === 0

        if (page.value > paginas || paginaVacia) {
          const siguiente = retrocederSiVacia
            ? Math.max(1, Math.min(page.value - 1, paginas))
            : 1
          if (siguiente !== page.value) {
            page.value = siguiente
            sincronizarPaginaUrl()
            continue
          }
        }

        solicitudes.value = datosPagina
        break
      }
      sincronizarPaginaUrl()
    } catch (error) {
      if (idCarga !== cargaActual) return
      toast.add({
        severity: 'error',
        summary: 'Error',
        detail: error instanceof Error ? error.message : 'No se pudieron cargar las solicitudes',
        life: 4000,
      })
      solicitudes.value = []
      total.value = 0
    } finally {
      await new Promise((resolve) => setTimeout(resolve, 800))
      if (idCarga === cargaActual) cargando.value = false
    }
  }

  async function cambiarFiltroEstado(estado: 'todos' | EstadoSolicitud) {
    if (filtroEstado.value === estado) return
    filtroEstado.value = estado
    page.value = 1
    sincronizarPaginaUrl()
    await cargar({ retrocederSiVacia: false })
  }

  async function irPagina(siguiente: number) {
    if (siguiente < 1 || siguiente > totalPaginas.value || siguiente === page.value) return
    page.value = siguiente
    sincronizarPaginaUrl()
    await cargar()
  }

  watch(
    () => route.query.page,
    (paginaUrl) => {
      const siguiente = leerPagina(paginaUrl)
      if (siguiente === page.value) return
      page.value = siguiente
      void cargar()
    },
  )

  return {
    solicitudes,
    total,
    page,
    cargando,
    filtroEstado,
    totalPaginas,
    cargar,
    cambiarFiltroEstado,
    irPagina,
  }
}

