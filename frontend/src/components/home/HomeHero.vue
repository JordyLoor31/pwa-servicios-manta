<script setup lang="ts">
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import type { RolUsuario } from '../../composables/auth/useAuthz'

defineProps<{
  nombre: string
  rol: RolUsuario | undefined
}>()

const emit = defineEmits<{
  solicitar: []
  explorar: []
  iniciarSesion: []
  registrarse: []
}>()
</script>

<template>
  <section class="home-hero">
    <div class="relative grid items-center gap-8 lg:grid-cols-[1.25fr_0.75fr]">
      <div>
        <Tag value="Servicios confiables en Manta" icon="pi pi-map-marker" class="home-hero-tag mb-5" />
        <p class="text-sm font-medium text-pacific-100">
          {{ nombre ? `Hola, ${nombre}` : 'Bienvenido a CamelloApp' }}
        </p>
        <h1 class="mt-2 max-w-2xl text-3xl font-bold leading-[1.15] tracking-tight sm:text-[2.75rem]">
          Soluciones para tu hogar, <span class="text-coral-300">a tu manera.</span>
        </h1>
        <p class="mt-4 max-w-xl text-sm leading-7 text-pacific-50/90 sm:text-base">
          Conecta con técnicos locales, compara propuestas y elige con tranquilidad
          quién atenderá tu servicio.
        </p>
        <div class="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button
            v-if="rol === 'cliente'"
            label="Solicitar un servicio"
            icon="pi pi-arrow-right"
            icon-pos="right"
            severity="warn"
            @click="emit('solicitar')"
          />
          <template v-else-if="!rol">
            <Button label="Iniciar sesión" icon="pi pi-sign-in" severity="warn" @click="emit('iniciarSesion')" />
            <Button
              label="Crear cuenta"
              icon="pi pi-user-plus"
              outlined
              class="home-hero-ghost"
              @click="emit('registrarse')"
            />
          </template>
          <Button
            label="Explorar categorías"
            icon="pi pi-th-large"
            outlined
            class="home-hero-ghost"
            @click="emit('explorar')"
          />
        </div>
      </div>
      <div class="hidden justify-center lg:flex">
        <!-- lazy: en móvil el contenedor está oculto y así no se descarga.
             `loading` va antes de `src`: Vue asigna los atributos en este orden. -->
        <img
          loading="lazy"
          decoding="async"
          src="../../assets/camelloapp.webp"
          alt="CamelloApp conecta clientes y técnicos en Manta"
          width="256"
          height="256"
          class="h-64 w-64 object-contain drop-shadow-xl"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.home-hero {
  position: relative;
  overflow: hidden;
  border-radius: 1.25rem;
  background:
    radial-gradient(120% 140% at 100% 0%, rgb(0 166 166 / 35%), transparent 55%),
    linear-gradient(135deg, var(--color-pacific-900), var(--color-pacific-700));
  padding: 2rem 1.5rem;
  color: #ffffff;
  box-shadow: 0 1px 2px rgb(13 27 35 / 8%);
}

@media (min-width: 640px) {
  .home-hero {
    padding: 3rem 2.75rem;
  }
}

.home-hero-tag.p-tag {
  border: 1px solid rgb(255 255 255 / 22%);
  background: rgb(255 255 255 / 12%);
  color: #ffffff;
}

.home-hero-ghost.p-button {
  border-color: rgb(255 255 255 / 45%);
  color: #ffffff;
}

.home-hero-ghost.p-button:not(:disabled):hover {
  border-color: rgb(255 255 255 / 70%);
  background: rgb(255 255 255 / 10%);
  color: #ffffff;
}
</style>
