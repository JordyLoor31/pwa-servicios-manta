import { computed, onScopeDispose, ref, watch } from 'vue'
import { useToast } from 'primevue/usetoast'
import { categoriasApi } from '../../services/categorias'
import {
  solicitudesApi,
  type VerificacionCobertura,
} from '../../services/solicitudes'
import { useDirecciones } from '../direcciones/useDirecciones'
import type { CategoriaServicio } from '../../types/categorias'
import type {
  Solicitud,
  TecnicoDirectorio,
  TecnicoSolicitudPreseleccionado,
} from '../../types/solicitudes'

export function useNuevaSolicitud(
  obtenerTecnicoPreseleccionado: () => TecnicoSolicitudPreseleccionado | null = () => null,
) {
  const toast = useToast()
  const horasBase = Array.from({ length: 48 }, (_, indice) => {
    const hora = Math.floor(indice / 2)
    return `${String(hora).padStart(2, '0')}:${indice % 2 === 0 ? '00' : '30'}`
  })

  const categorias = ref<CategoriaServicio[]>([])
  const categoriasSeleccionadas = ref<string[]>([])
  const categoriasTags = ref<string[]>([])
  const categoriasPersonalizadas = ref<string[]>([])
  const categoriaOtro = ref(false)
  const categoriaPersonalizadaTexto = ref('')
  const fechaServicio = ref<Date>(new Date())
  const tecnicos = ref<TecnicoDirectorio[]>([])
  const cargandoTecnicos = ref(false)
  const horas = ref<string[]>([...horasBase])
  const horasValidas = computed(() => horas.value.filter(horaEsFutura))
  const horaBusqueda = ref(horasBase[0])
  const enviando = ref(false)
  const duracionOferta = ref<30 | 180 | 360 | 540>(30)
  const ofertaHastaFinDia = ref(false)
  const serviciosPorCategoria = ref<Record<string, string[]>>({})
  const idempotencyKey = ref('')

  const form = ref({ tecnico_id: '', descripcion: '', direccion: '' })
  const { direcciones, cargar: cargarDirecciones } = useDirecciones()
  const direccionSeleccionadaId = ref('')
  const direccionLatitud = ref<number | undefined>()
  const direccionLongitud = ref<number | undefined>()
  const verificacionCobertura = ref<VerificacionCobertura | null>(null)
  const estadoVerificacionCobertura = ref<'inactiva' | 'verificando' | 'respondida' | 'fallo'>(
    'inactiva',
  )
  let temporizadorCobertura: ReturnType<typeof setTimeout> | undefined
  let idVerificacionCobertura = 0
  const tecnicoPreseleccionado = computed(obtenerTecnicoPreseleccionado)
  const esSolicitudDirigida = computed(() => Boolean(tecnicoPreseleccionado.value))
  const categoriasDirigidas = computed(() => {
    const tecnico = tecnicoPreseleccionado.value
    if (!tecnico) return []
    return tecnico.categorias.filter((categoria) =>
      tecnico.tarifas.some((tarifa) => tarifa.categoria_id === categoria.id),
    )
  })
  const categoriaDirigidaId = computed(() => categoriasSeleccionadas.value[0] ?? null)
  const tarifasDirigidas = computed(() => {
    const categoriaId = categoriaDirigidaId.value
    return tecnicoPreseleccionado.value?.tarifas.filter(
      (tarifa) => tarifa.categoria_id === categoriaId,
    ) ?? []
  })
  const tiposDirigidos = computed(() =>
    tarifasDirigidas.value.map((tarifa) => ({
      label: `${tarifa.tipo_servicio} - ${new Intl.NumberFormat('es-EC', {
        style: 'currency',
        currency: 'USD',
      }).format(Number(tarifa.precio))} por visita`,
      value: tarifa.tipo_servicio,
    })),
  )
  const tipoDirigidoSeleccionado = computed(() => {
    const categoriaId = categoriaDirigidaId.value
    return categoriaId ? serviciosPorCategoria.value[categoriaId]?.[0] ?? null : null
  })

  function avisarUnaCategoria() {
    toast.add({
      group: 'nueva-solicitud',
      severity: 'warn',
      summary: 'Una categoría por solicitud',
      detail: 'Para otra categoría, crea una solicitud nueva por separado.',
      life: 4500,
    })
  }

  function actualizarServicios(categoriaId: string, valores: string[]) {
    serviciosPorCategoria.value[categoriaId] = [...new Set(
      valores.map((valor) => valor.trim().slice(0, 150)).filter(Boolean),
    )]
  }

  function actualizarCategoriasTags(valores: string[]) {
    const nombresPermitidos = new Set(categorias.value.map((categoria) => categoria.nombre))
    const etiquetas = [...new Set(valores.map((valor) => valor.trim()).filter(Boolean))]
      .filter((etiqueta) => nombresPermitidos.has(etiqueta) || etiqueta === 'Otro')

    if (etiquetas.length > 1) {
      avisarUnaCategoria()
      const categoriaActual = categoriasTags.value.find((etiqueta) => etiquetas.includes(etiqueta))
      if (categoriaActual) {
        categoriasTags.value = [categoriaActual]
        categoriasSeleccionadas.value = categorias.value
          .filter((categoria) => categoria.nombre === categoriaActual)
          .map((categoria) => categoria.id)
        categoriaOtro.value = categoriaActual === 'Otro'
        return
      }
      etiquetas.splice(1)
    }

    if (categoriasPersonalizadas.value.length > 0 && etiquetas.length > 0) {
      avisarUnaCategoria()
      return
    }

    categoriaOtro.value = etiquetas.includes('Otro')
    categoriasTags.value = etiquetas
    categoriasSeleccionadas.value = categorias.value
      .filter((categoria) => categoriasTags.value.includes(categoria.nombre))
      .map((categoria) => categoria.id)
  }

  function agregarCategoriaPersonalizada() {
    const nombre = categoriaPersonalizadaTexto.value.trim().slice(0, 80)
    if (!nombre) return
    if (categoriasSeleccionadas.value.length > 0 || categoriasPersonalizadas.value.length > 0) {
      avisarUnaCategoria()
      return
    }
    categoriasPersonalizadas.value = [...new Set([...categoriasPersonalizadas.value, nombre])]
    categoriaPersonalizadaTexto.value = ''
  }

  function eliminarCategoriaPersonalizada(nombre: string) {
    categoriasPersonalizadas.value = categoriasPersonalizadas.value.filter((actual) => actual !== nombre)
  }

  function horaEsFutura(hora: string): boolean {
    const hoy = new Date()
    const fechaEsHoy = aFechaISO(fechaServicio.value) === aFechaISO(hoy)
    if (!fechaEsHoy) return true
    const [horasTexto, minutosTexto] = hora.split(':')
    const minutosHora = Number(horasTexto) * 60 + Number(minutosTexto)
    return minutosHora > hoy.getHours() * 60 + hoy.getMinutes()
  }

  function actualizarHorasValidas() {
    const horasDisponibles = horas.value.filter(horaEsFutura)
    if (!horasDisponibles.includes(horaBusqueda.value)) {
      horaBusqueda.value = horasDisponibles[0] ?? ''
    }
  }

  async function cargarCategorias() {
    if (categorias.value.length > 0) return
    try {
      categorias.value = await categoriasApi.listarActivas()
    } catch {
      categorias.value = []
    }

  }

  async function cargarTecnicos() {
    if (esSolicitudDirigida.value) {
      tecnicos.value = []
      return
    }
    cargandoTecnicos.value = true
    try {
      tecnicos.value = await solicitudesApi.tecnicosDisponiblesPorDia(
        fechaServicio.value.getDay(),
        categoriasSeleccionadas.value,
      )
      if (form.value.tecnico_id && !tecnicos.value.some((t) => t.id === form.value.tecnico_id)) {
        form.value.tecnico_id = ''
      }
    } catch {
      tecnicos.value = []
      horaBusqueda.value = horas.value[0] ?? ''
    } finally {
      cargandoTecnicos.value = false
    }
  }

  async function cargarHoras() {
    const tecnicoId = form.value.tecnico_id
    if (!tecnicoId) {
      horaBusqueda.value = horas.value[0] ?? ''
      actualizarHorasValidas()
      return
    }
    try {
      const horasDisponibles = await solicitudesApi.horariosDisponiblesParaTecnico(
        fechaServicio.value.getDay(),
        tecnicoId,
        categoriasSeleccionadas.value,
      )
      horas.value = horasDisponibles.length > 0 ? horasDisponibles : [...horasBase]
      actualizarHorasValidas()
      if (!horasValidas.value.includes(horaBusqueda.value)) {
        horaBusqueda.value = horasValidas.value[0] ?? ''
      }
    } catch {
      horas.value = [...horasBase]
      actualizarHorasValidas()
    }
  }

  watch(fechaServicio, () => {
    actualizarHorasValidas()
    if (esSolicitudDirigida.value) void cargarHoras()
    else void cargarTecnicos()
  })

  watch(categoriasSeleccionadas, () => {
    const actuales = new Set(categoriasSeleccionadas.value)
    for (const id of Object.keys(serviciosPorCategoria.value)) {
      if (!actuales.has(id)) delete serviciosPorCategoria.value[id]
    }
    for (const id of categoriasSeleccionadas.value) {
      if (!serviciosPorCategoria.value[id]) serviciosPorCategoria.value[id] = []
    }
    void cargarTecnicos()
  }, { deep: true })

  watch(
    () => form.value.tecnico_id,
    () => {
      void cargarHoras()
    },
  )

  function cancelarVerificacionCobertura() {
    if (temporizadorCobertura) clearTimeout(temporizadorCobertura)
    temporizadorCobertura = undefined
    idVerificacionCobertura += 1
    verificacionCobertura.value = null
    estadoVerificacionCobertura.value = 'inactiva'
  }

  function programarVerificacionCobertura() {
    if (temporizadorCobertura) clearTimeout(temporizadorCobertura)
    temporizadorCobertura = undefined
    const idActual = ++idVerificacionCobertura
    verificacionCobertura.value = null

    if (
      !esSolicitudDirigida.value ||
      !direccionSeleccionadaId.value ||
      typeof direccionLatitud.value !== 'number' ||
      !Number.isFinite(direccionLatitud.value) ||
      typeof direccionLongitud.value !== 'number' ||
      !Number.isFinite(direccionLongitud.value)
    ) {
      estadoVerificacionCobertura.value = 'inactiva'
      return
    }

    const tecnicoId = tecnicoPreseleccionado.value?.id
    if (!tecnicoId) {
      estadoVerificacionCobertura.value = 'inactiva'
      return
    }

    const latitud = direccionLatitud.value
    const longitud = direccionLongitud.value
    estadoVerificacionCobertura.value = 'verificando'
    temporizadorCobertura = setTimeout(async () => {
      try {
        const resultado = await solicitudesApi.verificarCobertura(
          tecnicoId,
          latitud,
          longitud,
        )
        if (idActual !== idVerificacionCobertura) return
        verificacionCobertura.value = resultado
        estadoVerificacionCobertura.value = 'respondida'
      } catch {
        if (idActual !== idVerificacionCobertura) return
        estadoVerificacionCobertura.value = 'fallo'
      }
    }, 400)
  }

  watch(
    [direccionSeleccionadaId, () => tecnicoPreseleccionado.value?.id],
    ([id]) => {
      const direccion = direcciones.value.find((d) => d.id === id)
      if (direccion) {
        form.value.direccion = direccion.direccion_texto
        direccionLatitud.value = direccion.latitud
        direccionLongitud.value = direccion.longitud
      } else {
        form.value.direccion = ''
        direccionLatitud.value = undefined
        direccionLongitud.value = undefined
      }
      programarVerificacionCobertura()
    },
  )

  onScopeDispose(cancelarVerificacionCobertura)

  function iniciar() {
    cancelarVerificacionCobertura()
    const tecnico = tecnicoPreseleccionado.value
    form.value = { tecnico_id: tecnico?.id ?? '', descripcion: '', direccion: '' }
    categoriasSeleccionadas.value = []
    categoriasTags.value = []
    categoriasPersonalizadas.value = []
    categoriaOtro.value = false
    categoriaPersonalizadaTexto.value = ''
    fechaServicio.value = new Date()
    horas.value = [...horasBase]
    horaBusqueda.value = horasBase[0]
    direccionSeleccionadaId.value = ''
    duracionOferta.value = 30
    ofertaHastaFinDia.value = false
    serviciosPorCategoria.value = {}
    if (tecnico) {
      const categoria = tecnico.categorias.find((actual) =>
        tecnico.tarifas.some((tarifa) => tarifa.categoria_id === actual.id),
      )
      if (categoria) {
        categoriasSeleccionadas.value = [categoria.id]
        categoriasTags.value = [categoria.nombre]
        serviciosPorCategoria.value[categoria.id] = []
      }
    }
    direccionLatitud.value = undefined
    direccionLongitud.value = undefined
    idempotencyKey.value =
      globalThis.crypto?.randomUUID?.() ??
      `${Date.now()}-${Math.random().toString(36).slice(2)}`
    void cargarCategorias()
    if (!tecnico) void cargarTecnicos()
    void cargarDirecciones().then(() => {
      // Preselecciona la dirección principal para agilizar la solicitud.
      if (!direccionSeleccionadaId.value) {
        const principal = direcciones.value.find((d) => d.es_principal) ?? direcciones.value[0]
        if (principal) direccionSeleccionadaId.value = principal.id
      }
    })
  }

  function seleccionarCategoriaDirigida(id: string | null) {
    const categoria = categoriasDirigidas.value.find((actual) => actual.id === id)
    if (!categoria) return
    categoriasSeleccionadas.value = [categoria.id]
    categoriasTags.value = [categoria.nombre]
    categoriaOtro.value = false
    categoriasPersonalizadas.value = []
    serviciosPorCategoria.value = { [categoria.id]: [] }
    void cargarHoras()
  }

  function seleccionarTipoDirigido(tipo: string | null) {
    const categoriaId = categoriaDirigidaId.value
    if (!categoriaId) return
    const tarifaValida = tarifasDirigidas.value.some((tarifa) => tarifa.tipo_servicio === tipo)
    serviciosPorCategoria.value = {
      ...serviciosPorCategoria.value,
      [categoriaId]: tipo && tarifaValida ? [tipo] : [],
    }
  }

  function quitarTecnicoDirigido() {
    cancelarVerificacionCobertura()
    form.value.tecnico_id = ''
    categoriasSeleccionadas.value = []
    categoriasTags.value = []
    categoriasPersonalizadas.value = []
    categoriaOtro.value = false
    serviciosPorCategoria.value = {}
  }

  watch(esSolicitudDirigida, (dirigida) => {
    if (!dirigida) void cargarTecnicos()
  })

  function aFechaISO(fecha: Date) {
    const anio = fecha.getFullYear()
    const mes = String(fecha.getMonth() + 1).padStart(2, '0')
    const dia = String(fecha.getDate()).padStart(2, '0')
    return `${anio}-${mes}-${dia}`
  }

  async function crear(): Promise<Solicitud | null> {
    if (
      esSolicitudDirigida.value &&
      (estadoVerificacionCobertura.value === 'verificando' ||
        (estadoVerificacionCobertura.value === 'respondida' &&
          verificacionCobertura.value?.cubre === false))
    ) {
      return null
    }

    const descripcion = form.value.descripcion.trim()
    const cantidadCategorias = new Set([
      ...categoriasSeleccionadas.value,
      ...categoriasPersonalizadas.value.map((nombre) => nombre.trim().toLocaleLowerCase('es')),
    ]).size
    if (cantidadCategorias > 1) {
      avisarUnaCategoria()
      return null
    }

    const tiposServicio = Object.values(serviciosPorCategoria.value)
      .flat()
      .map((tipo) => tipo.trim())
      .filter(Boolean)
    const tiposServicioUnicos = [...new Set(tiposServicio)]
    const tiposPorCategoria: Record<string, string[]> = {}
    for (const [categoriaId, tipos] of Object.entries(serviciosPorCategoria.value)) {
      tiposPorCategoria[categoriaId] = [...new Set(
        tipos
        .map((tipo) => tipo.trim())
        .filter(Boolean),
      )]
    }
    for (const nombreCategoria of categoriasPersonalizadas.value) {
      tiposPorCategoria[nombreCategoria] = [...new Set(
        (serviciosPorCategoria.value[nombreCategoria] ?? [])
          .map((tipo) => tipo.trim())
          .filter(Boolean),
      )]
    }
    if (
      descripcion.length < 10 ||
      !horaBusqueda.value ||
      (categoriasSeleccionadas.value.length === 0 && categoriasPersonalizadas.value.length === 0) ||
      tiposServicioUnicos.length === 0
    ) {
      toast.add({
        severity: 'warn',
        summary: 'Faltan datos',
        detail: 'Selecciona una categoría, al menos un tipo de servicio, una hora y describe la necesidad (mínimo 10 caracteres).',
        life: 3000,
      })
      return null
    }
    if (
      esSolicitudDirigida.value &&
      (categoriasSeleccionadas.value.length !== 1 || tiposServicioUnicos.length !== 1)
    ) {
      toast.add({
        group: 'nueva-solicitud',
        severity: 'warn',
        summary: 'Selecciona un solo servicio',
        detail: 'Una solicitud dirigida debe tener una categoría y un tipo de servicio.',
        life: 3500,
      })
      return null
    }
    if (!horaEsFutura(horaBusqueda.value)) {
      toast.add({
        severity: 'warn',
        summary: 'Hora no válida',
        detail: 'La hora de llegada debe ser posterior a la hora actual.',
        life: 3000,
      })
      return null
    }
    if (direcciones.value.length === 0) {
      toast.add({
        severity: 'warn',
        summary: 'Falta tu dirección',
        detail: 'Guarda una dirección en la configuración de tu cuenta antes de crear la solicitud.',
        life: 4000,
      })
      return null
    }
    if (!direccionSeleccionadaId.value) {
      toast.add({
        severity: 'warn',
        summary: 'Elegir dirección',
        detail: 'Selecciona una de tus direcciones para el servicio.',
        life: 3000,
      })
      return null
    }
    enviando.value = true
    try {
      const payload: {
        tecnico_id?: string
        descripcion: string
        direccion?: string
        direccion_latitud?: number
        direccion_longitud?: number
        fecha_propuesta: string
        hora_propuesta: string
        duracion_oferta_minutos: 30 | 180 | 360 | 540
        oferta_hasta_fin_dia: boolean
        categoria_ids: string[]
        categorias_personalizadas?: string[]
        tipos_servicio: string[]
        tipos_servicio_por_categoria: Record<string, string[]>
      } = {
        descripcion,
        direccion: form.value.direccion.trim() || undefined,
        direccion_latitud: direccionLatitud.value,
        direccion_longitud: direccionLongitud.value,
        fecha_propuesta: aFechaISO(fechaServicio.value),
        hora_propuesta: horaBusqueda.value,
        duracion_oferta_minutos: duracionOferta.value,
        oferta_hasta_fin_dia: ofertaHastaFinDia.value,
        categoria_ids: categoriasSeleccionadas.value,
        categorias_personalizadas: categoriasPersonalizadas.value,
        tipos_servicio: tiposServicioUnicos,
        tipos_servicio_por_categoria: tiposPorCategoria,
      }
      if (form.value.tecnico_id) payload.tecnico_id = form.value.tecnico_id
      const creada = await solicitudesApi.crear(payload, idempotencyKey.value)
      toast.add({ severity: 'success', summary: 'Solicitud enviada', life: 3000 })
      return creada
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Error',
        detail: error instanceof Error ? error.message : 'No se pudo enviar la solicitud',
        life: 4000,
      })
      return null
    } finally {
      enviando.value = false
    }
  }

  return {
    categorias,
    categoriasSeleccionadas,
    categoriasTags,
    categoriasPersonalizadas,
    categoriaOtro,
    categoriaPersonalizadaTexto,
    fechaServicio,
    tecnicos,
    cargandoTecnicos,
    horas,
    horasValidas,
    horaBusqueda,
    duracionOferta,
    ofertaHastaFinDia,
    serviciosPorCategoria,
    enviando,
    form,
    direcciones,
    direccionSeleccionadaId,
    verificacionCobertura,
    estadoVerificacionCobertura,
    tecnicoPreseleccionado,
    esSolicitudDirigida,
    categoriasDirigidas,
    categoriaDirigidaId,
    tarifasDirigidas,
    tiposDirigidos,
    tipoDirigidoSeleccionado,

    cargarCategorias,
    iniciar,
    crear,
    actualizarHorasValidas,
    horaEsFutura,
    actualizarServicios,
    actualizarCategoriasTags,
    agregarCategoriaPersonalizada,
    eliminarCategoriaPersonalizada,
    seleccionarCategoriaDirigida,
    seleccionarTipoDirigido,
    quitarTecnicoDirigido,
    cancelarVerificacionCobertura,
  }
}
