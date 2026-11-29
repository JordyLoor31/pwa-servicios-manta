<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Message from 'primevue/message'
import ProgressBar from 'primevue/progressbar'
import type { EstadoConfiguracion } from '../../composables/auth/useOnboarding'

const props = defineProps<{ estado: EstadoConfiguracion }>()

const router = useRouter()

const faltantes = computed(() => {
  const textos = props.estado.pendientes.map((requisito) => requisito.faltante)
  if (textos.length <= 1) return textos[0] ?? ''
  return `${textos.slice(0, -1).join(', ')} y ${textos[textos.length - 1]}`
})

const accion = computed(() =>
  props.estado.rol === 'tecnico' ? 'postularte a trabajos' : 'crear solicitudes de servicio',
)
</script>

<template>
  <Message severity="warn" :closable="false" class="config-alert" role="alert">
    <div class="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="min-w-0 flex-1">
        <p class="font-semibold">Completa tu configuración para {{ accion }}</p>
        <p class="mt-0.5 text-sm">Te falta completar {{ faltantes }}.</p>
        <div class="mt-2.5 flex items-center gap-3">
          <ProgressBar :value="estado.porcentaje" :show-value="false" class="config-progress flex-1" />
          <span class="shrink-0 text-xs font-medium">
            {{ estado.completados }} de {{ estado.total }} · {{ estado.porcentaje }} %
          </span>
        </div>
      </div>
      <Button
        label="Continuar configuración"
        icon="pi pi-arrow-right"
        icon-pos="right"
        size="small"
        class="shrink-0"
        @click="router.push({ name: 'configuracion-inicial' })"
      />
    </div>
  </Message>
</template>
