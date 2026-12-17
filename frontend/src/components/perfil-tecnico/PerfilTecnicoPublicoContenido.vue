<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import Rating from 'primevue/rating'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'
import { ApiError } from '../../services/api'
import { perfilTecnicoApi } from '../../services/perfil-tecnico'
import type { PerfilPublico } from '../../types/perfil-tecnico'
import ResenasCarousel from './ResenasCarousel.vue'

const props = withDefaults(
  defineProps<{
    tecnicoId: string
    activo?: boolean
  }>(),
  { activo: true },
)

const emit = defineEmits<{
  cargado: [perfil: PerfilPublico]
  error: [error: { mensaje: string; noEncontrado: boolean }]
}>()

const perfil = ref<PerfilPublico | null>(null)
const cargando = ref(false)
const error = ref('')
const noEncontrado = ref(false)

watch(
  () => [props.activo, props.tecnicoId] as const,
  ([activo, tecnicoId]) => {
    if (!activo || !tecnicoId) {
      perfil.value = null
      return
    }
    void cargar(tecnicoId)
  },
  { immediate: true },
)

async function cargar(tecnicoId: string) {
  cargando.value = true
  error.value = ''
  noEncontrado.value = false
  try {
    perfil.value = await perfilTecnicoApi.obtenerPerfilPublico(tecnicoId)
    emit('cargado', perfil.value)
  } catch (err) {
    perfil.value = null
    noEncontrado.value = err instanceof ApiError && err.statusCode === 404
    error.value = noEncontrado.value
      ? 'No encontramos este perfil. Puede que ya no esté disponible.'
      : err instanceof Error
        ? err.message
        : 'No se pudo cargar el perfil del técnico.'
    emit('error', { mensaje: error.value, noEncontrado: noEncontrado.value })
  } finally {
    cargando.value = false
  }
}

function moneda(valor: number) {
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(valor)
}

function unidadCobro(unidad: string) {
  return unidad === 'por_visita' ? 'por visita' : unidad.replaceAll('_', ' ')
}
</script>

<template>
  <div v-if="cargando" class="flex flex-col gap-4" aria-label="Cargando perfil">
    <div class="flex items-center gap-3">
      <Skeleton shape="circle" size="4rem" />
      <div class="flex-1">
        <Skeleton width="12rem" height="1.3rem" />
        <Skeleton width="8rem" height="1rem" class="mt-2" />
      </div>
    </div>
    <Skeleton width="100%" height="5rem" />
    <Skeleton width="100%" height="8rem" />
  </div>

  <div
    v-else-if="error"
    class="rounded-xl border p-5 text-sm"
    :class="noEncontrado
      ? 'border-[var(--p-content-border-color)] bg-[var(--p-content-background)] text-muted'
      : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'"
    role="alert"
  >
    <i :class="noEncontrado ? 'pi pi-user-minus' : 'pi pi-exclamation-triangle'" class="mr-1" />
    {{ error }}
    <Button
      v-if="!noEncontrado"
      label="Intentar nuevamente"
      icon="pi pi-refresh"
      size="small"
      severity="secondary"
      variant="outlined"
      class="mt-3"
      @click="cargar(tecnicoId)"
    />
  </div>

  <article v-else-if="perfil" class="flex flex-col gap-6 text-sm">
    <header class="flex flex-col gap-4 sm:flex-row sm:items-center">
      <img
        v-if="perfil.usuario.avatar_url"
        :src="perfil.usuario.avatar_url"
        :alt="`Foto de ${perfil.usuario.nombres} ${perfil.usuario.apellidos}`"
        class="h-20 w-20 shrink-0 rounded-full object-cover"
      />
      <div
        v-else
        class="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-pacific/10 text-2xl font-semibold text-pacific"
        aria-hidden="true"
      >
        {{ perfil.usuario.nombres.charAt(0) }}
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-xl font-semibold text-ink">
            {{ perfil.usuario.nombres }} {{ perfil.usuario.apellidos }}
          </h1>
          <Tag
            v-if="perfil.perfil.verificado"
            value="Técnico verificado"
            icon="pi pi-verified"
            severity="success"
          />
        </div>
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <template v-if="perfil.total_calificaciones > 0">
            <Rating
              :model-value="Math.round(perfil.perfil.calificacion_promedio)"
              readonly
              :cancel="false"
              aria-label="Calificación promedio"
            />
            <span class="font-medium text-ink">
              {{ Number(perfil.perfil.calificacion_promedio).toFixed(1) }} / 5
            </span>
          </template>
          <Tag v-else value="Nuevo" icon="pi pi-sparkles" severity="info" />
          <span class="text-muted">
            {{ perfil.total_calificaciones }}
            {{ perfil.total_calificaciones === 1 ? 'reseña' : 'reseñas' }}
          </span>
        </div>
      </div>
    </header>

    <dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="rounded-xl bg-pacific/5 p-3">
        <dt class="text-xs text-muted">Servicios completados</dt>
        <dd class="mt-1 font-semibold text-ink">{{ perfil.perfil.total_servicios_completados }}</dd>
      </div>
      <div class="rounded-xl bg-pacific/5 p-3">
        <dt class="text-xs text-muted">Experiencia</dt>
        <dd class="mt-1 font-semibold text-ink">
          {{ perfil.perfil.anios_experiencia != null ? `${perfil.perfil.anios_experiencia} años` : 'No indicada' }}
        </dd>
      </div>
      <div class="rounded-xl bg-pacific/5 p-3">
        <dt class="text-xs text-muted">Radio de cobertura</dt>
        <dd class="mt-1 font-semibold text-ink">
          {{ perfil.perfil.radio_cobertura_km != null ? `${perfil.perfil.radio_cobertura_km} km` : 'No indicado' }}
        </dd>
      </div>
      <div class="rounded-xl bg-amber-50 p-3">
        <dt class="text-xs text-amber-800">Inasistencias confirmadas</dt>
        <dd class="mt-1 font-semibold text-amber-900">
          {{ perfil.perfil.total_inasistencias_confirmadas }}
        </dd>
        <p class="mt-1 text-[11px] text-amber-800">Revisadas por administración</p>
      </div>
    </dl>

    <section aria-labelledby="perfil-biografia">
      <h2 id="perfil-biografia" class="font-semibold text-ink">Sobre el técnico</h2>
      <p v-if="perfil.perfil.biografia" class="mt-1 whitespace-pre-line text-ink">
        {{ perfil.perfil.biografia }}
      </p>
      <p v-else class="mt-1 text-muted">Este técnico aún no ha agregado una biografía.</p>
    </section>

    <section v-if="perfil.categorias.length" aria-labelledby="perfil-categorias">
      <h2 id="perfil-categorias" class="font-semibold text-ink">Categorías</h2>
      <div class="mt-2 flex flex-wrap gap-2">
        <Tag
          v-for="categoria in perfil.categorias"
          :key="categoria.id"
          :value="categoria.nombre"
          :icon="categoria.icono ?? undefined"
          severity="info"
        />
      </div>
    </section>

    <section aria-labelledby="perfil-tarifas">
      <h2 id="perfil-tarifas" class="font-semibold text-ink">Tarifas</h2>
      <div v-if="perfil.tarifas.length" class="mt-2 overflow-x-auto rounded-xl border border-pacific/10">
        <table class="w-full min-w-[32rem] text-left">
          <thead class="bg-pacific/5 text-xs text-muted">
            <tr>
              <th scope="col" class="px-3 py-2 font-medium">Categoría</th>
              <th scope="col" class="px-3 py-2 font-medium">Tipo de servicio</th>
              <th scope="col" class="px-3 py-2 font-medium">Precio</th>
              <th scope="col" class="px-3 py-2 font-medium">Unidad de cobro</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="tarifa in perfil.tarifas"
              :key="tarifa.id"
              class="border-t border-pacific/10 text-ink"
            >
              <td class="px-3 py-2">{{ tarifa.categoria_nombre ?? 'Categoría' }}</td>
              <td class="px-3 py-2">{{ tarifa.tipo_servicio }}</td>
              <td class="px-3 py-2 font-medium">{{ moneda(tarifa.precio) }}</td>
              <td class="px-3 py-2">{{ unidadCobro(tarifa.unidad_cobro) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="mt-1 text-muted">Este técnico aún no ha publicado tarifas.</p>
    </section>

    <section aria-labelledby="perfil-certificaciones">
      <h2 id="perfil-certificaciones" class="font-semibold text-ink">Certificaciones aprobadas</h2>
      <div v-if="perfil.certificaciones.length" class="mt-2 flex flex-wrap gap-2">
        <Tag
          v-for="(certificacion, indice) in perfil.certificaciones"
          :key="`${certificacion.tipo_documento}-${indice}`"
          :value="certificacion.tipo_documento"
          icon="pi pi-verified"
          severity="success"
        />
      </div>
      <p v-else class="mt-1 text-muted">No tiene certificaciones aprobadas publicadas.</p>
    </section>

    <section aria-labelledby="perfil-resenas">
      <h2 id="perfil-resenas" class="font-semibold text-ink">
        Reseñas <span class="text-xs font-normal text-muted">({{ perfil.total_calificaciones }})</span>
      </h2>
      <ResenasCarousel
        v-if="perfil.calificaciones.length"
        :calificaciones="perfil.calificaciones"
        :activo="activo"
        class="mt-2"
      />
      <p v-else class="mt-1 text-muted">Este técnico aún no tiene reseñas.</p>
    </section>
  </article>
</template>
