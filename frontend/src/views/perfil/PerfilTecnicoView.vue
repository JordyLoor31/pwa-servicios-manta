<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Stepper from 'primevue/stepper'
import StepList from 'primevue/steplist'
import StepPanels from 'primevue/steppanels'
import Step from 'primevue/step'
import StepPanel from 'primevue/steppanel'
import Avatar from 'primevue/avatar'
import Button from 'primevue/button'
import Card from 'primevue/card'
import Rating from 'primevue/rating'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'
import AppLayout from '../../components/layout/AppLayout.vue'
import AppPageHeader from '../../components/layout/AppPageHeader.vue'
import StepperStep from '../../components/stepper/StepperStep.vue'
import DatosStep from '../../components/perfil-tecnico/DatosStep.vue'
import CategoriasTecnicoStep from '../../components/perfil-tecnico/CategoriasTecnicoStep.vue'
import InfoAdicionalStep from '../../components/perfil-tecnico/InfoAdicionalStep.vue'
import ListoStep from '../../components/perfil-tecnico/ListoStep.vue'
import PerfilTecnicoPublicoDialog from '../../components/perfil-tecnico/PerfilTecnicoPublicoDialog.vue'
import ResenasCarousel from '../../components/perfil-tecnico/ResenasCarousel.vue'
import { usePerfilTecnicoForm } from '../../composables/perfil-tecnico/usePerfilTecnicoForm'
import { useAuthz } from '../../composables/auth/useAuthz'
import { perfilTecnicoApi } from '../../services/perfil-tecnico'
import { ApiError } from '../../services/api'
import type { PerfilPublico } from '../../types/perfil-tecnico'

const router = useRouter()
const { usuario } = useAuthz()
const perfilPublico = ref<PerfilPublico | null>(null)
const cargandoResenas = ref(true)
const sinPerfilPublico = ref(false)
const errorResenas = ref('')
const vistaPublicaVisible = ref(false)

const pasos = [
  { valor: 1, titulo: 'Datos profesionales', descripcion: 'Experiencia y cobertura', icono: 'pi pi-user' },
  { valor: 2, titulo: 'Servicios y tarifas', descripcion: 'Qué ofreces y a qué precio', icono: 'pi pi-tags' },
  { valor: 3, titulo: 'Información adicional', descripcion: 'Horario y certificaciones', icono: 'pi pi-id-card' },
  { valor: 4, titulo: 'Listo', descripcion: 'Revisa y finaliza', icono: 'pi pi-flag' },
]

async function cargarPerfilPublico() {
  const usuarioId = usuario.value?.id
  if (!usuarioId) {
    cargandoResenas.value = false
    return
  }
  try {
    perfilPublico.value = await perfilTecnicoApi.obtenerPerfilPublico(usuarioId)
    sinPerfilPublico.value = false
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      sinPerfilPublico.value = true
    } else {
      errorResenas.value = error instanceof Error ? error.message : 'No se pudieron cargar tus reseñas'
    }
  } finally {
    cargandoResenas.value = false
  }
}

onMounted(cargarPerfilPublico)

const {
  activeStep,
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
  irAPaso,
  guardarDatos,
  guardarCategorias,
} = usePerfilTecnicoForm()

const pasoActual = computed(() => pasos.find((paso) => paso.valor === Number(activeStep.value)) ?? pasos[0])

const iniciales = computed(() => {
  const u = usuario.value
  return `${u?.nombres?.[0] ?? ''}${u?.apellidos?.[0] ?? ''}`.toUpperCase() || 'CA'
})

const calificacion = computed(() => Number(perfilPublico.value?.perfil.calificacion_promedio ?? 0))

async function onGuardarDatos() {
  if (await guardarDatos()) void cargarPerfilPublico()
}

async function onGuardarCategorias() {
  if (await guardarCategorias()) void cargarPerfilPublico()
}
</script>

<template>
  <AppLayout>
    <section class="app-page">
      <div class="mx-auto w-full max-w-4xl">
        <AppPageHeader
          titulo="Mi perfil de técnico"
          subtitulo="Así te verán los clientes cuando te postules a sus solicitudes."
          icono="pi pi-briefcase"
        >
          <template #acciones>
            <Button
              label="Ver perfil público"
              icon="pi pi-eye"
              severity="secondary"
              variant="outlined"
              :disabled="!usuario?.id"
              @click="vistaPublicaVisible = true"
            />
          </template>
        </AppPageHeader>

        <!-- Resumen del perfil -->
        <Card class="mb-5">
          <template #content>
            <div class="flex flex-col gap-5 sm:flex-row sm:items-center">
              <Avatar :label="iniciales" shape="circle" class="user-avatar user-avatar--xl" />
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="truncate text-lg font-semibold text-ink">
                    {{ usuario?.nombres }} {{ usuario?.apellidos }}
                  </h2>
                  <Skeleton v-if="cargandoResenas" width="6rem" height="1.4rem" />
                  <Tag
                    v-else-if="perfilPublico?.perfil.verificado"
                    value="Verificado"
                    icon="pi pi-verified"
                    severity="success"
                  />
                  <Tag v-else value="Pendiente de verificación" icon="pi pi-clock" severity="secondary" />
                </div>
                <p class="mt-1 line-clamp-2 text-sm text-muted">
                  {{ perfilPublico?.perfil.biografia || 'Agrega una biografía para presentarte a tus clientes.' }}
                </p>
              </div>
            </div>

            <dl class="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--p-content-border-color)] pt-5 sm:grid-cols-4">
              <div>
                <dt class="text-xs text-muted">Calificación</dt>
                <dd class="mt-1 flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <i class="pi pi-star-fill text-amber-500" />
                  {{ calificacion.toFixed(1) }}
                  <span class="font-normal text-muted">({{ perfilPublico?.total_calificaciones ?? 0 }})</span>
                </dd>
              </div>
              <div>
                <dt class="text-xs text-muted">Servicios completados</dt>
                <dd class="mt-1 text-sm font-semibold text-ink">
                  {{ perfilPublico?.perfil.total_servicios_completados ?? 0 }}
                </dd>
              </div>
              <div>
                <dt class="text-xs text-muted">Experiencia</dt>
                <dd class="mt-1 text-sm font-semibold text-ink">
                  {{ perfilPublico?.perfil.anios_experiencia != null ? `${perfilPublico.perfil.anios_experiencia} años` : '—' }}
                </dd>
              </div>
              <div>
                <dt class="text-xs text-muted">Cobertura</dt>
                <dd class="mt-1 text-sm font-semibold text-ink">
                  {{ perfilPublico?.perfil.radio_cobertura_km != null ? `${Number(perfilPublico.perfil.radio_cobertura_km)} km` : '—' }}
                </dd>
              </div>
            </dl>
          </template>
        </Card>

        <!-- Edición por pasos -->
        <Card>
          <template #content>
            <Stepper v-model:value="activeStep" class="perfil-stepper min-w-0">
              <StepList>
                <Step
                  v-for="(paso, indice) in pasos"
                  :key="paso.valor"
                  v-slot="{ value, a11yAttrs }"
                  as-child
                  :value="paso.valor"
                >
                  <StepperStep
                    :value="Number(value)"
                    :active-step="Number(activeStep)"
                    :a11y="a11yAttrs"
                    :icono="paso.icono"
                    :titulo="paso.titulo"
                    :descripcion="paso.descripcion"
                    :primero="indice === 0"
                    :ultimo="indice === pasos.length - 1"
                    @activar="irAPaso(Number(value))"
                  />
                </Step>
              </StepList>

              <!-- En móvil los títulos de los pasos se ocultan: se muestra el actual aquí -->
              <p class="mt-4 text-sm font-semibold text-ink sm:hidden">
                Paso {{ pasoActual.valor }} de {{ pasos.length }} · {{ pasoActual.titulo }}
              </p>

              <StepPanels>
                <StepPanel :value="1">
                  <DatosStep
                    v-model:anios="aniosExperiencia"
                    v-model:radio="radioCobertura"
                    v-model:biografia="biografia"
                    :cargando="cargandoDatos"
                    :cargando-perfil="cargandoPerfil"
                    :error-cargando-perfil="errorCargandoPerfil"
                    @continuar="onGuardarDatos"
                  />
                </StepPanel>

                <StepPanel :value="2">
                  <CategoriasTecnicoStep
                    v-model:seleccion="categoriasSeleccionadas"
                    v-model:tarifas="tarifasPorCategoria"
                    :categorias="categorias"
                    :cargando="cargandoCatalogo"
                    :guardando="guardandoCategorias"
                    @volver="irAPaso(1)"
                    @continuar="onGuardarCategorias"
                  />
                </StepPanel>

                <StepPanel :value="3">
                  <InfoAdicionalStep @volver="irAPaso(2)" @continuar="irAPaso(4)" />
                </StepPanel>

                <StepPanel :value="4">
                  <ListoStep @inicio="router.push('/')" />
                </StepPanel>
              </StepPanels>
            </Stepper>
          </template>
        </Card>

        <!-- Reseñas -->
        <Card id="resenas" class="mt-5 scroll-mt-24">
          <template #content>
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 class="text-base font-semibold text-ink">Mis calificaciones</h2>
                <p class="mt-1 text-sm text-muted">Reseñas que han dejado tus clientes al completar un servicio.</p>
              </div>
              <div v-if="perfilPublico" class="flex items-center gap-2">
                <Rating :model-value="Math.round(calificacion)" readonly :cancel="false" />
                <span class="text-sm font-semibold text-ink">{{ calificacion.toFixed(1) }} / 5</span>
              </div>
            </div>

            <div v-if="cargandoResenas" class="mt-4">
              <Skeleton width="100%" height="9rem" />
            </div>
            <p v-else-if="errorResenas" class="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-300">
              <i class="pi pi-exclamation-triangle mr-1" />{{ errorResenas }}
            </p>
            <div v-else-if="sinPerfilPublico || !perfilPublico?.calificaciones.length" class="empty-state mt-4 !py-8">
              <span class="empty-state-icon"><i class="pi pi-star" /></span>
              <p class="text-sm font-semibold text-ink">Aún no tienes reseñas</p>
              <p class="max-w-sm text-sm text-muted">
                Cuando completes un servicio, tus clientes podrán calificarte aquí.
              </p>
            </div>
            <ResenasCarousel v-else :calificaciones="perfilPublico!.calificaciones" class="mt-4" />
          </template>
        </Card>
      </div>
    </section>

    <PerfilTecnicoPublicoDialog v-model:visible="vistaPublicaVisible" :tecnico-id="usuario?.id ?? null" />
  </AppLayout>
</template>
