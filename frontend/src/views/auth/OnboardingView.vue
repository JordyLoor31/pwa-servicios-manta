<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Card from 'primevue/card'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressBar from 'primevue/progressbar'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'
import { useToast } from 'primevue/usetoast'
import AppLayout from '../../components/layout/AppLayout.vue'
import AppPageHeader from '../../components/layout/AppPageHeader.vue'
import AppProgressSpinner from '../../components/layout/AppProgressSpinner.vue'
import DireccionFormDialog from '../../components/direcciones/DireccionFormDialog.vue'
import DatosStep from '../../components/perfil-tecnico/DatosStep.vue'
import CategoriasTecnicoStep from '../../components/perfil-tecnico/CategoriasTecnicoStep.vue'
import { useAuthz } from '../../composables/auth/useAuthz'
import { useConfiguracionCuenta, type RequisitoId } from '../../composables/auth/useOnboarding'
import { useDirecciones } from '../../composables/direcciones/useDirecciones'
import { useDisponibilidad } from '../../composables/disponibilidad/useDisponibilidad'
import { usePerfilTecnicoForm } from '../../composables/perfil-tecnico/usePerfilTecnicoForm'

type Paso = Exclude<RequisitoId, 'cuenta'> | 'listo'

const router = useRouter()
const route = useRoute()
const toast = useToast()
const { usuario } = useAuthz()
const { estado, error: errorConfiguracion, obtenerConfiguracion } = useConfiguracionCuenta()
const esTecnico = computed(() => usuario.value?.rol === 'tecnico')

const paso = ref<Paso>('direccion')
const contenedorPaso = ref<HTMLElement | null>(null)

// En pantallas pequeñas la lista de pasos queda arriba: lleva al usuario al formulario del paso.
watch(paso, () => {
  void nextTick(() => {
    const elemento = contenedorPaso.value
    if (!elemento) return
    const { top } = elemento.getBoundingClientRect()
    if (top < 64 || top > window.innerHeight * 0.6) {
      elemento.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  })
})
const verificando = ref(true)
const guardandoPaso = ref(false)

const {
  direcciones,
  cargando: cargandoDirecciones,
  guardando: guardandoDireccion,
  direccionActiva,
  formVisible,
  form,
  cargar: cargarDirecciones,
  abrirCrear,
  abrirEditar,
  guardar: guardarDireccion,
} = useDirecciones()

const {
  cargandoDatos,
  cargandoPerfil,
  errorCargandoPerfil,
  cargandoCatalogo,
  guardandoCategorias,
  aniosExperiencia,
  radioCobertura,
  biografia,
  categorias,
  tarifasPorCategoria,
  categoriasSeleccionadas,
  guardarDatos,
  guardarCategorias,
} = usePerfilTecnicoForm()

const {
  cargando: cargandoDisponibilidad,
  guardando: guardandoDisponibilidad,
  slots,
  dias,
  totalSlots,
  cargar: cargarDisponibilidad,
  agregarSlot,
  quitarSlot,
  guardar: guardarDisponibilidad,
} = useDisponibilidad()

const requisitos = computed(() => estado.value?.requisitos ?? [])
const pendientes = computed(() => estado.value?.pendientes ?? [])
const requisitoActual = computed(() => requisitos.value.find((requisito) => requisito.id === paso.value))
const numeroPaso = computed(() => requisitos.value.findIndex((requisito) => requisito.id === paso.value) + 1)

const direccionPrincipal = computed(
  () => direcciones.value.find((direccion) => direccion.es_principal) ?? direcciones.value[0] ?? null,
)

const textoFaltante = computed(() => {
  const textos = pendientes.value.map((requisito) => requisito.faltante)
  if (textos.length <= 1) return textos[0] ?? ''
  return `${textos.slice(0, -1).join(', ')} y ${textos[textos.length - 1]}`
})

const subtitulo = computed(() =>
  esTecnico.value
    ? 'Te guiaremos paso a paso para que puedas recibir y postularte a trabajos.'
    : 'Te guiaremos paso a paso para que puedas realizar tu primera solicitud.',
)

function estadoPaso(id: RequisitoId) {
  const requisito = requisitos.value.find((item) => item.id === id)
  if (requisito?.completo) return { label: 'Completado', severity: 'success' as const }
  if (id === paso.value) return { label: 'En curso', severity: 'info' as const }
  return { label: 'Pendiente', severity: 'secondary' as const }
}

function primerPendiente(): Paso {
  const siguiente = estado.value?.pendientes[0]?.id
  return siguiente && siguiente !== 'cuenta' ? siguiente : 'listo'
}

function irAPaso(id: RequisitoId) {
  if (id === 'cuenta') return
  paso.value = id
}

async function refrescarYAvanzar() {
  const actual = usuario.value
  if (!actual) return
  await obtenerConfiguracion(actual, { forzar: true })
  paso.value = primerPendiente()
}

function avisarFaltante(summary: string, detail: string) {
  toast.add({ severity: 'warn', summary, detail, life: 4000 })
}

/* Paso: dirección */
async function guardarDireccionPaso() {
  const estabaVacia = direcciones.value.length === 0
  await guardarDireccion()
  if (estabaVacia && direcciones.value.length > 0) await refrescarYAvanzar()
}

async function continuarDireccion() {
  if (direcciones.value.length === 0) {
    avisarFaltante('Agrega tu dirección', 'Necesitamos una dirección para ubicar tus servicios.')
    return
  }
  await refrescarYAvanzar()
  if (paso.value === 'direccion') {
    avisarFaltante(
      'Dirección sin ubicación',
      'Tu dirección no tiene coordenadas válidas. Edítala y marca la ubicación en el mapa.',
    )
  }
}

/* Paso: perfil profesional */
async function continuarPerfil() {
  if (aniosExperiencia.value == null || radioCobertura.value == null || !biografia.value.trim()) {
    avisarFaltante('Completa tu perfil', 'Indica experiencia, radio de cobertura y una breve biografía.')
    return
  }
  if (!radioCobertura.value || radioCobertura.value <= 0) {
    avisarFaltante('Radio de cobertura', 'El radio de cobertura debe ser mayor que 0 km.')
    return
  }
  if (await guardarDatos()) await refrescarYAvanzar()
}

/* Paso: servicios y tarifas */
async function continuarServicios() {
  if (categoriasSeleccionadas.value.length === 0) {
    avisarFaltante('Selecciona una categoría', 'Elige al menos un servicio que ofrezcas.')
    return
  }
  if (await guardarCategorias()) await refrescarYAvanzar()
}

/* Paso: disponibilidad */
async function continuarDisponibilidad() {
  if (totalSlots.value === 0) {
    avisarFaltante(
      'Agrega un horario',
      'Registra al menos un horario para que los clientes sepan cuándo puedes atender.',
    )
    return
  }
  guardandoPaso.value = true
  try {
    if (await guardarDisponibilidad()) await refrescarYAvanzar()
  } finally {
    guardandoPaso.value = false
  }
}

function completar() {
  const desde = typeof route.query.desde === 'string' && route.query.desde.startsWith('/') ? route.query.desde : null
  void router.replace(desde ?? (esTecnico.value ? '/solicitudes/recibidas' : '/solicitudes'))
}

async function verificar() {
  const actual = usuario.value
  if (!actual) return
  verificando.value = true
  try {
    const resultado = await obtenerConfiguracion(actual, { forzar: true })
    if (!resultado) return
    paso.value = primerPendiente()
    await cargarDirecciones()
    if (esTecnico.value) await cargarDisponibilidad()
  } finally {
    verificando.value = false
  }
}

onMounted(verificar)
</script>

<template>
  <AppLayout>
    <section class="app-page">
      <div
        v-if="guardandoPaso"
        class="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--color-cloud)]/70 backdrop-blur-sm"
      >
        <AppProgressSpinner />
      </div>

      <AppPageHeader titulo="Completemos tu perfil" :subtitulo="subtitulo" icono="pi pi-user-edit" />

      <Message v-if="errorConfiguracion && !estado" severity="error" :closable="false" class="mb-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="font-semibold">No pudimos revisar tu configuración</p>
            <p class="mt-0.5 text-sm">{{ errorConfiguracion }}</p>
          </div>
          <Button label="Reintentar" icon="pi pi-refresh" size="small" :loading="verificando" @click="verificar" />
        </div>
      </Message>

      <div v-if="verificando && !estado" class="grid gap-5 lg:grid-cols-[20rem_1fr]">
        <Card><template #content><Skeleton height="1rem" class="mb-4" /><Skeleton v-for="n in 4" :key="n" height="2.5rem" class="mb-2" /></template></Card>
        <Card><template #content><Skeleton width="50%" height="1.5rem" class="mb-3" /><Skeleton height="10rem" /></template></Card>
      </div>

      <div v-else-if="estado" class="grid items-start gap-5 lg:grid-cols-[20rem_1fr]">
        <!-- Progreso y lista de pasos -->
        <Card class="lg:sticky lg:top-24">
          <template #content>
            <p class="text-xs font-semibold uppercase tracking-wider text-muted">Tu progreso</p>
            <div class="mt-2 flex items-baseline justify-between">
              <span class="text-2xl font-bold tracking-tight text-ink">{{ estado.porcentaje }} %</span>
              <span class="text-xs text-muted">{{ estado.completados }} de {{ estado.total }} pasos completados</span>
            </div>
            <ProgressBar :value="estado.porcentaje" :show-value="false" class="config-progress mt-2" />

            <ol class="mt-5 flex flex-col gap-2">
              <li v-for="(requisito, indice) in requisitos" :key="requisito.id">
                <button
                  type="button"
                  class="onboarding-step"
                  :class="{
                    'onboarding-step--completo': requisito.completo,
                    'onboarding-step--actual': requisito.id === paso,
                  }"
                  :disabled="requisito.id === 'cuenta'"
                  :aria-current="requisito.id === paso ? 'step' : undefined"
                  @click="irAPaso(requisito.id)"
                >
                  <span class="onboarding-step-numero">
                    <i v-if="requisito.completo" class="pi pi-check text-xs" />
                    <template v-else>{{ indice + 1 }}</template>
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm font-semibold text-ink">{{ requisito.titulo }}</span>
                    <Tag
                      :value="estadoPaso(requisito.id).label"
                      :severity="estadoPaso(requisito.id).severity"
                      class="mt-1"
                    />
                  </span>
                </button>
              </li>
            </ol>
          </template>
        </Card>

        <!-- Paso actual -->
        <div ref="contenedorPaso" class="scroll-mt-20">
        <Card>
          <template #content>
            <Message
              v-if="pendientes.length && paso !== 'listo'"
              severity="warn"
              :closable="false"
              icon="pi pi-exclamation-triangle"
              class="mb-5"
              role="alert"
            >
              Te falta completar {{ textoFaltante }}. Hasta entonces no podrás
              {{ esTecnico ? 'postularte a trabajos' : 'crear solicitudes de servicio' }}.
            </Message>

            <div v-if="requisitoActual" class="mb-5 flex items-start gap-3">
              <span class="page-header-icon !flex">
                <i :class="requisitoActual.icono" />
              </span>
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider text-muted">
                  Paso {{ numeroPaso }} de {{ estado.total }}
                </p>
                <h2 class="text-lg font-semibold text-ink">{{ requisitoActual.titulo }}</h2>
                <p class="text-sm text-muted">{{ requisitoActual.descripcion }}</p>
              </div>
            </div>

            <!-- Dirección -->
            <div v-if="paso === 'direccion'" class="flex flex-col gap-4">
              <div v-if="cargandoDirecciones && !direcciones.length">
                <Skeleton height="4.5rem" />
              </div>
              <div
                v-else-if="direccionPrincipal"
                class="flex items-start gap-3 rounded-lg border border-[var(--p-content-border-color)] p-4"
              >
                <i class="pi pi-map-marker mt-0.5 text-pacific-600 dark:text-pacific-300" />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <p class="font-semibold text-ink">{{ direccionPrincipal.etiqueta || 'Mi dirección' }}</p>
                    <Tag v-if="direccionPrincipal.es_principal" value="Principal" icon="pi pi-star-fill" severity="success" />
                  </div>
                  <p class="mt-0.5 text-sm text-muted">{{ direccionPrincipal.direccion_texto }}</p>
                </div>
                <Button
                  icon="pi pi-pencil"
                  text
                  rounded
                  severity="secondary"
                  aria-label="Editar dirección"
                  @click="abrirEditar(direccionPrincipal)"
                />
              </div>
              <Message v-else severity="info" :closable="false">
                Aún no tienes direcciones. La primera que guardes quedará como tu
                <strong>dirección principal</strong>.
              </Message>

              <div class="flex flex-col-reverse gap-2 border-t border-[var(--p-content-border-color)] pt-4 sm:flex-row sm:justify-between">
                <Button
                  :label="direcciones.length ? 'Agregar otra dirección' : 'Agregar mi dirección'"
                  icon="pi pi-plus"
                  :severity="direcciones.length ? 'secondary' : undefined"
                  :variant="direcciones.length ? 'outlined' : undefined"
                  @click="abrirCrear"
                />
                <Button
                  label="Continuar"
                  icon="pi pi-arrow-right"
                  icon-pos="right"
                  :disabled="!direcciones.length"
                  @click="continuarDireccion"
                />
              </div>
            </div>

            <!-- Perfil profesional -->
            <DatosStep
              v-else-if="paso === 'perfil'"
              v-model:anios="aniosExperiencia"
              v-model:radio="radioCobertura"
              v-model:biografia="biografia"
              :cargando="cargandoDatos"
              :cargando-perfil="cargandoPerfil"
              :error-cargando-perfil="errorCargandoPerfil"
              @continuar="continuarPerfil"
            />

            <!-- Servicios y tarifas -->
            <CategoriasTecnicoStep
              v-else-if="paso === 'servicios'"
              v-model:seleccion="categoriasSeleccionadas"
              v-model:tarifas="tarifasPorCategoria"
              :categorias="categorias"
              :cargando="cargandoCatalogo"
              :guardando="guardandoCategorias"
              @volver="paso = 'perfil'"
              @continuar="continuarServicios"
            />

            <!-- Disponibilidad -->
            <div v-else-if="paso === 'disponibilidad'" class="flex flex-col gap-4">
              <div v-if="cargandoDisponibilidad" class="flex justify-center py-8"><AppProgressSpinner /></div>
              <div v-else class="grid gap-3 sm:grid-cols-2">
                <div
                  v-for="dia in dias"
                  :key="dia.valor"
                  class="rounded-lg border border-[var(--p-content-border-color)] p-3"
                >
                  <div class="flex items-center justify-between">
                    <span class="text-sm font-semibold text-ink">{{ dia.nombre }}</span>
                    <Button
                      icon="pi pi-plus"
                      text
                      rounded
                      size="small"
                      :aria-label="`Agregar horario el ${dia.nombre}`"
                      @click="agregarSlot(dia.valor)"
                    />
                  </div>
                  <div
                    v-for="slot in dia.slots"
                    :key="`${dia.valor}-${dia.slots.indexOf(slot)}`"
                    class="mt-2 flex items-center gap-1.5"
                  >
                    <InputText v-model="slot.hora_inicio" type="time" size="small" class="w-full min-w-0" aria-label="Hora de inicio" />
                    <span class="text-muted">–</span>
                    <InputText v-model="slot.hora_fin" type="time" size="small" class="w-full min-w-0" aria-label="Hora de fin" />
                    <Button
                      icon="pi pi-trash"
                      text
                      rounded
                      severity="danger"
                      size="small"
                      aria-label="Quitar horario"
                      @click="quitarSlot(slots.indexOf(slot))"
                    />
                  </div>
                  <p v-if="!dia.slots.length" class="mt-1 text-xs text-muted">Sin horario</p>
                </div>
              </div>
              <div class="flex justify-between border-t border-[var(--p-content-border-color)] pt-4">
                <Button label="Atrás" severity="secondary" variant="outlined" @click="paso = 'servicios'" />
                <Button
                  label="Guardar horario"
                  icon="pi pi-check"
                  :loading="guardandoDisponibilidad"
                  @click="continuarDisponibilidad"
                />
              </div>
            </div>

            <!-- Todo listo -->
            <div v-else class="flex flex-col items-center gap-3 py-6 text-center">
              <span class="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                <i class="pi pi-check" />
              </span>
              <h2 class="text-xl font-semibold text-ink">¡Todo listo!</h2>
              <p class="max-w-md text-sm text-muted">
                {{
                  esTecnico
                    ? 'Tu perfil está completo. Ya puedes ver las solicitudes de clientes y postularte.'
                    : 'Tu cuenta está completa. Ya puedes crear tu primera solicitud de servicio.'
                }}
              </p>
              <Button
                :label="esTecnico ? 'Ver solicitudes recibidas' : 'Ir a mis solicitudes'"
                icon="pi pi-arrow-right"
                icon-pos="right"
                class="mt-2"
                @click="completar"
              />
            </div>
          </template>
        </Card>
        </div>
      </div>
    </section>

    <DireccionFormDialog
      v-model:visible="formVisible"
      :form="form"
      :direccion="direccionActiva"
      :guardando="guardandoDireccion"
      @guardar="guardarDireccionPaso"
    />
  </AppLayout>
</template>
