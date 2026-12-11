# Suite Soulmar — Handoff & Contexto del Proyecto

Documento de continuidad para retomar el desarrollo exactamente donde quedó desde cualquier ordenador (MacBook / Mac Mini).

## 1. Resumen y URLs
- **Producción (Vercel):** https://suite-soulmar.vercel.app
- **Repositorio GitHub:** https://github.com/designwebrich-debug/suite-soulmar.git (rama `main`)
- **Base de datos en la nube:** Neon PostgreSQL (`soulmar-db`, plan gratuito `free_v3`, región `iad1`, conectado en Vercel en `Production`, `Preview` y `Development`).
- **Stack:** Next.js 16.4.6 (`cacheComponents` habilitado — **NO** usar `export const dynamic = 'force-dynamic'` en Route Handlers), React 19, TypeScript, Tailwind CSS v4, `lucide-react`, `jspdf`, `@neondatabase/serverless`.

## 2. Identidad Visual y Reglas de Diseño (Estándar Apple Silicon Valley)
- **Paleta 100% oficial Soulmar (Manual de Marca):**
  - **Primarios:**
    - **Azul Niebla:** `#8DA9C3` (RGB `141, 169, 195`) — *Confianza y acción* (botones primarios, enlaces y acentos de marca; contraste con Grafito 7.6:1).
    - **Salvia:** `#C9CAA4` (RGB `201, 202, 164`) — *Equilibrio* (superficies de apoyo, estados de calma y fondos de secciones; contraste con Grafito 11.0:1).
    - **Ámbar:** `#FFC876` (RGB `255, 200, 118`) — *Calidez* (resaltes, momentos de decisión, insignias; contraste con Grafito 12.2:1).
    - **Grafito:** `#131314` (RGB `19, 19, 20`) — *Texto y profundidad* (texto principal, fondo oscuro y logotipo; contraste con blanco 17.0:1).
    - **Perla:** `#DFDEDE` (RGB `223, 222, 222`) — *Base neutra* (fondos, tarjetas, divisores y superficies; contraste con Grafito 13.8:1).
  - **Secundarios:**
    - **Azul Eléctrico:** `#067EFC` (RGB `6, 126, 252`) — *Acción y enlaces* (enlaces, botones de acción y elementos interactivos; contraste con Grafito 4.8:1).
    - **Lavanda:** `#A78BF7` (RGB `167, 139, 247`) — *Energía digital* (campañas, contenido destacado y estados activos; contraste con Grafito 6.8:1).
    - **Lima:** `#C1FF38` (RGB `193, 255, 56`) — *Vitalidad* (acento de alto impacto, etiquetas y llamadas de atención; contraste con Grafito 15.6:1).
- **Estética obligatoria en toda la app (Modo Claro y Modo Oscuro):**
  - Contenedores `rounded-3xl`, superficies glassmorphic (`backdrop-blur-xl`), botones tipo píldora (`rounded-full`) y modales minimalistas.
  - **Prohibido usar `<select>` nativos del navegador** o `window.confirm()`: usar siempre popovers glassmorphic personalizados (como en `FichasListView`, `BibliotecaView` y `PublicacionesView`) y el modal global `requestConfirm()` (`components/ConfirmModal.tsx`) para cualquier botón de eliminar.
  - **Idioma:** Responder y diseñar toda la interfaz en **español** (zona horaria `America/Bogota`, semana lunes a domingo).

## 3. Arquitectura de Persistencia en la Nube (Cross-Browser)
- **API Endpoints:**
  - `app/api/sync/route.ts` (`GET /api/sync?since=<rev>`, `PUT /api/sync`): lee/guarda el estado compartido del equipo en la tabla `soulmar_workspace` de Neon PostgreSQL con revisiones incrementales.
  - `app/api/media/route.ts` y `app/api/media/[id]/route.ts`: sube imágenes/portadas (`POST /api/media`), deduplica por hash SHA-256 en la tabla `soulmar_media` y las sirve como `/api/media/img_<hash>` con caché inmutable.
  - `lib/cloud-db.ts` y `lib/cloud-sync.ts`: cliente Neon + auto-bootstrap de tablas + externalización automática de `data:image/...`.
- **Contexto principal (`context/soulmar-context.tsx`):**
  - Offline-first con IndexedDB + localStorage (`lib/media-storage.ts`) + sincronización automática cada 4 s y al enfocar ventana.
  - `currentUserId` es **independiente por navegador/dispositivo** (Rich Moshe y Dra. Mariana pueden estar conectados simultáneamente en navegadores distintos sin desconectarse).
  - Indicador interactivo `● En la nube` en `components/Sidebar.tsx` (clic fuerza sincronización).

## 4. Funcionalidades Clave Ya Implementadas y Verificadas
1. **Perfiles y Permisos estrictos (`Rich Moshe` y `Dra. Mariana Caicedo`):**
   - Cada perfil solo puede marcar/desmarcar tareas asignadas a sí mismo; las tareas del otro perfil son solo lectura (incluyendo bloqueo completo al abrir "Ver ficha" de tareas/fichas ajenas).
   - Al crear una "Nueva idea", aparece automáticamente en la lista de tareas del responsable asignado.
   - Al marcar/desmarcar una tarea como completada o publicada, se actualizan de inmediato las gráficas semanales (`AppleFitnessRings.tsx`) y si vuelve a pendiente reaparece en "Agenda de eventos".
2. **Fichas Editoriales (`FichasListView.tsx`, `FichaDetailView.tsx`, `CoverFloatingComments.tsx`):**
   - Filtros glassmorphic con texto blanco al seleccionar `Planificación`, `Aprobada` o `Publicada`.
   - Etiqueta `Canales duplicados (X/X)`, botón de eliminar visible en todas las fichas con `ConfirmModal`, botón `+` de portada bien espaciado, feedback intuitivo al "Guardar cambios", comentarios legibles en modo oscuro y burbujas flotantes en portada (máx. 5) con badge de no leídos.
3. **Biblioteca (`BibliotecaView.tsx`):**
   - Filtros con `z-index` corregido para flotar siempre encima de las tarjetas.
4. **Publicaciones e Informe Semanal PDF (`PublicacionesView.tsx`, `WeeklyReportExportModal.tsx`, `lib/pdf-generator.ts`):**
   - Barra de búsqueda y filtros completamente rediseñada con popovers Apple Glassmorphic (`Todos los canales` con íconos a color, `Todos los responsables` con avatares, control segmentado `Semana | Mes | Todo` y selector de fecha).
   - Selector flexible para descargar el informe PDF de **cualquier semana pasada o actual**, con vista previa Mini Bento en vivo.
   - PDF rediseñado en formato presentación **A4 horizontal estilo Apple Keynote Bento Grid** en Blanco, Negro Obsidiana y Azul Soulmar `#8DA9C4`, con 2+ páginas verificadas visualmente (portada Bento + detalle operativo paginado).
5. **Analytics de Soulmar Web (`AnalyticsView.tsx`, `app/api/analytics/route.ts`, `app/api/analytics/webhook/route.ts`, `app/api/analytics/stream/route.ts`, `lib/analytics-types.ts`):**
   - Nueva pestaña **Analytics** en el menú principal izquierdo (`Sidebar.tsx`) y acceso rápido móvil (`MobileNav.tsx`).
   - Conexión nativa y 100% segura servidor-a-servidor con `https://www.soulmar.org/api/suite-analytics` (en `Soulmar-Landing-Page`) autenticada con `SOULMAR_SUITE_ANALYTICS_SECRET` (Bearer 256-bit con `timingSafeEqual`, fail-closed, nunca expuesto al navegador y cero PII de pacientes).
   - **Sincronización en tiempo real en milisegundos:** Cada cambio en citas (`POST`/`PATCH`/`DELETE`) en `soulmar.org/admin` dispara un push webhook instantáneo (`POST /api/analytics/webhook`) que actualiza la tabla `soulmar_analytics_cache` en Neon y se transmite al instante mediante SSE (`GET /api/analytics/stream`).
   - Diseño 100% alineado a la línea gráfica Apple Design Premium de Suite Soulmar (`.card-perla`, SF Pro + Poppins, Azul Soulmar `#8DA9C4`, controles segmentados y popovers glassmorphic para estado, motivos y meses; sin bloque de Consola de Conectividad).
6. **Finanzas Inteligentes — Diezmo 10%, Vasijas y Contabilidad (`FinanzasView.tsx`, `types/soulmar.ts`, `context/soulmar-context.tsx`, `lib/cloud-sync.ts`, `app/api/sync/route.ts`):**
   - Nueva pestaña **Finanzas** en el menú principal izquierdo (`Sidebar.tsx`) y acceso rápido móvil (`MobileNav.tsx`).
   - **Conexión en vivo con Analytics:** Consume los ingresos mensuales de sesiones confirmadas en milisegundos a través de `/api/analytics` + SSE (`/api/analytics/stream`), con selector mensual estilo Apple (`‹ Mes Año ›`) para auditar cualquier mes del histórico 12M.
   - **Separación automática de Diezmo (10%):** Sobre la ganancia neta mensual (`Ingresos confirmados − Gastos operativos`), la suite separa automáticamente un **10%** fijo en la Vasija Maestra de Diezmo, con control mensual de estado (`Pendiente` / `Entregado`) y acumulado de 12 meses.
   - **Vasijas ilimitadas personalizables:** Dra. Mariana Caicedo puede crear, editar y eliminar tantas Vasijas como desee, asignando nombre, descripción, porcentaje (`%` del neto mensual), color personalizado (paleta Soulmar o selector HEX libre) e ícono, validando en vivo que `10% Diezmo + Σ Vasijas ≤ 100%` y calculando automáticamente el saldo libre sin asignar hasta el peso exacto (COP).
   - **Contabilidad inteligente y gastos operativos:** Libro contable mensual por categorías (`Software y Herramientas`, `Publicidad y Marketing`, `Impuestos y Legal`, `Operación y Honorarios`, `Educación y Formación`, `Otros`), soporte de gastos recurrentes con replicación en 1 clic, barra visual de distribución del 100%, conciliación exacta de P&G, exportación CSV compatible con Excel (UTF-8 BOM) y sincronización automática en Neon PostgreSQL (`soulmar_workspace`).

## 5. Flujo de Trabajo y Despliegue
- Verificar TypeScript antes de desplegar: `npx tsc --noEmit`
- Despliegue a producción: `npx vercel --prod --yes` (o `vercel --prod --yes`).
- Para desarrollo local con la base en la nube: `npx vercel env pull .env.local` y luego `npm run dev`.
