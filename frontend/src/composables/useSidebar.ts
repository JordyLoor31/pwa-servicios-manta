import { ref } from 'vue'

const CLAVE = 'sidebar_colapsado'

function leerInicial() {
  try {
    return localStorage.getItem(CLAVE) === '1'
  } catch {
    return false
  }
}

const colapsado = ref(leerInicial())
const menuMovilVisible = ref(false)

function alternarColapso() {
  colapsado.value = !colapsado.value
  try {
    localStorage.setItem(CLAVE, colapsado.value ? '1' : '0')
  } catch {
    /* sin persistencia si localStorage no está disponible */
  }
}

export function useSidebar() {
  return {
    colapsado,
    menuMovilVisible,
    alternarColapso,
    abrirMenuMovil: () => (menuMovilVisible.value = true),
    cerrarMenuMovil: () => (menuMovilVisible.value = false),
  }
}
