<script setup lang="ts">
import { computed } from 'vue'

interface A11yAttrs {
  root: Record<string, unknown>
  header: Record<string, unknown>
}

const props = defineProps<{
  value: number
  icono: string
  activeStep: number
  titulo?: string
  descripcion?: string
  a11y?: A11yAttrs
  primero?: boolean
  ultimo?: boolean
}>()

defineEmits<{ activar: [] }>()

const estado = computed(() => {
  if (props.value < props.activeStep) return 'completo'
  if (props.value === props.activeStep) return 'actual'
  return 'pendiente'
})
</script>

<template>
  <div
    class="stepper-step"
    :class="[`stepper-step--${estado}`, { 'stepper-step--ultimo': ultimo }]"
    v-bind="a11y?.root"
  >
    <button
      type="button"
      class="stepper-step-boton"
      v-bind="a11y?.header"
      :aria-label="titulo ? `Paso ${value}: ${titulo}` : `Paso ${value}`"
      @click="$emit('activar')"
    >
      <span class="stepper-step-circulo">
        <i v-if="estado === 'completo'" class="pi pi-check" />
        <i v-else :class="icono" />
      </span>
      <span v-if="titulo" class="stepper-step-texto">
        <span class="stepper-step-paso">Paso {{ value }}</span>
        <span class="stepper-step-titulo">{{ titulo }}</span>
        <span v-if="descripcion" class="stepper-step-descripcion">{{ descripcion }}</span>
      </span>
    </button>
    <span v-if="!ultimo" class="stepper-step-linea" aria-hidden="true" />
  </div>
</template>
