import { createApp } from 'vue'
import PrimeVue from 'primevue/config'
import ToastService from 'primevue/toastservice'
import Tooltip from 'primevue/tooltip'
import 'primeicons/primeicons.css'
import router from './router'
import { MantaPreset } from './theme/preset'
import './style.css'
import App from './App.vue'
// Se importa temprano para no perder el evento `beforeinstallprompt` del navegador.
import './composables/usePWAInstall'

if (localStorage.getItem('theme') === 'dark') {
  document.documentElement.classList.add('dark')
}

const app = createApp(App)

const primeuiLicense = import.meta.env.VITE_PRIMEUI_LICENSE?.trim()

app.use(router)
app.use(PrimeVue, {
  license: primeuiLicense,
  theme: {
    preset: MantaPreset,
    options: {
      darkModeSelector: '.dark',
    },
  },
})
app.use(ToastService)
app.directive('tooltip', Tooltip)

app.mount('#app')