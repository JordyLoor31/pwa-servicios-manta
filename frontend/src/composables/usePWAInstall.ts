import { computed, ref } from 'vue'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type PlataformaInstalacion = 'ios' | 'android' | 'escritorio'

function detectarPlataforma(): PlataformaInstalacion {
  if (typeof navigator === 'undefined') return 'escritorio'
  const agente = navigator.userAgent
  if (/iPad|iPhone|iPod/.test(agente)) return 'ios'
  // iPadOS se identifica como Mac de escritorio, pero tiene pantalla táctil.
  if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return 'ios'
  if (/Android/i.test(agente)) return 'android'
  return 'escritorio'
}

function estaInstalado(): boolean {
  if (typeof window === 'undefined') return false
  if ((navigator as Navigator & { standalone?: boolean }).standalone) return true
  return window.matchMedia?.('(display-mode: standalone)').matches ?? false
}

// Estado compartido por toda la app: el evento `beforeinstallprompt` se dispara una sola vez
// y suele llegar antes de que se monten los componentes, así que se escucha al importar el módulo.
const plataforma = detectarPlataforma()
const instalado = ref(estaInstalado())
const promptNativo = ref<BeforeInstallPromptEvent | null>(null)
const instruccionesVisible = ref(false)
const plataformaInstrucciones = ref<PlataformaInstalacion>(plataforma)

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault()
    promptNativo.value = evento as BeforeInstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    promptNativo.value = null
    instalado.value = true
  })
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', () => {
    instalado.value = estaInstalado()
  })
}

/** Se ofrece instalar en móviles (Android e iOS) y en cualquier navegador que lo permita de forma nativa. */
const canInstall = computed(
  () => !instalado.value && (promptNativo.value !== null || plataforma !== 'escritorio'),
)

function mostrarInstrucciones(destino: PlataformaInstalacion = plataforma) {
  plataformaInstrucciones.value = destino
  instruccionesVisible.value = true
}

async function promptInstall() {
  const evento = promptNativo.value
  if (!evento) {
    // iOS no tiene instalación automática y algunos navegadores Android tampoco: se explican los pasos.
    mostrarInstrucciones()
    return
  }
  await evento.prompt()
  const eleccion = await evento.userChoice
  promptNativo.value = null
  if (eleccion.outcome === 'accepted') instalado.value = true
}

export function usePWAInstall() {
  return {
    canInstall,
    instalado,
    plataforma,
    isIOS: plataforma === 'ios',
    tienePromptNativo: computed(() => promptNativo.value !== null),
    instruccionesVisible,
    plataformaInstrucciones,
    promptInstall,
    mostrarInstrucciones,
  }
}
