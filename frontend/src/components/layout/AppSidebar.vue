<script setup lang="ts">
import { computed, reactive } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Badge from 'primevue/badge'
import Button from 'primevue/button'
import AppInstallPrompt from './AppInstallPrompt.vue'
import { useAuthz } from '../../composables/auth/useAuthz'
import { usarNotificaciones } from '../../composables/notificaciones/useNotificaciones'

const props = withDefaults(
  defineProps<{
    colapsado?: boolean
    movil?: boolean
  }>(),
  { colapsado: false, movil: false },
)

const emit = defineEmits<{
  navegar: []
  alternarColapso: []
}>()

interface ItemMenu {
  label: string
  icon: string
  ruta: string
  badge?: number
}

interface GrupoMenu {
  id: string
  label: string
  items: ItemMenu[]
}

const route = useRoute()
const { hasAnyRole } = useAuthz()
const { solicitudesNuevas } = usarNotificaciones()

const gruposAbiertos = reactive<Record<string, boolean>>({})

const grupos = computed<GrupoMenu[]>(() => {
  const lista: GrupoMenu[] = []

  const principal: ItemMenu[] = [{ label: 'Inicio', icon: 'pi pi-home', ruta: '/' }]
  if (hasAnyRole('cliente')) {
    principal.push({ label: 'Mis solicitudes', icon: 'pi pi-list-check', ruta: '/solicitudes' })
    principal.push({ label: 'Técnicos', icon: 'pi pi-users', ruta: '/directorio' })
  }
  if (hasAnyRole('tecnico')) {
    principal.push({
      label: 'Solicitudes recibidas',
      icon: 'pi pi-inbox',
      ruta: '/solicitudes/recibidas',
      badge: solicitudesNuevas.value,
    })
  }
  lista.push({ id: 'principal', label: 'Principal', items: principal })

  if (hasAnyRole('tecnico')) {
    lista.push({
      id: 'trabajo',
      label: 'Mi trabajo',
      items: [
        { label: 'Perfil técnico', icon: 'pi pi-briefcase', ruta: '/perfil' },
        { label: 'Mi disponibilidad', icon: 'pi pi-clock', ruta: '/disponibilidad' },
        { label: 'Mis certificaciones', icon: 'pi pi-id-card', ruta: '/certificaciones' },
      ],
    })
  }

  if (hasAnyRole('admin')) {
    lista.push({
      id: 'admin',
      label: 'Administración',
      items: [
        { label: 'Categorías', icon: 'pi pi-tags', ruta: '/categorias' },
        { label: 'Usuarios', icon: 'pi pi-users', ruta: '/usuarios' },
        { label: 'Inasistencias', icon: 'pi pi-exclamation-triangle', ruta: '/admin/inasistencias' },
        { label: 'Reportes', icon: 'pi pi-chart-bar', ruta: '/reportes' },
      ],
    })
  }

  if (hasAnyRole('cliente', 'tecnico', 'admin')) {
    lista.push({
      id: 'cuenta',
      label: 'Cuenta',
      items: [
        { label: 'Mi cuenta', icon: 'pi pi-user', ruta: '/cuenta' },
        { label: 'Mis direcciones', icon: 'pi pi-map-marker', ruta: '/direcciones' },
      ],
    })
  }

  return lista
})

const rutaActiva = computed(() => {
  const actual = route.path
  const rutas = grupos.value.flatMap((grupo) => grupo.items.map((item) => item.ruta))
  if (rutas.includes(actual)) return actual
  return (
    rutas
      .filter((ruta) => ruta !== '/' && actual.startsWith(`${ruta}/`))
      .sort((a, b) => b.length - a.length)[0] ?? ''
  )
})

const compacto = computed(() => props.colapsado && !props.movil)

function grupoAbierto(id: string) {
  return gruposAbiertos[id] !== false
}

function alternarGrupo(id: string) {
  gruposAbiertos[id] = !grupoAbierto(id)
}

function etiquetaAccesible(item: ItemMenu) {
  if (!compacto.value || !item.badge) return item.label
  const cantidad = item.badge === 1 ? '1 notificación nueva' : `${item.badge} notificaciones nuevas`
  return `${item.label}, ${cantidad}`
}
</script>

<template>
  <div class="flex h-full flex-col">
    <div
      class="flex h-16 shrink-0 items-center gap-2.5 px-4"
      :class="compacto ? 'justify-center px-0' : ''"
    >
      <RouterLink to="/" class="flex min-w-0 items-center gap-2.5" @click="emit('navegar')">
        <img src="/logo-camello.webp" alt="" width="32" height="32" class="h-8 w-8 shrink-0 rounded-lg" />
        <span v-if="!compacto" class="truncate text-[1.05rem] font-bold tracking-tight text-ink">
          CamelloApp
        </span>
      </RouterLink>
      <Button
        v-if="movil"
        icon="pi pi-times"
        text
        rounded
        severity="secondary"
        aria-label="Cerrar menú"
        class="ml-auto"
        @click="emit('navegar')"
      />
    </div>

    <nav class="flex-1 overflow-y-auto px-3 pb-4 pt-2" aria-label="Navegación principal">
      <div v-for="grupo in grupos" :key="grupo.id" class="mb-4 last:mb-0">
        <button
          v-if="!compacto"
          type="button"
          class="sidebar-group-title"
          :aria-expanded="grupoAbierto(grupo.id)"
          @click="alternarGrupo(grupo.id)"
        >
          <span>{{ grupo.label }}</span>
          <i
            class="pi pi-chevron-down text-[0.6rem] transition-transform duration-200"
            :class="{ '-rotate-90': !grupoAbierto(grupo.id) }"
          />
        </button>
        <div v-else class="mx-auto mb-2 h-px w-6 bg-[var(--p-content-border-color)] first:hidden" />

        <ul v-show="compacto || grupoAbierto(grupo.id)" class="flex flex-col gap-0.5">
          <li v-for="item in grupo.items" :key="item.ruta">
            <RouterLink
              v-tooltip.right="compacto ? item.label : undefined"
              :to="item.ruta"
              class="sidebar-link"
              :class="{ 'sidebar-link--active': rutaActiva === item.ruta, 'justify-center': compacto }"
              :aria-current="rutaActiva === item.ruta ? 'page' : undefined"
              :aria-label="compacto ? etiquetaAccesible(item) : undefined"
              @click="emit('navegar')"
            >
              <span class="relative flex">
                <i :class="item.icon" class="sidebar-link-icon" />
                <span
                  v-if="compacto && item.badge"
                  class="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-red-600"
                />
              </span>
              <span v-if="!compacto" class="flex-1 truncate">{{ item.label }}</span>
              <Badge
                v-if="!compacto && item.badge"
                :value="item.badge > 9 ? '9+' : item.badge"
                severity="danger"
                size="small"
              />
            </RouterLink>
          </li>
        </ul>
      </div>
    </nav>

    <div class="shrink-0 border-t border-[var(--p-content-border-color)] p-3">
      <AppInstallPrompt v-if="!compacto" class="mb-3" />
      <Button
        v-if="!movil"
        v-tooltip.right="compacto ? 'Expandir menú' : undefined"
        :icon="compacto ? 'pi pi-angle-double-right' : 'pi pi-angle-double-left'"
        :label="compacto ? undefined : 'Contraer menú'"
        :aria-label="compacto ? 'Expandir menú' : 'Contraer menú'"
        text
        severity="secondary"
        size="small"
        class="min-h-11 min-w-11 w-full !justify-start"
        :class="{ '!justify-center': compacto }"
        @click="emit('alternarColapso')"
      />
    </div>
  </div>
</template>
