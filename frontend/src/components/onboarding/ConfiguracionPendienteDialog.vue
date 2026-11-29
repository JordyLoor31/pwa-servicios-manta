<script setup lang="ts">
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import ProgressBar from 'primevue/progressbar'
import type { EstadoConfiguracion } from '../../composables/auth/useOnboarding'

defineProps<{
  estado: EstadoConfiguracion | null
  titulo?: string
}>()

const visible = defineModel<boolean>('visible', { default: false })
const router = useRouter()

function irAConfiguracion() {
  visible.value = false
  void router.push({ name: 'configuracion-inicial' })
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="titulo ?? 'Antes de continuar'"
    :style="{ width: 'min(30rem, calc(100vw - 2rem))' }"
  >
    <div v-if="estado" class="flex flex-col gap-4">
      <Message severity="warn" :closable="false">
        Para {{ estado.rol === 'tecnico' ? 'postularte a un trabajo' : 'crear una solicitud' }}
        primero debes completar la información obligatoria de tu cuenta.
      </Message>

      <div>
        <div class="mb-1.5 flex items-center justify-between text-xs text-muted">
          <span>Tu progreso</span>
          <span>{{ estado.completados }} de {{ estado.total }} pasos · {{ estado.porcentaje }} %</span>
        </div>
        <ProgressBar :value="estado.porcentaje" :show-value="false" class="config-progress" />
      </div>

      <ul class="flex flex-col gap-2">
        <li
          v-for="requisito in estado.requisitos"
          :key="requisito.id"
          class="flex items-center gap-3 text-sm"
        >
          <i
            :class="requisito.completo ? 'pi pi-check-circle text-emerald-600 dark:text-emerald-400' : 'pi pi-circle text-muted'"
          />
          <span :class="requisito.completo ? 'text-muted line-through' : 'font-medium text-ink'">
            {{ requisito.titulo }}
          </span>
        </li>
      </ul>
    </div>
    <template #footer>
      <Button label="Ahora no" severity="secondary" @click="visible = false" />
      <Button label="Completar ahora" icon="pi pi-arrow-right" icon-pos="right" @click="irAConfiguracion" />
    </template>
  </Dialog>
</template>
