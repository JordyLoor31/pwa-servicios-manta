<script setup lang="ts">
const pasos = [
  { numero: '01', titulo: 'Cuéntanos qué necesitas', texto: 'Publica una solicitud con tu categoría, ubicación y horario.' },
  { numero: '02', titulo: 'Compara propuestas', texto: 'Revisa perfiles, reseñas, verificación y tarifas de los técnicos.' },
  { numero: '03', titulo: 'Elige con confianza', texto: 'Acepta la propuesta ideal y sigue el servicio en cada etapa.' },
]
</script>

<template>
  <section class="surface-panel px-6 py-8 sm:px-10 sm:py-10">
    <div class="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:items-center">
      <div>
        <p class="text-xs font-semibold uppercase tracking-wider text-pacific-600 dark:text-pacific-300">Simple y transparente</p>
        <h2 class="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Así funciona CamelloApp</h2>
        <p class="mt-3 text-sm leading-6 text-muted">Todo lo que necesitas para contratar servicios locales, en un solo lugar.</p>
      </div>
      <div class="grid gap-5 sm:grid-cols-3">
        <div v-for="paso in pasos" :key="paso.numero" class="border-l-2 border-pacific-100 pl-4 dark:border-pacific-800">
          <span class="text-sm font-bold text-coral-700 dark:text-coral-300">{{ paso.numero }}</span>
          <h3 class="mt-1 font-semibold text-ink">{{ paso.titulo }}</h3>
          <p class="mt-1 text-sm leading-6 text-muted">{{ paso.texto }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
