import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useToast } from 'primevue/usetoast'
import { ApiError } from '../../services/api'
import { authApi } from '../../services/auth'
import { usuariosApi } from '../../services/usuarios'
import {
  actualizarSesionUsuario,
  iniciarSesion,
  type RolUsuario,
} from './useAuthz'

export interface DatosRegistro {
  nombres: string
  apellidos: string
  email: string
  password: string
  telefono?: string
  rol: RolUsuario
  acepta_privacidad: true
}

export function useAuth() {
  const router = useRouter()
  const toast = useToast()
  const cargando = ref(false)
  const errorLogin = ref('')

  function notificarError(error: unknown, contexto: string) {
    toast.add({
      severity: 'error',
      summary: 'Error',
      detail: error instanceof Error ? error.message : contexto,
      life: 4000,
    })
  }

  function mensajeErrorLogin(error: unknown) {
    if (error instanceof ApiError) {
      if (error.statusCode === 401 && /suspendida|inactiva/i.test(error.message)) return error.message
      if (error.statusCode === 401 || error.statusCode === 400 || error.statusCode === 404) {
        return 'El correo o la contraseña son incorrectos. Verifica tus datos e inténtalo de nuevo.'
      }
      if (error.statusCode === 429) {
        return 'Demasiados intentos de inicio de sesión. Espera un minuto e inténtalo de nuevo.'
      }
    }
    return 'No se pudo iniciar sesión. Revisa tu conexión e inténtalo de nuevo.'
  }

  async function login(email: string, password: string): Promise<boolean> {
    errorLogin.value = ''
    if (!email.trim() || !password) {
      errorLogin.value = 'Ingresa tu correo y tu contraseña para continuar.'
      toast.add({ severity: 'warn', summary: 'Faltan datos', detail: errorLogin.value, life: 3500 })
      return false
    }
    cargando.value = true
    try {
      const data = await authApi.login(email.trim(), password)
      iniciarSesion(data.access_token, data.user)
      const redirect = router.currentRoute.value.query.redirect
      const destino =
        typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
          ? redirect
          : '/'
      router.push(destino)
      return true
    } catch (error) {
      errorLogin.value = mensajeErrorLogin(error)
      toast.add({
        severity: 'error',
        summary: 'No pudimos iniciar sesión',
        detail: errorLogin.value,
        life: 4500,
      })
      return false
    } finally {
      cargando.value = false
    }
  }

  async function registro(datos: DatosRegistro): Promise<boolean> {
    cargando.value = true
    try {
      await usuariosApi.registrar(datos)
      toast.add({
        severity: 'success',
        summary: 'Cuenta creada',
        detail: 'Ya puedes iniciar sesión.',
        life: 3000,
      })
      router.push('/login')
      return true
    } catch (error) {
      notificarError(error, 'No se pudo crear la cuenta')
      return false
    } finally {
      cargando.value = false
    }
  }

  async function solicitarRecuperacion(email: string): Promise<{ ok: boolean; mensaje: string }> {
    cargando.value = true
    try {
      const data = await authApi.recuperar(email)
      toast.add({
        severity: 'success',
        summary: 'Solicitud enviada',
        detail: 'Revisa tu correo para continuar.',
        life: 4000,
      })
      return { ok: true, mensaje: data.mensaje }
    } catch (error) {
      notificarError(error, 'No se pudo enviar el enlace')
      return { ok: false, mensaje: error instanceof Error ? error.message : 'Error' }
    } finally {
      cargando.value = false
    }
  }

  async function validarTokenRestablecer(token: string): Promise<{
    valido: boolean
    motivo: 'expirado' | 'invalido' | null
  }> {
    try {
      const data = await authApi.validarTokenRestablecer(token)
      return { valido: data.valido, motivo: data.valido ? null : data.motivo }
    } catch {
      return { valido: false, motivo: 'invalido' }
    }
  }

  async function restablecerContrasena(token: string, nuevaPassword: string): Promise<boolean> {
    cargando.value = true
    try {
      const data = await authApi.restablecer(token, nuevaPassword)
      toast.add({
        severity: 'success',
        summary: 'Contraseña actualizada',
        detail: data.mensaje,
        life: 4000,
      })
      router.push('/login')
      return true
    } catch (error) {
      notificarError(error, 'No se pudo restablecer la contraseña')
      return false
    } finally {
      cargando.value = false
    }
  }

  async function actualizarMisDatos(datos: {
    nombres?: string
    apellidos?: string
    telefono?: string
  }): Promise<boolean> {
    cargando.value = true
    try {
      const usuario = await usuariosApi.actualizarPerfil(datos)
      actualizarSesionUsuario(usuario)
      toast.add({
        severity: 'success',
        summary: 'Perfil actualizado',
        detail: 'Tus datos se guardaron correctamente.',
        life: 3000,
      })
      return true
    } catch (error) {
      notificarError(error, 'No se pudieron guardar los datos')
      return false
    } finally {
      cargando.value = false
    }
  }

  return {
    cargando,
    errorLogin,
    login,
    registro,
    solicitarRecuperacion,
    validarTokenRestablecer,
    restablecerContrasena,
    actualizarMisDatos,
  }
}