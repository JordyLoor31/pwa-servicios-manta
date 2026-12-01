<script setup lang="ts">
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'
import { ETIQUETAS_ESTADO, SEVERIDAD_ESTADO } from '../../composables/certificaciones/useCertificaciones'
import type { DetalleTecnico, TecnicoAdminLista } from '../../types/tecnicos'
import type { EstadoCertificacion } from '../../types/certificaciones'

defineProps<{
  tecnico: TecnicoAdminLista | null
  detalle: DetalleTecnico | null
  cargando: boolean
  procesando: boolean
}>()

const emit = defineEmits<{
  verificar: []
  'cambiar-estado': []
  'revisar-certificacion': [certificacionId: string, estado: EstadoCertificacion]
}>()

const visible = defineModel<boolean>('visible', { required: true })

function severidadEstado(estado: string) {
  if (estado === 'activo') return 'success'
  if (estado === 'suspendido') return 'danger'
  return 'secondary'
}
</script>

<template>
  <Dialog v-model:visible="visible" header="Detalle del técnico" modal class="w-full max-w-2xl">
    <div v-if="cargando" class="flex flex-col gap-4">
      <Skeleton width="60%" height="1.5rem" />
      <Skeleton width="100%" height="1rem" />
      <Skeleton width="80%" height="1rem" />
    </div>
    <div v-else-if="detalle" class="flex flex-col gap-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-4">
          <div
            class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-pacific text-lg font-semibold text-white"
          >
            {{ `${tecnico?.nombres?.[0] ?? ''}${tecnico?.apellidos?.[0] ?? ''}`.toUpperCase() }}
          </div>
          <div>
            <p class="text-lg font-semibold text-ink">
              {{ tecnico?.nombres }} {{ tecnico?.apellidos }}
            </p>
            <p class="text-sm text-muted">{{ tecnico?.email }}</p>
          </div>
        </div>
        <div class="flex flex-col items-end gap-2">
          <Tag
            :value="tecnico?.usuario_estado"
            :severity="severidadEstado(tecnico?.usuario_estado ?? '')"
          />
          <Button
            :label="tecnico?.usuario_estado === 'suspendido' ? 'Activar' : 'Suspender'"
            :icon="tecnico?.usuario_estado === 'suspendido' ? 'pi pi-check-circle' : 'pi pi-pause-circle'"
            :severity="tecnico?.usuario_estado === 'suspendido' ? 'success' : 'danger'"
            size="small"
            variant="outlined"
            :loading="procesando"
            @click="emit('cambiar-estado')"
          />
        </div>
      </div>

      <div>
        <div class="mb-2 flex items-center justify-between gap-2">
          <h3 class="text-sm font-semibold uppercase tracking-wide text-muted">Perfil</h3>
          <div class="flex items-center gap-2">
            <Tag
              :value="detalle.perfil.verificado ? 'Verificado' : 'No verificado'"
              :icon="detalle.perfil.verificado ? 'pi pi-shield' : 'pi pi-shield-plus'"
              :severity="detalle.perfil.verificado ? 'success' : 'secondary'"
            />
            <Button
              :label="detalle.perfil.verificado ? 'Quitar verificación' : 'Verificar'"
              icon="pi pi-shield"
              size="small"
              :severity="detalle.perfil.verificado ? 'secondary' : 'success'"
              variant="outlined"
              :loading="procesando"
              @click="emit('verificar')"
            />
          </div>
        </div>
        <dl class="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div class="rounded-xl bg-[var(--p-surface-100)] p-3 dark:bg-[var(--p-surface-800)]">
            <dt class="text-xs text-muted">Biografía</dt>
            <dd class="mt-1 text-ink">{{ detalle.perfil.biografia || '—' }}</dd>
          </div>
          <div class="rounded-xl bg-[var(--p-surface-100)] p-3 dark:bg-[var(--p-surface-800)]">
            <dt class="text-xs text-muted">Años de experiencia</dt>
            <dd class="mt-1 text-ink">{{ detalle.perfil.anios_experiencia ?? '—' }}</dd>
          </div>
          <div class="rounded-xl bg-[var(--p-surface-100)] p-3 dark:bg-[var(--p-surface-800)]">
            <dt class="text-xs text-muted">Radio de cobertura</dt>
            <dd class="mt-1 text-ink">
              {{ detalle.perfil.radio_cobertura_km != null ? `${detalle.perfil.radio_cobertura_km} km` : '—' }}
            </dd>
          </div>
          <div class="rounded-xl bg-[var(--p-surface-100)] p-3 dark:bg-[var(--p-surface-800)]">
            <dt class="text-xs text-muted">Servicios completados</dt>
            <dd class="mt-1 text-ink">{{ detalle.perfil.total_servicios_completados }}</dd>
          </div>
        </dl>
      </div>

      <div>
        <h3 class="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Categorías</h3>
        <div v-if="detalle.categorias.length" class="flex flex-wrap gap-2">
          <Tag v-for="cat in detalle.categorias" :key="cat.id" :value="cat.nombre" severity="info" />
        </div>
        <p v-else class="text-sm text-muted">Sin categorías asignadas.</p>
      </div>

      <div>
        <h3 class="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Certificaciones</h3>
        <div v-if="detalle.certificaciones.length" class="flex flex-col gap-2">
          <div
            v-for="cert in detalle.certificaciones"
            :key="cert.id"
            class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--p-content-border-color)] bg-[var(--p-surface-50)] p-3 dark:bg-[var(--p-surface-800)]"
          >
            <div class="min-w-0">
              <p class="font-medium text-ink">{{ cert.tipo_documento }}</p>
              <a
                :href="cert.url_documento"
                target="_blank"
                rel="noopener"
                class="mt-0.5 flex items-center gap-1 truncate text-xs text-pacific hover:underline"
              >
                <i class="pi pi-external-link" />{{ cert.url_documento }}
              </a>
            </div>
            <div class="flex items-center gap-2">
              <Tag
                :value="ETIQUETAS_ESTADO[cert.estado]"
                :severity="SEVERIDAD_ESTADO[cert.estado]"
              />
              <template v-if="cert.estado === 'pendiente'">
                <Button
                  icon="pi pi-check"
                  size="small"
                  :disabled="procesando"
                  aria-label="Aprobar certificación"
                  @click="emit('revisar-certificacion', cert.id, 'aprobada')"
                />
                <Button
                  icon="pi pi-times"
                  size="small"
                  severity="danger"
                  :disabled="procesando"
                  aria-label="Rechazar certificación"
                  @click="emit('revisar-certificacion', cert.id, 'rechazada')"
                />
              </template>
            </div>
          </div>
        </div>
        <p v-else class="text-sm text-muted">Sin certificaciones registradas.</p>
      </div>
    </div>
    <template #footer>
      <Button label="Cerrar" severity="secondary" @click="visible = false" />
    </template>
  </Dialog>
</template>
