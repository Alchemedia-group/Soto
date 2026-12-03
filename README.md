# Soto Instalaciones Integrales — gestión

Web app instalable (PWA) para gestionar **clientes, presupuestos y facturas**, pensada para usar desde el móvil.

## Arrancar

```bash
npm install
cp .env.example .env.local   # opcional: claves de la base de datos compartida (Supabase)
npm run dev                  # http://localhost:3000
```

## Qué hay

- Clientes (ficha, historial de documentos), presupuestos y facturas con IVA por línea e IRPF opcional.
- Numeración correlativa por año (`P-2026-0001`, `F-2026-0001`); las facturas emitidas no se pueden borrar.
- Presupuesto → factura en un toque; estados; facturas vencidas; panel con pendiente de cobro.
- **Descargar PDF** (archivo real, con tu logo) y **Compartir PDF** desde el móvil (WhatsApp, correo…), además de la vista previa / imprimir. Generador en `lib/pdf.ts`.
- PDF/Imprimir con diseño de marca (presupuesto con firma de aceptación, factura con datos de pago), y envío por WhatsApp / email.
- Recordatorios de pago por email o WhatsApp (abren tu app de correo/WhatsApp con el texto preparado y guardan la fecha del último recordatorio). No se envían desde un servidor.
- **Aceptación por enlace**: en un presupuesto, "Crear enlace de aceptación" genera un enlace secreto; el cliente lo abre en su móvil (sin cuenta), ve el presupuesto y pulsa Aceptar o Rechazar. El estado se actualiza solo en todos tus dispositivos, con aviso en la app, nombre, fecha y comentario del cliente. El enlace también va en el PDF y en los mensajes de WhatsApp/email. Se puede desactivar en cualquier momento. Necesita que la app esté publicada en internet (define `NEXT_PUBLIC_APP_URL`). Detalles de seguridad en `supabase/migrations/20261107_quote_acceptance_links.sql`.
- Presupuesto aceptado → "Crear factura" (banner en el presupuesto y en Inicio); la factura copia conceptos, IVA y cliente y queda enlazada.
- Instalable en el móvil (Añadir a pantalla de inicio).
- Modo claro / oscuro / automático (Ajustes → Apariencia; se guarda en cada dispositivo).
- Bizum e IBAN como formas de pago en facturas y recordatorios.

## Catálogo de servicios y productos

Guarda tus servicios con precio e IVA (Ajustes → Catálogo, o el botón "Guardar en el catálogo" en cualquier línea de un
presupuesto/factura). Al escribir en una línea aparecen sugerencias; al elegir una se rellenan precio e IVA y solo hay que
poner la cantidad.

**Cambiar un precio cuando quieras:** el catálogo se edita en cualquier momento y solo afecta a lo nuevo. Desde el propio
artículo, "Revisar y aplicar el precio actual" muestra los borradores y presupuestos sin responder que aún llevan el precio
antiguo, y lo aplica a los que marques. Las facturas emitidas y los presupuestos ya respondidos nunca se tocan.

## Datos compartidos entre móvil y ordenador

Los datos viven en Supabase (proyecto `soto-instalaciones`, esquema en `supabase/migrations/`) y se sincronizan al editar,
al volver a abrir la app y en tiempo real. Cada cambio se guarda primero en el dispositivo, así que funciona sin conexión y
se sube al recuperarla. Hace falta iniciar sesión (email + contraseña); cada cuenta solo ve sus datos.

Configura `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env.local` (ver `.env.example`).
Sin ellas la app funciona en modo local.

En el panel de Supabase (Authentication → Sign In / Providers → Email) decide si exiges confirmar el email al registrarte y,
cuando hayas creado tu cuenta, desactiva los registros nuevos ("Allow new users to sign up").

## Traducción automática de documentos

Los conceptos y las notas de un presupuesto o factura se escriben una sola vez, en castellano, y se traducen solos al idioma elegido con DeepL (`app/api/translate/route.ts`). La clave nunca llega al navegador y solo el propietario con sesión iniciada puede usar la ruta.

- Variable de entorno en Vercel: `DEEPL_API_KEY` (clave de DeepL API Free, termina en `:fx`; con una clave de pago usa el servidor de pago solo). Tras añadirla hay que volver a desplegar.
- Sin la clave, la app sigue funcionando: avisa de que la traducción automática no está activada y deja escribir la traducción a mano.
- Lo que el propietario corrige a mano nunca se sobrescribe (`Line.trSrc` / `Doc.notesTrSrc` marcan las traducciones automáticas).

## Limitaciones actuales

- Si dos dispositivos crean un documento sin conexión a la vez pueden repetir el número (p. ej. dos `F-2026-0005`); revísalo si pasa.
- Las facturas no cumplen aún Verifactu / factura electrónica; revisar con el gestor antes de usar en producción.

## Estructura

`lib/store.ts` datos · `lib/sync.ts` sincronización con Supabase · `lib/catalog.ts` sugerencias ·
`app/documentos/[id]` editor.
