import { cerrarSesion } from '../composables/auth/useAuthz'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

interface ApiErrorBody {
  message?: string | string[]
  statusCode?: number
}

export class ApiError extends Error {
  statusCode: number

  constructor(statusCode: number, message: string) {
    super(message)
    this.statusCode = statusCode
  }
}

type OyenteMutacion = (path: string) => void
const oyentesMutacion = new Set<OyenteMutacion>()

/** Notifica cada escritura exitosa (POST/PUT/PATCH/DELETE) para invalidar cachés del cliente. */
export function alMutarApi(oyente: OyenteMutacion) {
  oyentesMutacion.add(oyente)
  return () => oyentesMutacion.delete(oyente)
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('access_token')
  const headers = new Headers(options.headers)
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  })

  const body = (await response.json().catch(() => null)) as (T & ApiErrorBody) | null

  if (!response.ok) {
    const message = Array.isArray(body?.message)
      ? body.message.join(', ')
      : body?.message ?? 'Error inesperado'

    // Un 401 en /auth/* (p. ej. credenciales incorrectas) no es una sesión expirada:
    // se devuelve el error a la pantalla en lugar de recargar hacia /login.
    if (response.status === 401 && !path.startsWith('/auth/')) {
      cerrarSesion()
      sessionStorage.setItem('sesion_expirada', '1')
      window.location.href = '/login'
      throw new ApiError(response.status, message)
    }

    throw new ApiError(response.status, message)
  }

  if (options.method && options.method !== 'GET') {
    oyentesMutacion.forEach((oyente) => oyente(path))
  }

  return body as T
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, data: unknown, headers?: HeadersInit) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(data), headers }),
  put: <T>(path: string, data: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(data) }),
  patch: <T>(path: string, data: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}