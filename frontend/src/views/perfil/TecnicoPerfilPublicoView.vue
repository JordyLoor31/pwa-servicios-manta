<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import AppLayout from '../../components/layout/AppLayout.vue'
import PerfilTecnicoPublicoContenido from '../../components/perfil-tecnico/PerfilTecnicoPublicoContenido.vue'
import { useAuthz } from '../../composables/auth/useAuthz'
import type { PerfilPublico } from '../../types/perfil-tecnico'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { estaAutenticado, usuario } = useAuthz()
const perfil = ref<PerfilPublico | null>(null)

const tecnicoId = computed(() => {
  const id = route.params.id
  return typeof id === 'string' ? id : ''
})

watch(tecnicoId, () => {
  perfil.value = null
})

const puedeSolicitar = computed(
  () => !estaAutenticado.value || usuario.value?.rol === 'cliente',
)

const tituloOriginal = document.title
const metaDescripcion = document.querySelector<HTMLMetaElement>('meta[name="description"]')
const descripcionOriginal = metaDescripcion?.content ?? ''

function actualizarMetadatos(nombre?: string, noEncontrado = false) {
  if (noEncontrado) {
    document.title = 'Perfil no disponible | CamelloApp'
    if (metaDescripcion) metaDescripcion.content = 'Este perfil de técnico ya no está disponible en CamelloApp.'
    return
  }
  if (!nombre) return
  document.title = `${nombre} | Técnico en CamelloApp`
  if (metaDescripcion) {
    metaDescripcion.content = `Conoce el perfil público de ${nombre} en CamelloApp: experiencia, servicios, tarifas y reseñas.`
  }
}

function onPerfilCargado(datos: PerfilPublico) {
  perfil.value = datos
  actualizarMetadatos(`${datos.usuario.nombres} ${datos.usuario.apellidos}`)
}

function onErrorPerfil(error: { noEncontrado: boolean }) {
  perfil.value = null
  if (error.noEncontrado) actualizarMetadatos(undefined, true)
}

function solicitar() {
  if (!puedeSolicitar.value || !perfil.value) return
  const destino = router.resolve({
    name: 'solicitudes',
    query: { nueva: '1', tecnico_id: perfil.value.usuario.id },
  }).fullPath

  if (!estaAutenticado.value) {
    void router.push({ name: 'login', query: { redirect: destino } })
    return
  }
  void router.push(destino)
}

async function compartir() {
  const url = window.location.href
  const nombre = perfil.value
    ? `${perfil.value.usuario.nombres} ${perfil.value.usuario.apellidos}`
    : 'Perfil de técnico en CamelloApp'

  if (navigator.share) {
    try {
      await navigator.share({ title: nombre, text: `Conoce el perfil de ${nombre}`, url })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      toast.add({
        severity: 'error',
        summary: 'No se pudo compartir',
        detail: 'Inténtalo de nuevo en unos momentos.',
        life: 3500,
      })
    }
    return
  }

  try {
    await navigator.clipboard.writeText(url)
    toast.add({
      severity: 'success',
      summary: 'Enlace copiado',
      detail: 'Ya puedes compartir el perfil.',
      life: 3000,
    })
  } catch {
    toast.add({
      severity: 'error',
      summary: 'No se pudo copiar el enlace',
      detail: 'Copia la dirección de esta página desde la barra del navegador.',
      life: 4000,
    })
  }
}

onBeforeUnmount(() => {
  document.title = tituloOriginal
  if (metaDescripcion) metaDescripcion.content = descripcionOriginal
})
</script>

<template>
  <component
    :is="estaAutenticado ? AppLayout : 'main'"
    :class="{ 'min-h-screen bg-[var(--p-content-background)]': !estaAutenticado }"
  >
    <header
      v-if="!estaAutenticado"
      class="flex items-center justify-between border-b border-pacific/10 bg-white px-4 py-3 shadow-sm sm:px-8"
    >
      <RouterLink to="/" class="flex items-center gap-2" aria-label="CamelloApp, inicio">
        <img src="/logo-camello.webp" alt="" width="40" height="40" />
        <span class="text-lg font-semibold text-ink">CamelloApp</span>
      </RouterLink>
      <div class="flex items-center gap-2">
        <RouterLink :to="{ name: 'login', query: { redirect: route.fullPath } }">
          <Button label="Iniciar sesión" size="small" severity="secondary" variant="outlined" />
        </RouterLink>
        <RouterLink :to="{ name: 'registro', query: { redirect: route.fullPath } }">
          <Button label="Registrarse" size="small" />
        </RouterLink>
      </div>
    </header>

    <section class="app-page">
      <div class="mx-auto flex max-w-4xl flex-col gap-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="text-xs uppercase tracking-wide text-muted">Perfil público</p>
            <p class="mt-1 text-sm text-muted">
              Información profesional y reseñas del técnico.
            </p>
          </div>
          <div v-if="perfil" class="flex flex-wrap gap-2">
            <Button
              v-if="puedeSolicitar"
              label="Solicitar a este técnico"
              icon="pi pi-send"
              size="small"
              @click="solicitar"
            />
            <Button
              label="Compartir perfil"
              icon="pi pi-share-alt"
              severity="secondary"
              variant="outlined"
              size="small"
              @click="compartir"
            />
          </div>
        </div>

        <div class="surface-panel p-4 sm:p-6">
          <PerfilTecnicoPublicoContenido
            :tecnico-id="tecnicoId"
            @cargado="onPerfilCargado"
            @error="onErrorPerfil"
          />
        </div>
      </div>
    </section>
  </component>
</template>
