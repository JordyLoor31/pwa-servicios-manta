<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Card from 'primevue/card'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import { useToast } from 'primevue/usetoast'
import { useAuth } from '../../composables/auth/useAuth'
import GoogleAuthButton from '../../components/auth/GoogleAuthButton.vue'
import AppProgressSpinner from '../../components/layout/AppProgressSpinner.vue'
import PasswordInput from '../../components/auth/PasswordInput.vue'

const router = useRouter()
const toast = useToast()
const { cargando, errorLogin, login } = useAuth()

const email = ref('')
const password = ref('')

onMounted(() => {
  if (sessionStorage.getItem('sesion_expirada') === '1') {
    sessionStorage.removeItem('sesion_expirada')
    toast.add({
      severity: 'warn',
      summary: 'Sesión expirada',
      detail: 'Tu sesión ya no es válida. Por favor, inicia sesión de nuevo.',
      life: 5000,
    })
  }
})

// Al corregir los datos, se oculta el aviso anterior.
watch([email, password], () => {
  if (errorLogin.value) errorLogin.value = ''
})

function onLogin() {
  void login(email.value, password.value)
}
</script>

<template>
  <div class="auth-page flex min-h-screen items-center justify-center p-4">
    <div v-if="cargando" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <AppProgressSpinner />
    </div>
    <Card class="auth-card w-full max-w-sm">
      <template #header>
        <div class="auth-brand">
          <img src="/logo-camello.webp" alt="CamelloApp" width="52" height="52" class="auth-logo" />
          <span class="auth-brand-name">CamelloApp</span>
        </div>
      </template>
      <template #title>Bienvenido de nuevo</template>
      <template #subtitle>Inicia sesión con tu correo para continuar.</template>
      <template #content>
        <form class="mt-2 flex flex-col gap-5" novalidate @submit.prevent="onLogin">
          <Message
            v-if="errorLogin"
            id="error-login"
            severity="error"
            :closable="false"
            icon="pi pi-times-circle"
            role="alert"
            aria-live="assertive"
          >
            {{ errorLogin }}
          </Message>

          <div class="flex flex-col gap-2">
            <label for="email" class="text-sm font-medium text-ink">Correo electrónico</label>
            <IconField>
              <InputIcon class="pi pi-envelope text-muted" />
              <InputText
                id="email"
                v-model="email"
                type="email"
                autocomplete="email"
                placeholder="tucorreo@ejemplo.com"
                :invalid="Boolean(errorLogin)"
                :aria-invalid="Boolean(errorLogin)"
                :aria-describedby="errorLogin ? 'error-login' : undefined"
                class="w-full"
              />
            </IconField>
          </div>

          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <label for="password" class="text-sm font-medium text-ink">Contraseña</label>
              <Button
                label="¿Olvidaste tu contraseña?"
                variant="link"
                size="small"
                class="!p-0"
                @click="router.push('/recuperar')"
              />
            </div>
            <PasswordInput
              id="password"
              v-model="password"
              autocomplete="current-password"
              placeholder="Tu contraseña"
              :show-rules="false"
              :invalid="Boolean(errorLogin)"
              :aria-describedby="errorLogin ? 'error-login' : undefined"
            />
          </div>

          <Button type="submit" label="Iniciar sesión" severity="warn" class="w-full" :loading="cargando" />
        </form>
      </template>
      <template #footer>
        <div class="flex flex-col gap-4">
          <div class="auth-google-divider">
            <span>O continúa con</span>
          </div>
          <GoogleAuthButton />
          <p class="text-center text-xs text-muted">
            Al continuar aceptas el
            <RouterLink
              to="/privacidad"
              target="_blank"
              rel="noopener noreferrer"
              class="font-medium text-pacific-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pacific-600 dark:text-pacific-300"
            >aviso de privacidad</RouterLink>.
          </p>
          <div class="text-center text-sm text-muted">
            ¿No tienes cuenta?
            <Button label="Regístrate" variant="link" class="!p-0" @click="router.push('/registro')" />
          </div>
        </div>
      </template>
    </Card>
  </div>
</template>
