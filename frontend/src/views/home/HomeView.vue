<script setup lang="ts">
import { defineAsyncComponent, nextTick, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Message from 'primevue/message'
import AppLayout from '../../components/layout/AppLayout.vue'
import HomeBenefits from '../../components/home/HomeBenefits.vue'
import HomeCategoryGrid from '../../components/home/HomeCategoryGrid.vue'
import HomeDownloadSection from '../../components/home/HomeDownloadSection.vue'
import HomeHero from '../../components/home/HomeHero.vue'
import HomeHowItWorks from '../../components/home/HomeHowItWorks.vue'
import ConfiguracionPendienteDialog from '../../components/onboarding/ConfiguracionPendienteDialog.vue'
import { useAuthz } from '../../composables/auth/useAuthz'
import { useConfiguracionCuenta, useRequiereConfiguracion } from '../../composables/auth/useOnboarding'
import type { Solicitud } from '../../types/solicitudes'

// El formulario de solicitud (calendario, autocompletado) solo se descarga al abrirlo.
const NuevaSolicitudDialog = defineAsyncComponent(
  () => import('../../components/solicitudes/NuevaSolicitudDialog.vue'),
)

const { usuario } = useAuthz()
const router = useRouter()
const nuevaSolicitudVisible = ref(false)
const nuevaSolicitudMontada = ref(false)
const { error: errorVerificacion, estado } = useConfiguracionCuenta()
const { dialogoVisible: avisoSolicitudVisible, verificar } = useRequiereConfiguracion()

async function abrirSolicitud() {
  if (await verificar()) {
    nuevaSolicitudMontada.value = true
    nuevaSolicitudVisible.value = true
  }
}

function explorarCategorias() {
  void nextTick(() => document.getElementById('categorias')?.scrollIntoView({ behavior: 'smooth' }))
}

function onSolicitudCreada(creada: Solicitud) {
  void router.push({ name: 'solicitud-detalle', params: { id: creada.id } })
}
</script>

<template>
  <AppLayout>
    <div class="app-page flex flex-col gap-8 sm:gap-10">
      <Message
        v-if="errorVerificacion && usuario && usuario.rol !== 'admin' && !estado"
        severity="error"
        :closable="false"
        class="w-full"
      >
        <p>No se pudo verificar tu configuración guardada. No te pediremos completarla como si fuera una cuenta nueva.</p>
        <p class="mt-1 text-sm">{{ errorVerificacion }} Recarga la página para volver a intentar.</p>
      </Message>
      <HomeHero
        :nombre="`${usuario?.nombres ?? ''} ${usuario?.apellidos ?? ''}`.trim()"
        :rol="usuario?.rol"
        @solicitar="abrirSolicitud"
        @explorar="explorarCategorias"
        @iniciar-sesion="router.push('/login')"
        @registrarse="router.push('/registro')"
      />
      <HomeBenefits />
      <HomeCategoryGrid />
      <HomeHowItWorks />
      <HomeDownloadSection />
      <footer class="border-t border-[var(--p-content-border-color)] pt-4 text-center text-sm text-muted">
        <RouterLink
          to="/privacidad"
          class="font-medium text-pacific-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pacific-600 dark:text-pacific-300"
        >
          Aviso de privacidad
        </RouterLink>
      </footer>
    </div>

    <NuevaSolicitudDialog
      v-if="usuario?.rol === 'cliente' && nuevaSolicitudMontada"
      v-model:visible="nuevaSolicitudVisible"
      @creada="onSolicitudCreada"
    />

    <ConfiguracionPendienteDialog
      v-model:visible="avisoSolicitudVisible"
      :estado="estado"
      titulo="Antes de crear una solicitud"
    />
  </AppLayout>
</template>
