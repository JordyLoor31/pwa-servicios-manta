<script setup lang="ts">
import Card from 'primevue/card'
import { RouterLink } from 'vue-router'
</script>

<template>
  <div class="auth-page min-h-screen p-4 py-8">
    <div class="mx-auto w-full max-w-4xl">
      <Card class="auth-card">
        <template #header>
          <div class="auth-brand">
            <img src="/logo-camello.webp" alt="CamelloApp" width="52" height="52" class="auth-logo" />
            <span class="auth-brand-name">CamelloApp</span>
          </div>
        </template>
        <template #title>Aviso de privacidad</template>
        <template #subtitle>Información sobre los datos que utiliza CamelloApp.</template>
        <template #content>
          <div class="flex flex-col gap-6 text-sm leading-6 text-ink">
            <section>
              <h2 class="text-base font-semibold">Responsable</h2>
              <ul class="mt-2 list-disc space-y-1 pl-5">
                <li>
                  CamelloApp es un proyecto académico de titulación de la Universidad Laica Eloy
                  Alfaro de Manabí (ULEAM), desarrollado por Jordy Lenin Loor Vera.
                </li>
                <li>Contacto: loorjordy62@gmail.com.</li>
              </ul>
            </section>

            <section>
              <h2 class="text-base font-semibold">Datos utilizados</h2>
              <ul class="mt-2 list-disc space-y-1 pl-5">
                <li>Nombres, apellidos, correo y teléfono (opcional).</li>
                <li>Foto de perfil cuando se inicia sesión con Google.</li>
                <li>Direcciones, referencias y coordenadas.</li>
                <li>
                  Para técnicos: perfil profesional, tarifas, disponibilidad y enlaces a documentos
                  de certificación; la aplicación registra el enlace, no carga el archivo.
                </li>
                <li>Solicitudes, postulaciones, calificaciones con comentario y reportes de inasistencia.</li>
                <li>Suscripción de notificaciones push del dispositivo.</li>
              </ul>
            </section>

            <section>
              <h2 class="text-base font-semibold">Finalidades</h2>
              <ul class="mt-2 list-disc space-y-1 pl-5">
                <li>Crear y administrar la cuenta, y conectar clientes con técnicos.</li>
                <li>Enviar notificaciones y recuperar la contraseña.</li>
                <li>Verificar técnicos y mostrar su reputación.</li>
                <li>No se venden los datos ni se usan para publicidad.</li>
              </ul>
            </section>

            <section>
              <h2 class="text-base font-semibold">Visibilidad</h2>
              <ul class="mt-2 list-disc space-y-1 pl-5">
                <li>
                  El directorio público muestra identificador, nombre y apellidos del técnico; la
                  búsqueda pública también puede mostrar foto, experiencia, cobertura, categorías,
                  tarifa mínima, promedio y distancia calculada.
                </li>
                <li>
                  El perfil público muestra identificador, nombre, foto, biografía, experiencia,
                  cobertura, verificación, promedio, servicios completados e inasistencias
                  confirmadas; también categorías, tarifas y calificaciones.
                </li>
                <li>
                  Solo se muestran certificaciones aprobadas, con tipo, estado y fecha de revisión;
                  el enlace al documento no forma parte del perfil público.
                </li>
                <li>
                  Las rutas públicas de disponibilidad también pueden devolver el identificador del
                  técnico y sus franjas de días y horas.
                </li>
                <li>
                  En las calificaciones públicas se muestran comentario, puntuación, fecha y el
                  primer nombre del cliente con la inicial de su apellido.
                </li>
                <li>
                  Clientes y técnicos que pueden acceder a una solicitud ven su descripción,
                  dirección y coordenadas, fechas y horarios, estado, categorías, motivos de rechazo
                  y datos del reporte de inasistencia. La respuesta incluye el identificador y nombre
                  completo del cliente, y los del técnico asignado; no incluye su correo ni teléfono.
                </li>
                <li>
                  Los técnicos ven sus solicitudes asignadas y, en la lista de recibidas, las
                  solicitudes sin asignar de sus categorías. El endpoint de detalle también permite
                  a cualquier técnico autenticado consultar una solicitud sin asignar si conoce su
                  identificador.
                </li>
                <li>
                  El cliente ve las postulaciones de su solicitud, incluidos nombre, foto, perfil y
                  propuesta económica del técnico, su mensaje y distancia calculada. La respuesta
                  incluye además las coordenadas de la solicitud y de la dirección principal del
                  técnico.
                </li>
              </ul>
            </section>

            <section>
              <h2 class="text-base font-semibold">Terceros</h2>
              <ul class="mt-2 list-disc space-y-1 pl-5">
                <li>Google procesa el inicio de sesión y los datos de perfil que devuelve.</li>
                <li>Gmail envía los mensajes de recuperación de contraseña.</li>
                <li>
                  OpenStreetMap/Nominatim recibe el texto buscado y, para búsqueda inversa, las
                  coordenadas; los servidores de mapas reciben solicitudes de teselas.
                </li>
                <li>
                  El proveedor push asociado al navegador recibe las notificaciones dirigidas a la
                  suscripción del dispositivo.
                </li>
                <li>
                  Los proveedores de alojamiento de la aplicación y de la base de datos procesan
                  los datos necesarios para operar. El código no fija sus nombres; dependen de la
                  configuración del despliegue.
                </li>
              </ul>
            </section>

            <section>
              <h2 class="text-base font-semibold">Conservación</h2>
              <ul class="mt-2 list-disc space-y-1 pl-5">
                <li>Los datos se conservan mientras exista la cuenta.</li>
                <li>La aplicación todavía no tiene eliminación automática de cuentas o datos por antigüedad.</li>
              </ul>
            </section>

            <section>
              <h2 class="text-base font-semibold">Derechos y solicitudes</h2>
              <ul class="mt-2 list-disc space-y-1 pl-5">
                <li>
                  En <strong>Mi cuenta</strong> se pueden consultar y corregir nombres, apellidos y
                  teléfono; en <strong>Mis direcciones</strong> se pueden editar o eliminar
                  direcciones.
                </li>
                <li>
                  Para acceder a otros datos, solicitar la eliminación de la cuenta u oponerse a un
                  tratamiento, escribe a loorjordy62@gmail.com.
                </li>
              </ul>
            </section>

            <section>
              <h2 class="text-base font-semibold">Seguridad</h2>
              <ul class="mt-2 list-disc space-y-1 pl-5">
                <li>Las contraseñas se almacenan con hash bcrypt.</li>
                <li>El enlace de recuperación vence en cinco minutos.</li>
                <li>
                  El token de sesión vence por defecto a las 24 horas y el frontend limpia la sesión
                  local a las 24 horas; la configuración del servidor puede cambiar la vigencia del
                  token.
                </li>
              </ul>
            </section>

            <RouterLink
              to="/"
              class="font-medium text-pacific-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pacific-600 dark:text-pacific-300"
            >
              Volver a CamelloApp
            </RouterLink>
          </div>
        </template>
      </Card>
    </div>
  </div>
</template>
