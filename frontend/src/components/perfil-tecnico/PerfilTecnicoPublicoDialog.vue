<script setup lang="ts">
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import PerfilTecnicoPublicoContenido from './PerfilTecnicoPublicoContenido.vue'

defineProps<{ tecnicoId: string | null }>()
const visible = defineModel<boolean>('visible', { default: false })
</script>

<template>
  <Dialog
    v-model:visible="visible"
    header="Perfil del técnico"
    modal
    class="w-full max-w-2xl"
    :breakpoints="{ '640px': 'calc(100vw - 2rem)' }"
  >
    <div v-if="tecnicoId" class="max-h-[70vh] overflow-y-auto pr-1">
      <PerfilTecnicoPublicoContenido
        :tecnico-id="tecnicoId"
        :activo="visible"
      />
    </div>
    <p v-else class="text-sm text-muted">No se pudo identificar al técnico.</p>
    <template #footer>
      <Button label="Cerrar" severity="secondary" variant="text" @click="visible = false" />
    </template>
  </Dialog>
</template>
