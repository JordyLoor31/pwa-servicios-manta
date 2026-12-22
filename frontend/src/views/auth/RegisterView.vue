<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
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
import type { RolUsuario } from '../../composables/auth/useAuthz'

const router = useRouter()
const toast = useToast()
const { cargando, registro } = useAuth()

const form = reactive({
  nombres: '',
  apellidos: '',
  email: '',
  password: '',
  telefono: '',
})
const rol = ref<RolUsuario>('cliente')
const intentoEnvio = ref(false)
const aceptaPrivacidad = ref(false)

const roles: { value: RolUsuario; titulo: string; descripcion: string; icono: string }[] = [
  {
    value: 'cliente',
    titulo: 'Necesito un servicio',
    descripcion: 'Publica solicitudes y elige al técnico ideal.',
    icono: 'pi pi-home',
  },
  {
    value: 'tecnico',
    titulo: 'Ofrezco servicios',
    descripcion: 'Recibe solicitudes y postúlate a trabajos.',
    icono: 'pi pi-wrench',
  },
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Mismas reglas que valida el backend (CreateUsuarioDto).
const errores = computed(() => ({
  nombres: form.nombres.trim() ? '' : 'Ingresa tus nombres.',
  apellidos: form.apellidos.trim() ? '' : 'Ingresa tus apellidos.',
  email: !form.email.trim()
    ? 'Ingresa tu correo electrónico.'
    : EMAIL_RE.test(form.email.trim())
      ? ''
      : 'El correo no tiene un formato válido.',
  password: form.password.length >= 8 ? '' : 'La contraseña debe tener al menos 8 caracteres.',
  telefono:
    !form.telefono.trim() || /^[+\d\s()-]{7,20}$/.test(form.telefono.trim())
      ? ''
      : 'Ingresa un teléfono válido o déjalo vacío.',
  privacidad: aceptaPrivacidad.value ? '' : 'Debes aceptar el aviso de privacidad para registrarte.',
}))

const hayErrores = computed(() => Object.values(errores.value).some(Boolean))

function error(campo: keyof typeof errores.value) {
  return intentoEnvio.value ? errores.value[campo] : ''
}

watch([form, aceptaPrivacidad], () => {
  if (intentoEnvio.value && !hayErrores.value) intentoEnvio.value = false
})

function onRegister() {
  intentoEnvio.value = true
  if (hayErrores.value) {
    toast.add({
      severity: 'warn',
      summary: 'Revisa el formulario',
      detail: 'Hay campos incompletos o con errores.',
      life: 3500,
    })
    return
  }
  void registro({
    nombres: form.nombres.trim(),
    apellidos: form.apellidos.trim(),
    email: form.email.trim(),
    password: form.password,
    telefono: form.telefono.trim() || undefined,
    rol: rol.value,
    acepta_privacidad: true,
  })
}
</script>

<template>
  <div class="auth-page flex min-h-screen items-center justify-center p-4 py-8">
    <div v-if="cargando" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <AppProgressSpinner />
    </div>
    <Card class="auth-card w-full max-w-lg">
      <template #header>
        <div class="auth-brand">
          <img src="/logo-camello.webp" alt="CamelloApp" width="52" height="52" class="auth-logo" />
          <span class="auth-brand-name">CamelloApp</span>
        </div>
      </template>
      <template #title>Crea tu cuenta</template>
      <template #subtitle>Únete a CamelloApp en menos de un minuto.</template>
      <template #content>
        <form class="mt-2 flex flex-col gap-5" novalidate @submit.prevent="onRegister">
          <!-- Tipo de cuenta -->
          <fieldset class="flex flex-col gap-2">
            <legend class="mb-2 text-sm font-medium text-ink">¿Cómo usarás CamelloApp?</legend>
            <div class="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de cuenta">
              <button
                v-for="opcion in roles"
                :key="opcion.value"
                type="button"
                role="radio"
                :aria-checked="rol === opcion.value"
                class="role-card"
                :class="{ 'role-card--activo': rol === opcion.value }"
                @click="rol = opcion.value"
              >
                <span class="role-card-icono"><i :class="opcion.icono" /></span>
                <span class="min-w-0 flex-1 text-left">
                  <span class="block text-sm font-semibold text-ink">{{ opcion.titulo }}</span>
                  <span class="mt-0.5 block text-xs leading-snug text-muted">{{ opcion.descripcion }}</span>
                </span>
                <i
                  class="pi shrink-0 text-sm"
                  :class="rol === opcion.value ? 'pi-check-circle text-pacific-600 dark:text-pacific-300' : 'pi-circle text-muted'"
                />
              </button>
            </div>
          </fieldset>

          <div class="grid gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <label for="nombres" class="text-sm font-medium text-ink">Nombres</label>
              <InputText
                id="nombres"
                v-model="form.nombres"
                autocomplete="given-name"
                :invalid="Boolean(error('nombres'))"
                :aria-invalid="Boolean(error('nombres'))"
                :aria-describedby="error('nombres') ? 'error-nombres' : undefined"
              />
              <small v-if="error('nombres')" id="error-nombres" class="field-error" role="alert" aria-live="polite">{{ error('nombres') }}</small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="apellidos" class="text-sm font-medium text-ink">Apellidos</label>
              <InputText
                id="apellidos"
                v-model="form.apellidos"
                autocomplete="family-name"
                :invalid="Boolean(error('apellidos'))"
                :aria-invalid="Boolean(error('apellidos'))"
                :aria-describedby="error('apellidos') ? 'error-apellidos' : undefined"
              />
              <small v-if="error('apellidos')" id="error-apellidos" class="field-error" role="alert" aria-live="polite">{{ error('apellidos') }}</small>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="email" class="text-sm font-medium text-ink">Correo electrónico</label>
            <IconField>
              <InputIcon class="pi pi-envelope text-muted" />
              <InputText
                id="email"
                v-model="form.email"
                type="email"
                autocomplete="email"
                placeholder="tucorreo@ejemplo.com"
                class="w-full"
                :invalid="Boolean(error('email'))"
                :aria-invalid="Boolean(error('email'))"
                :aria-describedby="error('email') ? 'error-email' : undefined"
              />
            </IconField>
            <small v-if="error('email')" id="error-email" class="field-error" role="alert" aria-live="polite">{{ error('email') }}</small>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="telefono" class="text-sm font-medium text-ink">
              Teléfono <span class="font-normal text-muted">(opcional)</span>
            </label>
            <IconField>
              <InputIcon class="pi pi-phone text-muted" />
              <InputText
                id="telefono"
                v-model="form.telefono"
                type="tel"
                autocomplete="tel"
                placeholder="0999 999 999"
                class="w-full"
                :invalid="Boolean(error('telefono'))"
                :aria-invalid="Boolean(error('telefono'))"
                :aria-describedby="error('telefono') ? 'error-telefono' : undefined"
              />
            </IconField>
            <small v-if="error('telefono')" id="error-telefono" class="field-error" role="alert" aria-live="polite">{{ error('telefono') }}</small>
          </div>

          <div class="flex flex-col gap-1.5">
            <PasswordInput
              id="password"
              v-model="form.password"
              label="Contraseña"
              placeholder="Mínimo 8 caracteres"
              autocomplete="new-password"
              :show-rules="true"
              :invalid="Boolean(error('password'))"
              :aria-describedby="error('password') ? 'error-password' : undefined"
            />
            <small v-if="error('password')" id="error-password" class="field-error" role="alert" aria-live="polite">{{ error('password') }}</small>
          </div>

          <Message severity="info" :closable="false" size="small" icon="pi pi-info-circle">
            {{
              rol === 'tecnico'
                ? 'Después de registrarte te guiaremos para completar tu dirección, perfil, servicios, tarifas y horario.'
                : 'Después de registrarte te pediremos tu dirección para que puedas solicitar servicios.'
            }}
          </Message>

          <div class="flex flex-col gap-1">
            <div class="flex items-start gap-2">
              <input
                id="acepta-privacidad"
                v-model="aceptaPrivacidad"
                type="checkbox"
                required
                :aria-invalid="!aceptaPrivacidad"
                aria-describedby="error-privacidad"
                class="mt-1 h-4 w-4 shrink-0 accent-pacific-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pacific-600"
              />
              <label for="acepta-privacidad" class="text-sm leading-6 text-ink">
                He leído y acepto el aviso de privacidad
                <RouterLink
                  to="/privacidad"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="font-medium text-pacific-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pacific-600 dark:text-pacific-300"
                >Ver aviso</RouterLink>
              </label>
            </div>
            <small id="error-privacidad" class="field-error" role="alert" aria-live="polite">
              {{ errores.privacidad }}
            </small>
          </div>

          <Button
            type="submit"
            label="Crear cuenta"
            severity="warn"
            class="w-full"
            :loading="cargando"
            :disabled="!aceptaPrivacidad"
          />
        </form>
      </template>
      <template #footer>
        <div class="flex flex-col gap-4">
          <div class="auth-google-divider">
            <span>O regístrate con</span>
          </div>
          <GoogleAuthButton :rol="rol" :disabled="!aceptaPrivacidad" />
          <div class="text-center text-sm text-muted">
            ¿Ya tienes cuenta?
            <Button label="Inicia sesión" variant="link" class="!p-0" @click="router.push('/login')" />
          </div>
        </div>
      </template>
    </Card>
  </div>
</template>
