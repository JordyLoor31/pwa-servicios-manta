<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import Skeleton from 'primevue/skeleton'
import InputText from 'primevue/inputtext'
import Menu from 'primevue/menu'
import Dialog from 'primevue/dialog'
import SelectButton from 'primevue/selectbutton'
import AppLayout from '../../components/layout/AppLayout.vue'
import AppPageHeader from '../../components/layout/AppPageHeader.vue'
import TecnicoDetalleDialog from '../../components/admin/TecnicoDetalleDialog.vue'
import { useUsuariosAdmin } from '../../composables/usuarios/useUsuariosAdmin'
import { useTecnicosAdmin } from '../../composables/tecnicos/useTecnicosAdmin'
import type { UsuarioLista } from '../../types/usuarios'
import type { TecnicoAdminLista } from '../../types/tecnicos'

type RolLista = UsuarioLista['rol']
type TipoUsuario = 'todos' | RolLista

const TIPOS: { label: string; valor: TipoUsuario }[] = [
  { label: 'Todos', valor: 'todos' },
  { label: 'Clientes', valor: 'cliente' },
  { label: 'Técnicos', valor: 'tecnico' },
  { label: 'Administradores', valor: 'admin' },
]

const route = useRoute()
const router = useRouter()

const {
  usuarios,
  total,
  page,
  limit,
  cargando,
  cambiandoEstado,
  usuarioActivo,
  detalleVisible,
  confirmarEstadoVisible,
  busqueda,
  rol,
  cargar,
  onPage,
  onCambioBusqueda,
  limpiarBusqueda,
  abrirVer,
  confirmarCambiarEstado,
  cambiarEstado,
} = useUsuariosAdmin()

// Los técnicos tienen su propio listado (verificación, calificación) y un detalle con certificaciones.
const {
  tecnicos,
  total: tecnicosTotal,
  page: tecnicosPage,
  limit: tecnicosLimit,
  cargando: tecnicosCargando,
  busqueda: tecnicosBusqueda,
  tecnicoActivo,
  detalle: tecnicoDetalle,
  detalleVisible: tecnicoDetalleVisible,
  cargandoDetalle: tecnicoCargandoDetalle,
  procesando: tecnicoProcesando,
  cargar: cargarTecnicos,
  onPage: tecnicosOnPage,
  onCambioBusqueda: tecnicosOnCambioBusqueda,
  limpiarBusqueda: tecnicosLimpiarBusqueda,
  abrirVer: abrirTecnico,
  verificar: verificarTecnico,
  revisarCertificacion,
  confirmarCambiarEstado: confirmarCambiarEstadoTecnico,
} = useTecnicosAdmin()

function tipoDesdeQuery(): TipoUsuario {
  const valor = route.query.tipo
  return TIPOS.some((opcion) => opcion.valor === valor) ? (valor as TipoUsuario) : 'todos'
}

const tipo = ref<TipoUsuario>(tipoDesdeQuery())
const esVistaTecnicos = computed(() => tipo.value === 'tecnico')
const textoBusqueda = ref('')

const placeholders = ref(Array.from({ length: 10 }, (_, i) => ({ id: `skeleton-${i}` })))
const menuRef = ref<InstanceType<typeof Menu> | null>(null)

const filas = computed(() => (cargando.value ? placeholders.value : usuarios.value))
const filasTecnicos = computed(() => (tecnicosCargando.value ? placeholders.value.slice(0, 6) : tecnicos.value))
const cargandoActual = computed(() => (esVistaTecnicos.value ? tecnicosCargando.value : cargando.value))

const etiquetasRol: Record<RolLista, { label: string; icono: string; severidad: string }> = {
  admin: { label: 'Administrador', icono: 'pi pi-shield', severidad: 'contrast' },
  tecnico: { label: 'Técnico', icono: 'pi pi-wrench', severidad: 'info' },
  cliente: { label: 'Cliente', icono: 'pi pi-user', severidad: 'secondary' },
}

const textoVacio = computed(() => {
  if (textoBusqueda.value) return 'No se encontraron usuarios para tu búsqueda.'
  if (tipo.value === 'cliente') return 'Aún no hay clientes registrados.'
  if (tipo.value === 'admin') return 'Aún no hay administradores registrados.'
  return 'Aún no hay usuarios registrados.'
})

function severidadEstado(estado: string) {
  if (estado === 'activo') return 'success'
  if (estado === 'suspendido') return 'danger'
  return 'secondary'
}

/** El detalle de un técnico solo necesita sus datos básicos; el perfil completo lo carga el diálogo. */
function comoTecnico(usuario: UsuarioLista): TecnicoAdminLista {
  return {
    id: usuario.id,
    nombres: usuario.nombres,
    apellidos: usuario.apellidos,
    email: usuario.email,
    telefono: usuario.telefono,
    usuario_estado: usuario.estado === 'suspendido' ? 'suspendido' : 'activo',
    fecha_registro: usuario.fecha_registro,
    verificado: false,
    fecha_verificacion: null,
    biografia: null,
    anios_experiencia: null,
    radio_cobertura_km: null,
    calificacion_promedio: 0,
    total_servicios_completados: 0,
  }
}

const opciones = computed(() => {
  const usuario = usuarioActivo.value
  if (!usuario) return []
  const suspendido = usuario.estado === 'suspendido'
  return [
    usuario.rol === 'tecnico'
      ? { label: 'Ver perfil técnico', icon: 'pi pi-id-card', command: () => abrirTecnico(comoTecnico(usuario)) }
      : { label: 'Ver', icon: 'pi pi-eye', command: () => abrirVer(usuario) },
    {
      label: suspendido ? 'Activar' : 'Suspender',
      icon: suspendido ? 'pi pi-check-circle' : 'pi pi-pause-circle',
      class: suspendido ? '' : 'text-red-500',
      command: () => confirmarCambiarEstado(usuario),
    },
  ]
})

function abrirMenu(event: Event, usuario: UsuarioLista) {
  usuarioActivo.value = usuario
  menuRef.value?.toggle(event)
}

function etiquetaFecha(fecha: string) {
  return new Date(fecha).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' })
}

function cargarActual() {
  if (esVistaTecnicos.value) {
    tecnicosBusqueda.value = textoBusqueda.value
    tecnicosPage.value = 1
    void cargarTecnicos()
  } else {
    rol.value = tipo.value === 'todos' ? null : tipo.value
    busqueda.value = textoBusqueda.value
    page.value = 1
    void cargar()
  }
}

function cambiarTipo(nuevo: TipoUsuario | null) {
  if (!nuevo || nuevo === tipo.value) return
  tipo.value = nuevo
  void router.replace({ query: { ...route.query, tipo: nuevo === 'todos' ? undefined : nuevo } })
  cargarActual()
}

function onBuscar(valor: string) {
  textoBusqueda.value = valor
  if (esVistaTecnicos.value) tecnicosOnCambioBusqueda(valor)
  else onCambioBusqueda(valor)
}

function onLimpiarBusqueda() {
  textoBusqueda.value = ''
  if (esVistaTecnicos.value) tecnicosLimpiarBusqueda()
  else limpiarBusqueda()
}

function actualizar() {
  if (esVistaTecnicos.value) void cargarTecnicos()
  else void cargar()
}

function cambiarEstadoTecnico() {
  if (tecnicoActivo.value) confirmarCambiarEstadoTecnico(tecnicoActivo.value)
}

// Si se cambió el estado o la verificación desde el detalle del técnico, refresca el listado general.
watch(tecnicoDetalleVisible, (visible) => {
  if (!visible && !esVistaTecnicos.value) void cargar()
})

onMounted(cargarActual)
</script>

<template>
  <AppLayout>
    <section class="app-page">
      <AppPageHeader
        titulo="Gestión de usuarios"
        subtitulo="Consulta clientes, técnicos y administradores; verifica perfiles técnicos y gestiona el acceso a la plataforma."
        icono="pi pi-users"
      >
        <template #acciones>
          <Button
            label="Actualizar"
            icon="pi pi-refresh"
            severity="secondary"
            variant="outlined"
            :loading="cargandoActual"
            @click="actualizar"
          />
        </template>
      </AppPageHeader>

      <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div class="-mx-1 overflow-x-auto px-1 pb-1">
          <SelectButton
            :model-value="tipo"
            :options="TIPOS"
            option-label="label"
            option-value="valor"
            :allow-empty="false"
            aria-label="Filtrar por tipo de usuario"
            class="filter-segmented"
            @update:model-value="cambiarTipo"
          />
        </div>
        <div class="relative w-full lg:max-w-sm">
          <i class="pi pi-search absolute left-3 top-1/2 z-10 -translate-y-1/2 text-sm text-muted" />
          <InputText
            :model-value="textoBusqueda"
            placeholder="Buscar por nombre, apellido o correo..."
            aria-label="Buscar usuarios"
            class="w-full !pl-9"
            @update:model-value="onBuscar(String($event ?? ''))"
          />
          <Button
            v-if="textoBusqueda"
            icon="pi pi-times"
            text
            rounded
            aria-label="Limpiar búsqueda"
            class="absolute right-1 top-1/2 z-10 -translate-y-1/2"
            @click="onLimpiarBusqueda"
          />
        </div>
      </div>

      <!-- Técnicos: verificación, calificación y certificaciones -->
      <div v-if="esVistaTecnicos" class="min-h-[40rem] surface-panel p-3 sm:p-4">
        <DataTable
          :value="filasTecnicos"
          lazy
          paginator
          :rows="tecnicosLimit"
          :first="(tecnicosPage - 1) * tecnicosLimit"
          :total-records="tecnicosTotal"
          :rows-per-page-options="[5, 10, 20]"
          :current-page-report-template="'Mostrando {first}-{last} de {totalRecords}'"
          paginator-template="FirstPageLink PrevPageLink PageLinks CurrentPageReport NextPageLink LastPageLink RowsPerPageDropdown"
          table-style="min-width: 46rem"
          class="w-full"
          @page="tecnicosOnPage"
        >
          <Column header="Nombres" class="w-1/4">
            <template #body="{ data }">
              <div v-if="tecnicosCargando" class="flex items-center gap-3">
                <Skeleton shape="circle" size="2.5rem" />
                <Skeleton width="8rem" height="0.8rem" />
              </div>
              <div v-else class="flex items-center gap-3">
                <div
                  class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pacific text-sm font-semibold text-white"
                >
                  {{ `${data.nombres?.[0] ?? ''}${data.apellidos?.[0] ?? ''}`.toUpperCase() }}
                </div>
                <span class="font-medium text-ink">{{ data.nombres }} {{ data.apellidos }}</span>
              </div>
            </template>
          </Column>
          <Column header="Correo" class="w-1/4">
            <template #body="{ data }">
              <Skeleton v-if="tecnicosCargando" width="12rem" height="0.8rem" />
              <span v-else class="text-sm text-ink">{{ data.email }}</span>
            </template>
          </Column>
          <Column header="Verificación" style="width: 10rem">
            <template #body="{ data }">
              <Skeleton v-if="tecnicosCargando" width="6rem" height="1.5rem" />
              <Tag
                v-else
                :value="data.verificado ? 'Verificado' : 'No verificado'"
                :icon="data.verificado ? 'pi pi-verified' : 'pi pi-clock'"
                :severity="data.verificado ? 'success' : 'secondary'"
              />
            </template>
          </Column>
          <Column header="Calificación" style="width: 8rem">
            <template #body="{ data }">
              <Skeleton v-if="tecnicosCargando" width="3rem" height="0.8rem" />
              <span v-else class="flex items-center gap-1.5 text-sm text-ink">
                <i class="pi pi-star-fill text-xs text-amber-500" />{{ Number(data.calificacion_promedio ?? 0).toFixed(1) }}
              </span>
            </template>
          </Column>
          <Column header="Estado" style="width: 8rem">
            <template #body="{ data }">
              <Skeleton v-if="tecnicosCargando" width="6rem" height="1.5rem" />
              <Tag v-else :value="data.usuario_estado" :severity="severidadEstado(data.usuario_estado)" />
            </template>
          </Column>
          <Column header="Acciones" style="width: 6rem" body-class="text-center">
            <template #body="{ data }">
              <Button
                v-if="!tecnicosCargando"
                v-tooltip.left="'Ver perfil técnico'"
                icon="pi pi-eye"
                text
                rounded
                aria-label="Ver perfil técnico"
                @click="abrirTecnico(data as TecnicoAdminLista)"
              />
            </template>
          </Column>
          <template #empty>
            <div class="flex flex-col items-center gap-2 py-8 text-center">
              <i class="pi pi-wrench text-3xl text-muted" />
              <p class="text-sm text-muted">
                {{ textoBusqueda ? 'No se encontraron técnicos para tu búsqueda.' : 'Aún no hay técnicos registrados.' }}
              </p>
            </div>
          </template>
        </DataTable>
      </div>

      <!-- Todos, clientes y administradores -->
      <div v-else class="min-h-[40rem] surface-panel p-3 sm:p-4">
        <DataTable
          :value="filas"
          lazy
          paginator
          :rows="limit"
          :first="(page - 1) * limit"
          :total-records="total"
          :rows-per-page-options="[5, 10, 20]"
          :current-page-report-template="'Mostrando {first}-{last} de {totalRecords}'"
          paginator-template="FirstPageLink PrevPageLink PageLinks CurrentPageReport NextPageLink LastPageLink RowsPerPageDropdown"
          table-style="min-width: 42rem"
          class="w-full"
          @page="onPage"
        >
          <Column header="Nombres" class="w-1/4">
            <template #body="{ data }">
              <div v-if="cargando" class="flex items-center gap-3">
                <Skeleton shape="circle" size="2.5rem" />
                <Skeleton width="8rem" height="0.8rem" />
              </div>
              <div v-else class="flex items-center gap-3">
                <div
                  class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pacific text-sm font-semibold text-white"
                >
                  {{ `${data.nombres?.[0] ?? ''}${data.apellidos?.[0] ?? ''}`.toUpperCase() }}
                </div>
                <span class="font-medium text-ink">{{ data.nombres }} {{ data.apellidos }}</span>
              </div>
            </template>
          </Column>
          <Column header="Correo" class="w-1/4">
            <template #body="{ data }">
              <Skeleton v-if="cargando" width="12rem" height="0.8rem" />
              <span v-else class="text-sm text-ink">{{ data.email }}</span>
            </template>
          </Column>
          <Column header="Tipo de usuario" style="width: 12rem">
            <template #body="{ data }">
              <Skeleton v-if="cargando" width="8rem" height="1.5rem" />
              <Tag
                v-else
                :value="etiquetasRol[data.rol as RolLista].label"
                :icon="etiquetasRol[data.rol as RolLista].icono"
                :severity="etiquetasRol[data.rol as RolLista].severidad"
              />
            </template>
          </Column>
          <Column header="Estado" style="width: 10rem">
            <template #body="{ data }">
              <Skeleton v-if="cargando" width="6rem" height="1.5rem" />
              <Tag v-else :value="data.estado" :severity="severidadEstado(data.estado)" />
            </template>
          </Column>
          <Column header="Acciones" style="width: 6rem" body-class="text-center">
            <template #body="{ data }">
              <Button
                v-if="!cargando"
                icon="pi pi-ellipsis-v"
                text
                rounded
                aria-label="Acciones"
                @click="abrirMenu($event, data)"
              />
            </template>
          </Column>
          <template #empty>
            <div class="flex flex-col items-center gap-2 py-8 text-center">
              <i class="pi pi-users text-3xl text-muted" />
              <p class="text-sm text-muted">{{ textoVacio }}</p>
            </div>
          </template>
        </DataTable>
      </div>

      <Menu ref="menuRef" :model="opciones" popup />

      <TecnicoDetalleDialog
        v-model:visible="tecnicoDetalleVisible"
        :tecnico="tecnicoActivo"
        :detalle="tecnicoDetalle"
        :cargando="tecnicoCargandoDetalle"
        :procesando="tecnicoProcesando"
        @verificar="verificarTecnico"
        @cambiar-estado="cambiarEstadoTecnico"
        @revisar-certificacion="revisarCertificacion"
      />

      <Dialog v-model:visible="detalleVisible" header="Detalle del usuario" modal class="w-full max-w-md">
        <div v-if="usuarioActivo" class="flex flex-col gap-4">
          <div class="flex items-center gap-4">
            <div
              class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-pacific text-lg font-semibold text-white"
            >
              {{ `${usuarioActivo.nombres?.[0] ?? ''}${usuarioActivo.apellidos?.[0] ?? ''}`.toUpperCase() }}
            </div>
            <div>
              <p class="text-lg font-semibold text-ink">
                {{ usuarioActivo.nombres }} {{ usuarioActivo.apellidos }}
              </p>
              <Tag
                :value="etiquetasRol[usuarioActivo.rol].label"
                :icon="etiquetasRol[usuarioActivo.rol].icono"
                :severity="etiquetasRol[usuarioActivo.rol].severidad"
              />
            </div>
          </div>
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt class="text-muted">Correo</dt>
            <dd class="text-ink">{{ usuarioActivo.email }}</dd>
            <dt class="text-muted">Teléfono</dt>
            <dd class="text-ink">{{ usuarioActivo.telefono || '—' }}</dd>
            <dt class="text-muted">Estado</dt>
            <dd>
              <Tag :value="usuarioActivo.estado" :severity="severidadEstado(usuarioActivo.estado)" />
            </dd>
            <dt class="text-muted">Registro</dt>
            <dd class="text-ink">{{ etiquetaFecha(usuarioActivo.fecha_registro) }}</dd>
          </dl>
        </div>
        <template #footer>
          <Button label="Cerrar" severity="secondary" @click="detalleVisible = false" />
        </template>
      </Dialog>

      <Dialog
        v-model:visible="confirmarEstadoVisible"
        :header="usuarioActivo?.estado === 'suspendido' ? 'Activar usuario' : 'Suspender usuario'"
        modal
        class="w-full max-w-sm"
      >
        <p class="text-sm text-ink">
          <template v-if="usuarioActivo?.estado === 'suspendido'">
            ¿Deseas activar la cuenta de
            <span class="font-semibold">{{ usuarioActivo?.nombres }}</span
            >?
          </template>
          <template v-else>
            ¿Deseas suspender la cuenta de
            <span class="font-semibold">{{ usuarioActivo?.nombres }}</span
            >? No podrá iniciar sesión mientras esté suspendida.
          </template>
        </p>
        <template #footer>
          <div class="flex justify-end gap-2">
            <Button label="Cancelar" severity="secondary" @click="confirmarEstadoVisible = false" />
            <Button
              :label="usuarioActivo?.estado === 'suspendido' ? 'Activar' : 'Suspender'"
              :icon="usuarioActivo?.estado === 'suspendido' ? 'pi pi-check-circle' : 'pi pi-pause-circle'"
              :severity="usuarioActivo?.estado === 'suspendido' ? 'success' : 'danger'"
              :loading="cambiandoEstado"
              @click="cambiarEstado"
            />
          </div>
        </template>
      </Dialog>
    </section>
  </AppLayout>
</template>
