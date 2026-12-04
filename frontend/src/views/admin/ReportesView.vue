<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import DatePicker from 'primevue/datepicker'
import Select from 'primevue/select'
import Skeleton from 'primevue/skeleton'
import { useToast } from 'primevue/usetoast'
import AppLayout from '../../components/layout/AppLayout.vue'
import AppPageHeader from '../../components/layout/AppPageHeader.vue'
import { leerUsuario } from '../../composables/auth/useAuthz'
import { categoriasApi } from '../../services/categorias'
import {
  reportesApi,
  type DemandaCategoria,
  type EstadoSolicitud,
  type EstadisticaTiempo,
  type ResumenReportes,
  type SolicitudReporte,
  type TiemposServicio,
} from '../../services/reportes'
import type { CategoriaServicio } from '../../types/categorias'
import {
  crearReportePdf,
  formatearFechaHoraPdf,
  formatearNumeroPdf,
  formatearPorcentajePdf,
  type CrearReportePdfOptions,
  type FiltrosReportePdf,
  type TablaReportePdf,
} from '../../utils/reporte-pdf'

const estados: { label: string; value: EstadoSolicitud }[] = [
  { label: 'Pendiente', value: 'pendiente' },
  { label: 'Expirada', value: 'expirada' },
  { label: 'Aceptada', value: 'aceptada' },
  { label: 'Rechazada', value: 'rechazada' },
  { label: 'Cancelada', value: 'cancelada' },
  { label: 'Completada', value: 'completada' },
]

const fechaDesde = ref<Date | null>(null)
const fechaHasta = ref<Date | null>(null)
const categoria = ref<string | null>(null)
const estado = ref<EstadoSolicitud | null>(null)
const categorias = ref<CategoriaServicio[]>([])
const resumen = ref<ResumenReportes | null>(null)
const solicitudes = ref<SolicitudReporte[]>([])
const totalSolicitudes = ref(0)
const demanda = ref<DemandaCategoria[]>([])
const tiempos = ref<TiemposServicio | null>(null)
const cargando = ref(false)
const error = ref('')
const errorFechas = ref('')
const toast = useToast()

const etiquetasEstado: Record<EstadoSolicitud, string> = {
  pendiente: 'Pendiente',
  expirada: 'Expirada',
  aceptada: 'Aceptada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
  completada: 'Completada',
}

onMounted(() => {
  void cargar()
})

function fechaIso(fecha: Date | null) {
  if (!fecha) return undefined
  const anio = fecha.getFullYear()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}

function filtrosFecha() {
  return {
    desde: fechaIso(fechaDesde.value),
    hasta: fechaIso(fechaHasta.value),
  }
}

async function cargar() {
  error.value = ''
  errorFechas.value = ''
  if (fechaDesde.value && fechaHasta.value && fechaDesde.value > fechaHasta.value) {
    errorFechas.value = 'La fecha desde no puede ser posterior a la fecha hasta.'
    return
  }

  cargando.value = true
  const periodo = filtrosFecha()
  try {
    const [listaCategorias, resultadoResumen, resultadoSolicitudes, resultadoDemanda, resultadoTiempos] =
      await Promise.all([
        categoriasApi.listar(),
        reportesApi.resumen(periodo),
        reportesApi.solicitudes({
          ...periodo,
          categoria: categoria.value ?? undefined,
          estado: estado.value ?? undefined,
        }),
        reportesApi.demandaPorCategoria(periodo),
        reportesApi.tiemposServicio(periodo),
      ])
    categorias.value = listaCategorias
    resumen.value = resultadoResumen
    solicitudes.value = resultadoSolicitudes.data
    totalSolicitudes.value = resultadoSolicitudes.total
    demanda.value = resultadoDemanda
    tiempos.value = resultadoTiempos
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'No se pudieron cargar los reportes.'
  } finally {
    cargando.value = false
  }
}

function limpiarFiltros() {
  fechaDesde.value = null
  fechaHasta.value = null
  categoria.value = null
  estado.value = null
  void cargar()
}

function fechaLocal(valor: string | Date) {
  return new Date(valor).toLocaleString('es-EC', {
    timeZone: 'America/Guayaquil',
    dateStyle: 'medium',
    ...(typeof valor === 'string' ? { timeStyle: 'short' as const } : {}),
  })
}

function filtrosPdf(incluirSolicitud = false): FiltrosReportePdf {
  const filtros = filtrosFecha()
  return {
    ...filtros,
    ...(incluirSolicitud && categoria.value
      ? { categoria: categorias.value.find((item) => item.id === categoria.value)?.nombre }
      : {}),
    ...(incluirSolicitud && estado.value ? { estado: etiquetasEstado[estado.value] } : {}),
  }
}

function autorPdf() {
  const usuario = leerUsuario()
  const nombres = usuario?.nombres.trim()
  const apellidos = usuario?.apellidos.trim()
  return nombres && apellidos ? `${nombres} ${apellidos}` : usuario?.email || 'Administrador'
}

async function exportarPdf(opciones: CrearReportePdfOptions) {
  try {
    await crearReportePdf({ ...opciones, autor: autorPdf() })
  } catch (err) {
    toast.add({
      severity: 'error',
      summary: 'No se pudo generar el PDF',
      detail: err instanceof Error ? err.message : 'Ocurrió un error inesperado al exportar.',
      life: 5000,
    })
  }
}

function tablaPdf(
  encabezados: string[],
  filas: (string | number)[][],
  opciones: Omit<TablaReportePdf, 'encabezados' | 'filas'> = {},
): TablaReportePdf {
  return { encabezados, filas, ...opciones }
}

function exportarResumen() {
  if (!resumen.value) return
  const totalesEstado = new Map(
    resumen.value.solicitudesPorEstado.map(({ estado: estadoSolicitud, total }) => [
      estadoSolicitud,
      total,
    ]),
  )
  const etiquetaPlural: Record<EstadoSolicitud, string> = {
    pendiente: 'Pendientes',
    expirada: 'Expiradas',
    aceptada: 'Aceptadas',
    rechazada: 'Rechazadas',
    cancelada: 'Canceladas',
    completada: 'Completadas',
  }
  const filasUsuarios = [
    ['Clientes', resumen.value.usuariosPorRol.cliente],
    ['Técnicos', resumen.value.usuariosPorRol.tecnico],
    ['Administradores', resumen.value.usuariosPorRol.admin],
  ].map(([etiqueta, total]) => [String(etiqueta), formatearNumeroPdf(Number(total))])
  const filasEstados = (Object.keys(etiquetaPlural) as EstadoSolicitud[]).map((estadoSolicitud) => [
    etiquetaPlural[estadoSolicitud],
    formatearNumeroPdf(totalesEstado.get(estadoSolicitud) ?? 0),
  ])
  const filasIndicadores = [
    ['Calificación promedio', mostrarCalificacionPdf(resumen.value.calificacionPromedio)],
    ['Porcentaje de solicitudes completadas', formatearPorcentajePdf(resumen.value.porcentajeCompletadas)],
  ]
  void exportarPdf({
    titulo: 'Resumen general',
    filtros: filtrosPdf(),
    orientacion: 'portrait',
    tablas: [
      tablaPdf(['Usuario', 'Total'], filasUsuarios, { titulo: 'Usuarios' }),
      tablaPdf(['Estado', 'Solicitudes'], filasEstados, {
        titulo: 'Solicitudes por estado',
        total: ['Total', formatearNumeroPdf(resumen.value.totalSolicitudes)],
      }),
      tablaPdf(['Indicador', 'Valor'], filasIndicadores, { titulo: 'Indicadores' }),
    ],
  })
}

function exportarSolicitudes() {
  const filas = solicitudes.value.map((solicitud) => [
    formatearFechaHoraPdf(solicitud.fecha),
    solicitud.categoria || 'Sin categoría',
    etiquetasEstado[solicitud.estado],
    solicitud.cliente,
    solicitud.tecnico || 'Sin asignar',
    mostrarCalificacionPdf(solicitud.calificacion),
  ])
  void exportarPdf({
    titulo: 'Solicitudes por período',
    filtros: filtrosPdf(true),
    orientacion: 'landscape',
    tablas: [
      tablaPdf(
        ['Fecha', 'Categoría', 'Estado', 'Cliente', 'Técnico asignado', 'Calificación'],
        filas,
        { total: `Total: ${formatearNumeroPdf(totalSolicitudes.value)} solicitudes` },
      ),
    ],
  })
}

function exportarDemanda() {
  const filas = demanda.value.map((item) => [
    item.categoria,
    formatearNumeroPdf(item.total),
    formatearPorcentajePdf(item.porcentaje),
  ])
  const total = demanda.value.reduce((suma, item) => suma + item.total, 0)
  void exportarPdf({
    titulo: 'Demanda por categoría',
    filtros: filtrosPdf(),
    orientacion: 'portrait',
    notas: [
      'Los porcentajes representan la proporción de asignaciones de categoría; una solicitud puede pertenecer a más de una categoría.',
    ],
    tablas: [
      tablaPdf(['Categoría', 'Solicitudes', 'Porcentaje'], filas, {
        total: ['Total', formatearNumeroPdf(total), formatearPorcentajePdf(total ? 100 : 0)],
      }),
    ],
  })
}

function valorMinutos(valor: number | null) {
  return valor === null ? 'Sin datos' : `${valor.toFixed(2)} min`
}

function filasTiempo(tiempo: EstadisticaTiempo) {
  return [
    ['Promedio', valorMinutos(tiempo.promedioMinutos)],
    ['Mediana', valorMinutos(tiempo.medianaMinutos)],
    ['Mínimo', valorMinutos(tiempo.minimoMinutos)],
    ['Máximo', valorMinutos(tiempo.maximoMinutos)],
    ['Solicitudes excluidas por fechas faltantes', String(tiempo.excluidas)],
  ]
}

function exportarTiempos() {
  if (!tiempos.value) return
  const filas = [
    ...filasTiempoPdf(tiempos.value.publicacionAceptacion).map(([metrica, valor]) => [
      'Publicación a aceptación',
      metrica,
      valor,
    ]),
    ...filasTiempoPdf(tiempos.value.aceptacionLlegada).map(([metrica, valor]) => [
      'Aceptación a registro de llegada',
      metrica,
      valor,
    ]),
  ]
  void exportarPdf({
    titulo: 'Tiempos del servicio',
    filtros: filtrosPdf(),
    orientacion: 'portrait',
    notas: [
      `${tiempos.value.nota} La mediana es más representativa que el promedio cuando hay casos atípicos.`,
    ],
    tablas: [
      tablaPdf(['Intervalo', 'Métrica', 'Valor'], filas, { filasNegrita: [1, 6] }),
    ],
  })
}

function filasTiempoPdf(tiempo: EstadisticaTiempo) {
  return [
    ['Promedio', valorDuracionPdf(tiempo.promedioMinutos)],
    ['Mediana', valorDuracionPdf(tiempo.medianaMinutos)],
    ['Mínimo', valorDuracionPdf(tiempo.minimoMinutos)],
    ['Máximo', valorDuracionPdf(tiempo.maximoMinutos)],
    ['Solicitudes excluidas por fechas faltantes', formatearNumeroPdf(tiempo.excluidas)],
  ]
}

function valorDuracionPdf(valor: number | null) {
  if (valor === null) return 'Sin datos'
  if (valor < 60) return `${formatearNumeroPdf(valor, 1)} min`

  const minutos = Math.round(valor)
  if (valor < 24 * 60) {
    const minutosEnRango = Math.min(minutos, 24 * 60 - 1)
    const horas = Math.floor(minutosEnRango / 60)
    const restoMinutos = minutosEnRango % 60
    return `${horas} h ${restoMinutos} min`
  }

  const dias = Math.floor(minutos / (24 * 60))
  const horas = Math.floor((minutos % (24 * 60)) / 60)
  return `${dias} d ${horas} h`
}

function mostrarCalificacionPdf(valor: number | null) {
  return valor === null ? 'Sin calificaciones' : formatearNumeroPdf(valor, 2)
}

function mostrarCalificacion(valor: number | null) {
  return valor === null ? 'Sin calificaciones' : valor.toFixed(2)
}

function etiquetaEstado(valor: EstadoSolicitud) {
  return etiquetasEstado[valor]
}
</script>

<template>
  <AppLayout>
    <section class="app-page">
      <AppPageHeader
        titulo="Reportes"
        subtitulo="Consulta y exporta indicadores de solicitudes y servicios."
        icono="pi pi-chart-bar"
      >
        <template #acciones>
          <Button
            label="Actualizar reportes"
            icon="pi pi-refresh"
            severity="secondary"
            variant="outlined"
            :loading="cargando"
            @click="cargar"
          />
        </template>
      </AppPageHeader>

      <form class="surface-panel mb-5 grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-4" @submit.prevent="cargar">
        <div class="flex flex-col gap-1.5">
          <label for="reporte-desde" class="text-sm font-medium text-ink">Desde</label>
          <DatePicker
            id="reporte-desde"
            v-model="fechaDesde"
            date-format="dd/mm/yy"
            show-icon
            class="w-full"
            aria-label="Fecha desde"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="reporte-hasta" class="text-sm font-medium text-ink">Hasta</label>
          <DatePicker
            id="reporte-hasta"
            v-model="fechaHasta"
            date-format="dd/mm/yy"
            show-icon
            class="w-full"
            aria-label="Fecha hasta"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="reporte-categoria" class="text-sm font-medium text-ink">
            Categoría <span class="text-muted">(solicitudes)</span>
          </label>
          <Select
            id="reporte-categoria"
            v-model="categoria"
            :options="categorias"
            option-label="nombre"
            option-value="id"
            show-clear
            placeholder="Todas las categorías"
            class="w-full"
            aria-label="Filtrar solicitudes por categoría"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="reporte-estado" class="text-sm font-medium text-ink">
            Estado <span class="text-muted">(solicitudes)</span>
          </label>
          <Select
            id="reporte-estado"
            v-model="estado"
            :options="estados"
            option-label="label"
            option-value="value"
            show-clear
            placeholder="Todos los estados"
            class="w-full"
            aria-label="Filtrar solicitudes por estado"
          />
        </div>
        <p v-if="errorFechas" class="text-sm font-medium text-red-700 sm:col-span-2 xl:col-span-4">
          {{ errorFechas }}
        </p>
        <div class="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-4">
          <Button label="Aplicar filtros" icon="pi pi-filter" type="submit" :loading="cargando" />
          <Button
            label="Limpiar filtros"
            icon="pi pi-times"
            type="button"
            severity="secondary"
            variant="outlined"
            :disabled="cargando"
            @click="limpiarFiltros"
          />
        </div>
      </form>

      <div
        v-if="error"
        role="alert"
        class="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200"
      >
        <i class="pi pi-exclamation-triangle mr-1" />{{ error }}
      </div>

      <div v-if="cargando" class="flex flex-col gap-4">
        <Skeleton v-for="bloque in 4" :key="bloque" height="14rem" />
      </div>

      <div v-else-if="resumen && tiempos" class="flex flex-col gap-5">
        <section class="surface-panel p-4 sm:p-5" aria-labelledby="resumen-titulo">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="resumen-titulo" class="text-lg font-semibold text-ink">Resumen general</h2>
            <Button label="Exportar PDF" icon="pi pi-file-pdf" severity="secondary" @click="exportarResumen" />
          </div>
          <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <article
              v-for="tarjeta in [
                { label: 'Clientes', value: resumen.usuariosPorRol.cliente },
                { label: 'Técnicos', value: resumen.usuariosPorRol.tecnico },
                { label: 'Administradores', value: resumen.usuariosPorRol.admin },
                { label: 'Solicitudes completadas', value: resumen.totalCompletadas },
                { label: 'Total de solicitudes', value: resumen.totalSolicitudes },
                { label: 'Calificación promedio', value: mostrarCalificacion(resumen.calificacionPromedio) },
                { label: 'Completadas sobre el total', value: `${resumen.porcentajeCompletadas.toFixed(1)}%` },
              ]"
              :key="tarjeta.label"
              class="rounded-lg bg-[var(--p-surface-100)] p-3 dark:bg-[var(--p-surface-800)]"
            >
              <p class="text-xs font-medium text-muted">{{ tarjeta.label }}</p>
              <p class="mt-1 text-xl font-semibold text-ink">{{ tarjeta.value }}</p>
            </article>
          </div>
          <h3 class="mb-2 mt-5 font-semibold text-ink">Solicitudes por estado</h3>
          <div class="overflow-x-auto">
            <DataTable :value="resumen.solicitudesPorEstado" size="small" class="min-w-[24rem]">
              <Column header="Estado">
                <template #body="{ data }">{{ etiquetaEstado(data.estado) }}</template>
              </Column>
              <Column field="total" header="Solicitudes" />
              <template #empty><span class="text-muted">No hay solicitudes en el período.</span></template>
            </DataTable>
          </div>
        </section>

        <section class="surface-panel p-4 sm:p-5" aria-labelledby="solicitudes-titulo">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="solicitudes-titulo" class="text-lg font-semibold text-ink">Solicitudes por período</h2>
              <p class="mt-1 text-sm text-muted">Total: {{ totalSolicitudes }} solicitudes</p>
            </div>
            <Button label="Exportar PDF" icon="pi pi-file-pdf" severity="secondary" @click="exportarSolicitudes" />
          </div>
          <div class="overflow-x-auto">
            <DataTable :value="solicitudes" paginator :rows="10" :rows-per-page-options="[10, 25, 50]" class="min-w-[58rem]">
              <Column header="Fecha">
                <template #body="{ data }">{{ fechaLocal(data.fecha) }}</template>
              </Column>
              <Column header="Categoría">
                <template #body="{ data }">{{ data.categoria || 'Sin categoría' }}</template>
              </Column>
              <Column header="Estado">
                <template #body="{ data }">{{ etiquetaEstado(data.estado) }}</template>
              </Column>
              <Column field="cliente" header="Cliente" />
              <Column header="Técnico asignado">
                <template #body="{ data }">{{ data.tecnico || 'Sin asignar' }}</template>
              </Column>
              <Column header="Calificación">
                <template #body="{ data }">{{ mostrarCalificacion(data.calificacion) }}</template>
              </Column>
              <template #empty><span class="text-muted">No hay solicitudes para los filtros seleccionados.</span></template>
            </DataTable>
          </div>
        </section>

        <section class="surface-panel p-4 sm:p-5" aria-labelledby="demanda-titulo">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="demanda-titulo" class="text-lg font-semibold text-ink">Demanda por categoría</h2>
            <Button label="Exportar PDF" icon="pi pi-file-pdf" severity="secondary" @click="exportarDemanda" />
          </div>
          <div class="overflow-x-auto">
            <DataTable :value="demanda" class="min-w-[28rem]">
              <Column field="categoria" header="Categoría" />
              <Column field="total" header="Solicitudes" />
              <Column header="Porcentaje">
                <template #body="{ data }">{{ data.porcentaje.toFixed(1) }}%</template>
              </Column>
              <template #empty><span class="text-muted">No hay demanda en el período.</span></template>
            </DataTable>
          </div>
          <p class="mt-3 text-xs text-muted">
            Los porcentajes representan la proporción de asignaciones de categoría; una solicitud puede pertenecer a más de una categoría.
          </p>
        </section>

        <section class="surface-panel p-4 sm:p-5" aria-labelledby="tiempos-titulo">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="tiempos-titulo" class="text-lg font-semibold text-ink">Tiempos del servicio</h2>
            <Button label="Exportar PDF" icon="pi pi-file-pdf" severity="secondary" @click="exportarTiempos" />
          </div>
          <div class="grid gap-4 lg:grid-cols-2">
            <article
              v-for="intervalo in [
                { titulo: 'Publicación a aceptación', datos: tiempos.publicacionAceptacion },
                { titulo: 'Aceptación a registro de llegada', datos: tiempos.aceptacionLlegada },
              ]"
              :key="intervalo.titulo"
              class="min-w-0"
            >
              <h3 class="mb-2 font-semibold text-ink">{{ intervalo.titulo }}</h3>
              <div class="overflow-x-auto">
                <DataTable :value="filasTiempo(intervalo.datos)" size="small" class="min-w-[22rem]">
                  <Column field="0" header="Métrica">
                    <template #body="{ data }">{{ data[0] }}</template>
                  </Column>
                  <Column field="1" header="Valor">
                    <template #body="{ data }">{{ data[1] }}</template>
                  </Column>
                </DataTable>
              </div>
            </article>
          </div>
          <p class="mt-3 text-sm text-muted">{{ tiempos.nota }}</p>
        </section>
      </div>
    </section>
  </AppLayout>
</template>
