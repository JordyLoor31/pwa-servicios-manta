<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import SelectButton from 'primevue/selectbutton'
import { usePWAInstall, type PlataformaInstalacion } from '../../composables/usePWAInstall'

const { instruccionesVisible, plataformaInstrucciones, tienePromptNativo, promptInstall } = usePWAInstall()

const opciones: { label: string; valor: PlataformaInstalacion; icono: string }[] = [
  { label: 'Android', valor: 'android', icono: 'pi pi-android' },
  { label: 'iPhone / iPad', valor: 'ios', icono: 'pi pi-apple' },
]

const plataformaVista = computed<PlataformaInstalacion>({
  get: () => (plataformaInstrucciones.value === 'ios' ? 'ios' : 'android'),
  set: (valor) => {
    if (valor) plataformaInstrucciones.value = valor
  },
})

const pasos = computed(() =>
  plataformaVista.value === 'ios'
    ? [
        { icono: 'pi pi-compass', texto: 'Abre CamelloApp en Safari.' },
        { icono: 'pi pi-upload', texto: 'Toca el botón Compartir (el cuadro con la flecha hacia arriba).' },
        { icono: 'pi pi-plus-circle', texto: 'Elige «Añadir a pantalla de inicio» y luego «Añadir».' },
      ]
    : [
        { icono: 'pi pi-globe', texto: 'Abre CamelloApp en Chrome.' },
        { icono: 'pi pi-ellipsis-v', texto: 'Toca el menú ⋮ en la esquina superior derecha.' },
        { icono: 'pi pi-download', texto: 'Elige «Instalar aplicación» o «Añadir a pantalla de inicio».' },
      ],
)

async function instalarAhora() {
  instruccionesVisible.value = false
  await promptInstall()
}
</script>

<template>
  <Dialog
    v-model:visible="instruccionesVisible"
    modal
    header="Instalar CamelloApp"
    :style="{ width: 'min(28rem, calc(100vw - 2rem))' }"
  >
    <div class="flex flex-col gap-4">
      <p class="text-sm leading-relaxed text-muted">
        Instálala en tu teléfono para abrirla como una app, sin buscarla en el navegador, y recibir avisos de tus servicios.
      </p>

      <SelectButton
        v-model="plataformaVista"
        :options="opciones"
        option-label="label"
        option-value="valor"
        :allow-empty="false"
        aria-label="Elige tu tipo de teléfono"
        class="filter-segmented w-full [&_.p-togglebutton]:flex-1"
      >
        <template #option="{ option }">
          <i :class="option.icono" class="mr-1.5 text-sm" />{{ option.label }}
        </template>
      </SelectButton>

      <ol class="flex flex-col gap-3">
        <li v-for="(paso, indice) in pasos" :key="paso.texto" class="flex items-start gap-3">
          <span
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pacific-50 text-sm font-semibold text-pacific-600 dark:bg-pacific-900/40 dark:text-pacific-300"
          >
            {{ indice + 1 }}
          </span>
          <span class="pt-1 text-sm text-ink">
            <i :class="paso.icono" class="mr-1 text-xs text-muted" />{{ paso.texto }}
          </span>
        </li>
      </ol>
    </div>
    <template #footer>
      <div class="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button label="Entendido" severity="secondary" @click="instruccionesVisible = false" />
        <Button
          v-if="tienePromptNativo && plataformaVista === 'android'"
          label="Instalar ahora"
          icon="pi pi-download"
          @click="instalarAhora"
        />
      </div>
    </template>
  </Dialog>
</template>
