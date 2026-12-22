<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { useGoogleAuth } from '../../composables/auth/useGoogleAuth'
import type { RolUsuario } from '../../composables/auth/useAuthz'

const props = withDefaults(defineProps<{ rol?: RolUsuario; disabled?: boolean }>(), {
  rol: undefined,
  disabled: false,
})

const { renderizar } = useGoogleAuth()
const contenedor = ref<HTMLElement | null>(null)

onMounted(() => {
  if (!props.disabled && contenedor.value) void renderizar(contenedor.value, props.rol)
})

watch(
  () => [props.rol, props.disabled] as const,
  async ([rol, disabled]) => {
    if (disabled) return
    await nextTick()
    if (contenedor.value) void renderizar(contenedor.value, rol)
  },
)
</script>

<template>
  <button
    v-if="props.disabled"
    type="button"
    disabled
    class="flex min-h-11 w-full items-center justify-center gap-3 rounded-md border border-surface-300 bg-surface-0 px-4 font-medium text-muted opacity-60 dark:border-surface-600 dark:bg-surface-900"
  >
    <span aria-hidden="true" class="font-bold">G</span>
    Continuar con Google
  </button>
  <div v-else ref="contenedor" class="google-btn-container w-full"></div>
</template>