<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import InputTags from 'primevue/inputtags'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Select from 'primevue/select'
import Toast from 'primevue/toast'
import Textarea from 'primevue/textarea'
import { useNuevaSolicitud } from '../../composables/solicitudes/useNuevaSolicitud'
import type { Direccion } from '../../types/direcciones'
import type { Solicitud, TecnicoSolicitudPreseleccionado } from '../../types/solicitudes'
import { tiposServicioParaCategoria } from '../../utils/tiposServicio'

const props = defineProps<{
  visible: boolean
  tecnicoPreseleccionado?: TecnicoSolicitudPreseleccionado | null
}>()
const router = useRouter()
const emit = defineEmits<{
  'update:visible': [visible: boolean]
  creada: [solicitud: Solicitud]
  'quitar-tecnico': []
}>()
const tecnicoActual = ref(props.tecnicoPreseleccionado ?? null)

watch(
  () => props.tecnicoPreseleccionado,
  (tecnico) => {
    tecnicoActual.value = tecnico ?? null
  },
)

function etiquetaDireccion(direccion: Direccion) {
  return direccion.etiqueta || direccion.direccion_texto
}

function cerrar() {
  cancelarVerificacionCobertura()
  emit('update:visible', false)
}

const {
  categorias,
  categoriasSeleccionadas,
  categoriasTags,
  categoriasPersonalizadas,
  categoriaOtro,
  categoriaPersonalizadaTexto,
  tecnicoPreseleccionado,
  esSolicitudDirigida,
  categoriasDirigidas,
  categoriaDirigidaId,
  tarifasDirigidas,
  tiposDirigidos,
  tipoDirigidoSeleccionado,
  serviciosPorCategoria,
  fechaServicio,
  duracionOferta,
  ofertaHastaFinDia,
  horasValidas,
  horaBusqueda,
  enviando,
  form,
  direcciones,
  direccionSeleccionadaId,
  verificacionCobertura,
  estadoVerificacionCobertura,
  iniciar,
  crear: crearSolicitud,
  actualizarServicios,
  actualizarCategoriasTags,
  agregarCategoriaPersonalizada,
  eliminarCategoriaPersonalizada,
  seleccionarCategoriaDirigida,
  seleccionarTipoDirigido,
  quitarTecnicoDirigido,
  cancelarVerificacionCobertura,
} = useNuevaSolicitud(() => tecnicoActual.value)

const avisoCobertura = computed(() => {
  if (estadoVerificacionCobertura.value === 'fallo') {
    return 'No pudimos verificar la cobertura ahora; se validará al enviar.'
  }
  const resultado = verificacionCobertura.value
  if (!resultado || resultado.cubre) return ''
  if (
    resultado.motivo === 'fuera_de_rango' &&
    resultado.distancia_km !== null &&
    resultado.radio_km !== null
  ) {
    const formato = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 })
    return `Este técnico está a ${formato.format(resultado.distancia_km)} km de esa dirección y su radio de cobertura es de ${formato.format(resultado.radio_km)} km.`
  }
  return 'No se puede verificar que este técnico cubra esa dirección.'
})

const coberturaNoVerificada = computed(
  () =>
    estadoVerificacionCobertura.value === 'respondida' &&
    verificacionCobertura.value?.cubre === false,
)

// immediate: el diálogo puede montarse ya abierto cuando se carga de forma diferida.
watch(
  () => props.visible,
  (abierto) => {
    if (abierto) {
      tecnicoActual.value = props.tecnicoPreseleccionado ?? null
      iniciar()
    }
  },
  { immediate: true },
)

function quitarTecnico() {
  tecnicoActual.value = null
  quitarTecnicoDirigido()
  emit('quitar-tecnico')
}

function elegirOtraDireccion() {
  const selector = document.getElementById('direccion')
  selector?.focus()
  selector?.click()
}

function buscarOtroTecnico() {
  cerrar()
  void router.push('/directorio')
}

function moneda(valor: number) {
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(valor)
}

async function submit() {
  const creada = await crearSolicitud()
  if (creada) {
    cerrar()
    emit('creada', creada)
  }
}
</script>

<template>
  <Dialog
    :visible="visible"
    header="Nueva solicitud de servicio"
    modal
    class="w-full max-w-lg"
    @update:visible="cerrar"
  >
    <Toast group="nueva-solicitud" position="top-center" :breakpoints="{ '640px': { width: 'calc(100vw - 2rem)' } }" />
    <div class="mt-2 flex flex-col gap-4">
      <Message severity="info" :closable="false">
        Elige el servicio, cuándo lo necesitas, explica el trabajo y selecciona la dirección donde será atendido.
      </Message>
      <Message v-if="esSolicitudDirigida && tecnicoPreseleccionado" severity="info" :closable="false">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span>
            Solicitud dirigida a
            <strong>{{ tecnicoPreseleccionado.nombres }} {{ tecnicoPreseleccionado.apellidos }}</strong>
          </span>
          <Button
            label="Quitar técnico"
            icon="pi pi-times"
            size="small"
            severity="secondary"
            variant="text"
            @click="quitarTecnico"
          />
        </div>
      </Message>

      <div v-if="esSolicitudDirigida" class="flex flex-col gap-1.5">
        <label for="categorias-dirigidas" class="text-sm font-medium text-ink">Categoría del servicio *</label>
        <Select
          id="categorias-dirigidas"
          :model-value="categoriaDirigidaId"
          :options="categoriasDirigidas"
          option-label="nombre"
          option-value="id"
          placeholder="Elige una categoría"
          class="w-full"
          @update:model-value="seleccionarCategoriaDirigida"
        />
        <Message v-if="categoriasDirigidas.length === 0" severity="warn" :closable="false" size="small">
          Este técnico todavía no tiene tarifas publicadas para sus categorías. Quita el técnico para crear una solicitud abierta.
        </Message>
        <template v-else-if="categoriaDirigidaId">
          <label for="tipo-dirigido" class="mt-2 text-sm font-medium text-ink">Tipo de servicio *</label>
          <Select
            id="tipo-dirigido"
            :model-value="tipoDirigidoSeleccionado"
            :options="tiposDirigidos"
            option-label="label"
            option-value="value"
            placeholder="Elige una tarifa"
            class="w-full"
            @update:model-value="seleccionarTipoDirigido"
          />
          <ul class="mt-1 flex flex-col gap-1.5" aria-label="Tarifas de la categoría seleccionada">
            <li
              v-for="tarifa in tarifasDirigidas"
              :key="tarifa.id"
              class="flex flex-wrap justify-between gap-2 rounded-lg border border-pacific/10 px-3 py-2 text-sm"
            >
              <span class="text-ink">{{ tarifa.tipo_servicio }}</span>
              <span class="font-medium text-pacific">{{ moneda(tarifa.precio) }} por visita</span>
            </li>
          </ul>
        </template>
        <p class="text-xs text-muted">
          Para una solicitud dirigida puedes seleccionar una categoría y una sola tarifa del técnico.
        </p>
      </div>

      <div v-else class="flex flex-col gap-1.5">
        <label for="categorias" class="text-sm font-medium text-ink">Categoría del servicio *</label>
        <InputTags
          id="categorias"
          :model-value="categoriasTags"
          :maxlength="80"
          separator=","
          placeholder="Elige una categoría"
          class="w-full"
          @update:model-value="actualizarCategoriasTags"
        />
        <div class="flex flex-wrap gap-1.5">
          <Button
            v-for="categoria in categorias"
            :key="categoria.id"
            :label="categoria.nombre"
            size="small"
            severity="secondary"
            variant="outlined"
            :disabled="categoriasTags.includes(categoria.nombre)"
            @click="actualizarCategoriasTags([...categoriasTags, categoria.nombre])"
          />
          <Button
            label="Otro"
            size="small"
            severity="secondary"
            variant="outlined"
            :disabled="categoriaOtro"
            @click="actualizarCategoriasTags([...categoriasTags, 'Otro'])"
          />
        </div>
        <div v-if="categoriaOtro" class="flex gap-2">
          <InputText
            id="categoria-personalizada"
            v-model="categoriaPersonalizadaTexto"
            maxlength="80"
            placeholder="Escribe la categoría personalizada"
            class="min-w-0 flex-1"
            @keydown.enter.prevent="agregarCategoriaPersonalizada"
          />
          <label for="categoria-personalizada" class="sr-only">Categoría personalizada</label>
          <Button
            label="Agregar"
            severity="secondary"
            :disabled="!categoriaPersonalizadaTexto.trim()"
            @click="agregarCategoriaPersonalizada"
          />
        </div>
        <div v-if="categoriasPersonalizadas.length" class="flex flex-wrap gap-1.5">
          <Button
            v-for="categoria in categoriasPersonalizadas"
            :key="categoria"
            :label="categoria"
            icon="pi pi-times"
            icon-pos="right"
            size="small"
            severity="warn"
            variant="outlined"
            @click="eliminarCategoriaPersonalizada(categoria)"
          />
        </div>
        <p class="text-xs text-muted">
          Una categoría por solicitud. Para otra categoría, crea una solicitud aparte.
          Solo podrás escribir una categoría personalizada al seleccionar “Otro”.
        </p>
        <p v-if="categorias.length === 0" class="text-xs text-muted">Cargando categorías…</p>
      </div>

      <div
        v-if="!esSolicitudDirigida"
        v-for="categoria in categorias.filter((actual) => categoriasSeleccionadas.includes(actual.id))"
        :key="`servicios-${categoria.id}`"
        class="flex flex-col gap-1.5"
      >
        <label :for="`tipos-${categoria.id}`" class="text-sm font-medium text-ink">
          Tipo de servicio en {{ categoria.nombre }} *
        </label>
        <InputTags
          :id="`tipos-${categoria.id}`"
          :model-value="serviciosPorCategoria[categoria.id] ?? []"
          :maxlength="150"
          separator=","
          placeholder="Escribe un servicio y presiona Enter"
          class="w-full"
          @update:model-value="actualizarServicios(categoria.id, $event)"
        />
        <div class="flex flex-wrap gap-1.5">
          <Button
            v-for="tipo in tiposServicioParaCategoria(categoria.nombre)"
            :key="tipo"
            :label="tipo"
            size="small"
            severity="secondary"
            variant="outlined"
            :disabled="(serviciosPorCategoria[categoria.id] ?? []).includes(tipo)"
            @click="
              actualizarServicios(categoria.id, [
                ...(serviciosPorCategoria[categoria.id] ?? []),
                tipo,
              ])
            "
          />
        </div>
        <p class="text-xs text-muted">
          Puedes elegir una sugerencia o escribir otro tipo. Cada tag admite hasta 150 caracteres.
        </p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="dia" class="text-sm font-medium text-ink">Día del servicio *</label>
        <DatePicker
          id="dia"
          v-model="fechaServicio"
          :min-date="new Date()"
          date-format="dd/mm/yy"
          class="w-full"
          show-icon
        />
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="duracion-oferta" class="text-sm font-medium text-ink">¿Cuánto tiempo publicar la oferta?</label>
        <Select
          id="duracion-oferta"
          v-model="duracionOferta"
          :options="[
            { label: '30 minutos', value: 30 },
            { label: '3 horas', value: 180 },
            { label: '6 horas', value: 360 },
            { label: '9 horas', value: 540 },
          ]"
          option-label="label"
          option-value="value"
          :disabled="ofertaHastaFinDia"
          class="w-full"
        />
        <div class="flex items-center gap-2">
          <Checkbox v-model="ofertaHastaFinDia" input-id="oferta-fin-dia" binary />
          <label for="oferta-fin-dia" class="text-sm text-ink">Mantener hasta el fin del día</label>
        </div>
        <p class="text-xs text-muted">Durante este tiempo los técnicos podrán enviarte sus propuestas.</p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="hora" class="text-sm font-medium text-ink">Hora en que deseas el servicio *</label>
        <Select
          id="hora"
          v-model="horaBusqueda"
          :options="horasValidas"
          placeholder="Selecciona una hora"
          class="w-full"
        />
        <p v-if="horasValidas.length === 0" class="text-xs text-amber-600">
          No quedan horarios disponibles hoy. Selecciona otro día.
        </p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="descripcion" class="text-sm font-medium text-ink">Describe lo que necesitas *</label>
        <Textarea
          id="descripcion"
          v-model="form.descripcion"
          rows="4"
          auto-resize
          placeholder="Ej.: Necesito reparar la lavadora, el motor no gira y hace ruido."
          class="w-full"
        />
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="direccion" class="text-sm font-medium text-ink">Dirección del servicio *</label>
        <Select
          id="direccion"
          v-model="direccionSeleccionadaId"
          :options="direcciones"
          :option-label="etiquetaDireccion"
          option-value="id"
          :placeholder="direcciones.length ? 'Elige una dirección' : 'No tienes direcciones guardadas'"
          class="w-full"
        >
          <template #option="{ option }">
            <div class="flex flex-col">
              <span>{{ option.etiqueta || 'Dirección' }}<i v-if="option.es_principal" class="pi pi-star-fill ml-1.5 text-xs text-amber-500" /></span>
              <span class="text-xs text-muted">{{ option.direccion_texto }}</span>
            </div>
          </template>
        </Select>
        <Message
          v-if="coberturaNoVerificada"
          severity="warn"
          :closable="false"
          size="small"
        >
          <div class="flex flex-col gap-2">
            <span>{{ avisoCobertura }}</span>
            <div class="flex flex-wrap gap-2">
              <Button
                label="Elegir otra dirección"
                size="small"
                severity="warn"
                variant="text"
                @click="elegirOtraDireccion"
              />
              <Button
                label="Buscar otro técnico"
                size="small"
                severity="warn"
                variant="text"
                @click="buscarOtroTecnico"
              />
            </div>
          </div>
        </Message>
        <Message
          v-else-if="estadoVerificacionCobertura === 'fallo'"
          severity="info"
          :closable="false"
          size="small"
        >
          {{ avisoCobertura }}
        </Message>
        <p v-if="direcciones.length > 0 && !direccionSeleccionadaId" class="text-xs text-muted">
          Selecciona una dirección para que al técnico le aparezca.
        </p>
        <Message v-if="direcciones.length === 0" severity="warn" :closable="false" size="small">
          Necesitas guardar una dirección antes de crear la solicitud.
          <RouterLink :to="{ name: 'configuracion-inicial' }" class="font-semibold underline" @click="cerrar">
            Completar mi configuración
          </RouterLink>
        </Message>
      </div>
    </div>
    <template #footer>
      <div class="flex justify-end gap-2">
        <Button label="Cancelar" severity="secondary" @click="cerrar" />
        <Button
          :label="estadoVerificacionCobertura === 'verificando' ? 'Verificando cobertura…' : 'Enviar solicitud'"
          :icon="estadoVerificacionCobertura === 'verificando' ? 'pi pi-spin pi-spinner' : 'pi pi-send'"
          :loading="enviando"
          :disabled="enviando || estadoVerificacionCobertura === 'verificando' || coberturaNoVerificada"
          @click="submit"
        />
      </div>
    </template>
  </Dialog>
</template>