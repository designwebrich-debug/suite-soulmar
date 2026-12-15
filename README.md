# Suite Soulmar · Centro Operativo Privado

Centro operativo, editorial, clínico y financiero privado de **Soulmar** (psicología clínica virtual en Colombia, manejo de datos bajo **Ley 1581 de 2012**), usado exclusivamente por 2 cuentas autorizadas.

---

## 1. Identidad y Criterios Visuales

- **Marca:** Soulmar ([soulmar.org](https://www.soulmar.org/))
- **Idioma de interfaz:** Español de Colombia (`es-CO`).
- **Zona horaria operativa:** `America/Bogota` (UTC-5).
- **Semana operativa:** Lunes a domingo.
- **Tipografía:** `-apple-system, BlinkMacSystemFont` + **Inter** y **Poppins** auto-alojadas como `.woff2` vía `next/font/google` (licencia abierta SIL OFL; sin binarios propietarios de Apple).
- **Paleta oficial Soulmar:**
  - **Primarios:** Azul Niebla (`#8DA9C3`), Salvia (`#C9CAA4`), Ámbar (`#FFC876`), Grafito (`#131314`), Perla (`#DFDEDE`).
  - **Secundarios:** Azul Eléctrico (`#067EFC`), Lavanda (`#A78BF7`), Lima (`#C1FF38`).

---

## 2. Arquitectura de Seguridad (Fase 1)

1. **Autenticación real (sin cambio de perfil en cliente):**
   - Solo existen 2 cuentas fundadoras autorizadas: **Rich Moshé** (`designwebrich@gmail.com`) y **Dra. Mariana Caicedo** (`Soulmar.org@gmail.com`). No hay registro público.
   - Contraseñas verificadas en servidor con `crypto.scrypt` (`N=16384, r=8, p=1`, comparación en tiempo constante `timingSafeEqual` y mitigación contra enumeración de correos).
   - Cookie de sesión `soulmar_session` firmada con HMAC-SHA256 (`HttpOnly`, `Secure` en producción, `SameSite=Lax`, revocable en `soulmar_sessions` en Neon PostgreSQL).
   - Rotación de contraseña desde «Mi Perfil → Contraseña» (`POST /api/auth/change-password`) con revocación de sesiones previas.
2. **Next.js 16 `proxy.ts`:**
   - Protege todos los endpoints `/api/*` exigiendo sesión firmada vigente, exceptuando `/api/auth/login`, `/api/auth/logout`, `/api/auth/session` y el webhook `POST /api/analytics/webhook` (autenticado con Bearer 256-bit y `timingSafeEqual`).
   - Sanitiza cabeceras de identidad en cada solicitud para evitar suplantación desde el cliente.
3. **Permisos aplicados en servidor (`lib/server-permissions.ts`):**
   - `PUT /api/sync` valida el payload contra la sesión verificada en cookie (`session.uid`, `session.role`): roles de sistema inmutables, bloqueo de edición/completado/eliminación de tareas o fichas ajenas y prevención de suplantación de autoría en comentarios.
4. **Rate limiting y validación binaria de medios (`lib/rate-limit.ts`, `lib/magic-bytes.ts`):**
   - Límite de tasa persistente en Neon (con fallback en memoria) en `/api/auth/login`, `/api/auth/change-password`, `/api/media`, `/api/media/[id]`, `/api/analytics` y `/api/analytics/stream`.
   - `/api/media` inspecciona los **magic bytes** reales (PNG, JPEG, GIF, WebP, AVIF) y rechaza SVG/HTML/scripts o archivos falsificados con `415`.
5. **Cabeceras de seguridad, CSP y `robots noindex`:**
   - `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` y `app/robots.ts` con `Disallow: /`.

---

## 3. Pila Tecnológica

- **Framework:** Next.js 16.4.6 (App Router, `proxy.ts`, Turbopack, React 19, TypeScript).
- **Base de datos en la nube:** Neon PostgreSQL (`@neondatabase/serverless`) — tablas `soulmar_workspace`, `soulmar_media`, `soulmar_analytics_cache`, `soulmar_users`, `soulmar_sessions`, `soulmar_rate_limits`.
- **Estilos e iconos:** Tailwind CSS v4 + `lucide-react`.
- **Reportes:** `jspdf` (informes semanales PDF A4 horizontal).

---

## 4. Configuración y Ejecución Local

1. **Instalar dependencias:**
   ```bash
   npm install
   ```
2. **Generar hashes de contraseña (`scrypt`) para las 2 cuentas autorizadas:**
   ```bash
   npm run hash-password
   ```
3. **Configurar `.env.local`** (toma como referencia `.env.example`):
   ```env
   DATABASE_URL=postgresql://...
   SOULMAR_SESSION_SECRET=<openssl rand -hex 32>
   SOULMAR_AUTH_HASH_RICH=scrypt$...
   SOULMAR_AUTH_HASH_MARIANA=scrypt$...
   SOULMAR_SUITE_ANALYTICS_SECRET=<secreto 256-bit compartido con soulmar.org>
   ```
4. **Ejecutar en desarrollo y verificar calidad:**
   ```bash
   npm run dev
   npx tsc --noEmit
   npm run lint
   ```
