<script setup lang="ts">
import Card from 'primevue/card'

const beneficios = [
  { icono: 'pi pi-shield', titulo: 'Perfiles transparentes', descripcion: 'Consulta verificación, experiencia y calificaciones antes de elegir.' },
  { icono: 'pi pi-comments', titulo: 'Propuestas a tu medida', descripcion: 'Recibe tarifas y mensajes antes de elegir a quién contratar.' },
  { icono: 'pi pi-bolt', titulo: 'Atención local', descripcion: 'Encuentra ayuda cerca de ti para resolverlo sin complicaciones.' },
]
</script>

<template>
  <section class="grid gap-4 md:grid-cols-3">
    <Card v-for="beneficio in beneficios" :key="beneficio.titulo" class="h-full transition-shadow hover:shadow-md">
      <template #content>
        <div class="flex gap-4">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-pacific-50 text-lg text-pacific-600 dark:bg-pacific-900/40 dark:text-pacific-300">
            <i :class="beneficio.icono" />
          </div>
          <div>
            <h2 class="font-semibold text-ink">{{ beneficio.titulo }}</h2>
            <p class="mt-1 text-sm leading-6 text-muted">{{ beneficio.descripcion }}</p>
          </div>
        </div>
      </template>
    </Card>
  </section>
</template>
