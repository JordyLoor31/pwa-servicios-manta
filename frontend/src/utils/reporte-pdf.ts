import { jsPDF } from 'jspdf'
import autoTable, { type CellInput } from 'jspdf-autotable'

const MARGEN = 15
const RESERVA_PIE = 22
const COLOR_PRIMARIO: [number, number, number] = [0, 109, 143]
const COLOR_PRIMARIO_CLARO: [number, number, number] = [232, 244, 248]
const COLOR_SECUNDARIO: [number, number, number] = [0, 166, 166]
const COLOR_BORDE: [number, number, number] = [223, 229, 232]
const COLOR_TEXTO: [number, number, number] = [23, 42, 53]
const COLOR_GRIS: [number, number, number] = [76, 91, 102]
const MARCADOR_PAGINAS = '{total_paginas}'
const ALTURA_LOGO_MM = 14

let logoCamelloCache: Promise<{ data: string; anchoMm: number }> | undefined

export interface FiltrosReportePdf {
  desde?: string
  hasta?: string
  categoria?: string
  estado?: string
}

export interface TablaReportePdf {
  titulo?: string
  encabezados: string[]
  filas: (string | number)[][]
  filasNegrita?: number[]
  total?: string | CellInput[]
}

export interface CrearReportePdfOptions {
  titulo: string
  autor?: string
  filtros: FiltrosReportePdf
  orientacion: 'portrait' | 'landscape'
  notas?: string[]
  tablas: TablaReportePdf[]
}

export function formatearNumeroPdf(valor: number, decimales = 0) {
  return new Intl.NumberFormat('es-EC', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(valor)
}

export function formatearPorcentajePdf(valor: number) {
  return `${formatearNumeroPdf(valor, 1)} %`
}

export function formatearDuracionPdf(valor: number | null) {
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

export function formatearFechaHoraPdf(valor: string | Date) {
  const partes = new Intl.DateTimeFormat('es-EC', {
    timeZone: 'America/Guayaquil',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(valor))
  const parte = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((item) => item.type === tipo)?.value ?? ''
  return `${parte('day')}/${parte('month')}/${parte('year')} ${parte('hour')}:${parte('minute')}`
}

export function crearReportePdf(opciones: CrearReportePdfOptions): Promise<void>
export function crearReportePdf(opciones: CrearReportePdfOptions, descargar: false): Promise<Blob>
export async function crearReportePdf(
  opciones: CrearReportePdfOptions,
  descargar = true,
): Promise<void | Blob> {
  const logo = await cargarLogoCamello()
  const pdf = new jsPDF({
    orientation: opciones.orientacion,
    unit: 'mm',
    format: 'a4',
    putOnlyUsedFonts: true,
  })
  const fechaGeneracion = new Date()
  const anchoPagina = pdf.internal.pageSize.getWidth()
  const altoPagina = pdf.internal.pageSize.getHeight()
  const anchoContenido = anchoPagina - MARGEN * 2
  const lineasFiltros = pdf.splitTextToSize(
    textoFiltros(opciones.filtros),
    anchoContenido,
  ) as string[]
  const alturaFiltros = lineasFiltros.length * 4
  const inicioContenido = 42 + alturaFiltros + 2
  const notas = (opciones.notas ?? []).filter(Boolean)
  const paginasConElementosFijos = new Set<number>()
  let cursorY = inicioContenido

  pdf.setProperties({ title: opciones.titulo, author: 'CamelloApp' })
  pdf.setFont('helvetica', 'normal')

  if (notas.length) {
    pdf.setFontSize(8)
    pdf.setTextColor(...COLOR_GRIS)
    for (const nota of notas) {
      const lineas = pdf.splitTextToSize(`Nota: ${nota}`, anchoContenido) as string[]
      pdf.text(lineas, MARGEN, cursorY)
      cursorY += lineas.length * 4 + 2
    }
    cursorY += 2
  }

  for (const tabla of opciones.tablas) {
    if (tabla.titulo) {
      if (cursorY > altoPagina - RESERVA_PIE - 18) {
        pdf.addPage()
        cursorY = inicioContenido
      }
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(11)
      pdf.setTextColor(...COLOR_PRIMARIO)
      pdf.text(tabla.titulo, MARGEN, cursorY + 4)
      cursorY += 8
    }

    let cursorFinalY = cursorY
    autoTable(pdf, {
      head: [tabla.encabezados],
      body: tabla.filas,
      foot: filaPie(tabla),
      didParseCell: (datos) => {
        if (datos.section === 'body' && tabla.filasNegrita?.includes(datos.row.index)) {
          datos.cell.styles.fontStyle = 'bold'
        }
      },
      showHead: 'everyPage',
      showFoot: 'lastPage',
      rowPageBreak: 'avoid',
      startY: cursorY,
      margin: {
        left: MARGEN,
        right: MARGEN,
        top: inicioContenido,
        bottom: RESERVA_PIE,
      },
      styles: {
        font: 'helvetica',
        fontSize: 8,
        textColor: COLOR_TEXTO,
        cellPadding: 2.4,
        overflow: 'linebreak',
        lineColor: COLOR_BORDE,
        lineWidth: 0.15,
        valign: 'middle',
      },
      headStyles: {
        fillColor: COLOR_PRIMARIO,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        lineColor: COLOR_PRIMARIO,
      },
      alternateRowStyles: { fillColor: COLOR_PRIMARIO_CLARO },
      footStyles: {
        fillColor: COLOR_PRIMARIO_CLARO,
        textColor: COLOR_TEXTO,
        fontStyle: 'bold',
        lineColor: COLOR_BORDE,
      },
      didDrawPage: ({ cursor }) => {
        if (cursor) cursorFinalY = cursor.y
        const numeroPagina = pdf.getCurrentPageInfo().pageNumber
        if (paginasConElementosFijos.has(numeroPagina)) return
        paginasConElementosFijos.add(numeroPagina)

        dibujarEncabezado(pdf, {
          titulo: opciones.titulo,
          logo,
          filtros: lineasFiltros,
          anchoPagina,
          anchoContenido,
        })
        dibujarPie(pdf, {
          autor: opciones.autor ?? 'Administrador',
          fecha: fechaGeneracion,
          numeroPagina,
          anchoPagina,
          altoPagina,
        })
      },
    })

    cursorY = cursorFinalY + 7
  }

  pdf.putTotalPages(MARCADOR_PAGINAS)
  const nombreArchivo = opciones.titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  if (descargar) {
    pdf.save(`${nombreArchivo}.pdf`)
    return
  }
  return pdf.output('blob')
}

function cargarLogoCamello() {
  if (!logoCamelloCache) {
    logoCamelloCache = new Promise((resolve, reject) => {
      const imagen = new Image()
      imagen.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = imagen.naturalWidth
        canvas.height = imagen.naturalHeight
        const contexto = canvas.getContext('2d')
        if (!contexto) {
          reject(new Error('No se pudo preparar el logo de CamelloApp para el PDF.'))
          return
        }
        contexto.drawImage(imagen, 0, 0)
        resolve({
          data: canvas.toDataURL('image/png'),
          anchoMm: (ALTURA_LOGO_MM * imagen.naturalWidth) / imagen.naturalHeight,
        })
      }
      imagen.onerror = () => reject(new Error('No se pudo cargar el logo de CamelloApp para el PDF.'))
      imagen.src = `${import.meta.env.BASE_URL}logo-camello.webp`
    })
  }
  return logoCamelloCache.catch((error: unknown) => {
    logoCamelloCache = undefined
    throw error
  })
}

function textoFiltros(filtros: FiltrosReportePdf) {
  const desde = filtros.desde ? formatearFechaCorta(filtros.desde) : 'Todas las fechas'
  const hasta = filtros.hasta ? formatearFechaCorta(filtros.hasta) : 'Todas las fechas'
  const periodo = filtros.desde || filtros.hasta ? `${desde} a ${hasta}` : 'Todas las fechas'
  const datos = [`Período: ${periodo}`]
  if (filtros.categoria) datos.push(`Categoría: ${filtros.categoria}`)
  if (filtros.estado) datos.push(`Estado: ${filtros.estado}`)
  return datos.join('  |  ')
}

function formatearFechaCorta(valor: string) {
  const [anio, mes, dia] = valor.split('-')
  return anio && mes && dia ? `${dia}/${mes}/${anio}` : valor
}

function filaPie(tabla: TablaReportePdf): CellInput[][] {
  if (!tabla.total) return []
  if (typeof tabla.total === 'string') {
    return [[{ content: tabla.total, colSpan: tabla.encabezados.length, styles: { halign: 'right' } }]]
  }
  return [tabla.total]
}

function dibujarEncabezado(
  pdf: jsPDF,
  opciones: {
    titulo: string
    logo: { data: string; anchoMm: number }
    filtros: string[]
    anchoPagina: number
    anchoContenido: number
  },
) {
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8)
  pdf.setTextColor(...COLOR_GRIS)
  pdf.text('Reporte administrativo', opciones.anchoPagina - MARGEN, 15, { align: 'right' })

  pdf.addImage(opciones.logo.data, 'PNG', MARGEN, 7, opciones.logo.anchoMm, ALTURA_LOGO_MM)

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(15)
  pdf.setTextColor(...COLOR_PRIMARIO)
  pdf.text(opciones.titulo, MARGEN, 29)

  pdf.setDrawColor(...COLOR_PRIMARIO)
  pdf.setLineWidth(0.35)
  pdf.line(MARGEN, 33, MARGEN + opciones.anchoContenido, 33)
  pdf.setDrawColor(...COLOR_SECUNDARIO)
  pdf.setLineWidth(0.8)
  pdf.line(MARGEN, 33, MARGEN + 12, 33)

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8)
  pdf.setTextColor(...COLOR_GRIS)
  pdf.text(opciones.filtros, MARGEN, 39)
}

function dibujarPie(
  pdf: jsPDF,
  opciones: {
    autor: string
    fecha: Date
    numeroPagina: number
    anchoPagina: number
    altoPagina: number
  },
) {
  const yLinea = opciones.altoPagina - 16
  const yTexto = opciones.altoPagina - 9
  const anchoDisponible = opciones.anchoPagina - MARGEN * 2
  const textoAutor = pdf.splitTextToSize(`Generado por ${opciones.autor}`, anchoDisponible * 0.38) as string[]
  const textoFecha = fechaHoraGuayaquil(opciones.fecha)

  pdf.setDrawColor(...COLOR_BORDE)
  pdf.setLineWidth(0.2)
  pdf.line(MARGEN, yLinea, opciones.anchoPagina - MARGEN, yLinea)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(7)
  pdf.setTextColor(...COLOR_GRIS)
  pdf.text(textoAutor, MARGEN, yTexto - (textoAutor.length > 1 ? 2.5 : 0))
  pdf.text(`Página ${opciones.numeroPagina} de ${MARCADOR_PAGINAS}`, opciones.anchoPagina / 2, yTexto, {
    align: 'center',
  })
  pdf.text(textoFecha, opciones.anchoPagina - MARGEN, yTexto, { align: 'right' })
}

function fechaHoraGuayaquil(fecha: Date) {
  const partes = new Intl.DateTimeFormat('es-EC', {
    timeZone: 'America/Guayaquil',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(fecha)
  const parte = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((item) => item.type === tipo)?.value ?? ''
  return `${parte('day')}/${parte('month')}/${parte('year')} ${parte('hour')}:${parte('minute')}`
}
