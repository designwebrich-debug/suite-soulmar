# Suite Soulmar · Centro Operativo Editorial

Centro operativo y administrativo privado de **Soulmar** para capturar ideas, producir y revisar contenido, programar piezas en canales, organizar la biblioteca de activos y documentar los resultados semanales e intervenciones corporativas.

---

## 1. Identidad y Criterios Visuales

- **Marca:** Soulmar ([soulmar.org](https://www.soulmar.org/))
- **Idioma de interfaz:** Español de Colombia (`es-CO`).
- **Zona horaria operativa:** `America/Bogota` (UTC-5).
- **Semana operativa:** Lunes a domingo.
- **Paleta oficial aplicada:**
  - Fondo general: Blanco puro (`#FFFFFF`).
  - Textos e iconos principales: Negro puro (`#000000`).
  - Superficies perla (tarjetas y paneles): `#F6F5F2` (y token `#DFDEDE`).
  - Botones de acción principales: Negro sólido con texto blanco, sin bordes decorativos.
  - Cabecera *«Estudio editorial»*: Degradado oficial aprobado mediante activo `/assets/DEGRADE.png`.
  - Etapas editoriales:
    - **Planificación:** Azul Niebla (`#8DA9C3`) · Icono Bombilla (`Lightbulb`).
    - **Producción:** Ámbar (`#FFC876`) · Icono Herramienta (`PenTool`).
    - **Revisión:** Salvia (`#C9CAA4`) · Icono Verificación (`CheckSquare`).
    - **Publicada:** Lavanda (`#A78BF7`) · Icono Publicación (`Send`).

---

## 2. Estructura de Módulos y Rutas

1. **Tablero (`/` tab `tablero`)**:
   - Cabecera con degradado oficial de marca (`DEGRADE.png`).
   - 4 tarjetas clicables con conteo en tiempo real (Planificación, Producción, Revisión, Publicadas) que filtran y enlazan al módulo de Fichas.
   - Anillos de cumplimiento semanal inspirados en Apple Fitness para **Rich Moshe** y **Dra. Mariana Caicedo**.
   - Próximas publicaciones programadas y tareas pendientes de la semana.
2. **Calendario (`/` tab `calendario`)**:
   - Vistas: **Mes**, **Agenda** y **Año**.
   - Navegación: Anterior, Siguiente y «Hoy».
   - Sincronización directa desde las fechas programadas y publicaciones reales de cada canal.
   - Si una pieza tiene canales en días distintos, se proyecta en cada fecha; al reprogramar un canal, se actualiza automáticamente.
3. **Fichas (`/` tab `fichas` o URL directa `/fichas/[id]`)**:
   - Listado con búsqueda reactiva por título, tema, hook o copy, más filtros por etapa, canal y responsable.
   - Vista de ficha completa con:
     - Prioridad visual a la portada maestra y selector de variantes desde la Biblioteca.
     - Botones de **Copia Rápida** con confirmación visual (Título, Gancho, Descripción, Hashtags).
     - Matriz de distribución por canal (Instagram, TikTok, YouTube, LinkedIn, Facebook, Web) con programación, fecha real, autor, enlace o cancelación con motivo documentado.
     - Acciones de flujo editorial (Pasar a Producción, Enviar a Revisión, Solicitar ajustes con nota, Aprobar pieza, Cierre automático al publicar todos los canales activos).
     - Pestañas de Tareas asociadas, Comentarios / Notas de revisión e Historial de auditoría.
     - Detección de conflictos de edición concurrente (optimistic locking con versionado).
4. **Biblioteca (`/` tab `biblioteca`)**:
   - Almacenamiento y catálogo de portadas principales, variantes y fotografías de Soulmar.
   - Búsqueda por nombre y filtro por tipo.
   - Previsualizador modal.
   - Vinculación directa de activos a fichas editoriales.
   - Protección contra eliminación accidental para activos con referencias activas.
5. **Publicaciones e Intervenciones (`/` tab `publicaciones`)**:
   - Selector de semana operativa (por defecto semana actual en `America/Bogota`).
   - Métricas diferenciadas: **piezas únicas** vs **publicaciones totales por canal**.
   - 3 secciones: Publicado efectivamente, Trabajo realizado (tareas cerradas e hitos) e Intervenciones de empresa.
   - Modal para «Registrar intervención» (Web, Redes, Diseño, Corporativo).
   - Generación y descarga directa del **Informe Semanal en PDF** (`Soulmar_Informe_Semanal_YYYY-MM-DD.pdf`).

---

## 3. Perfiles y Seguridad

La suite contempla exactamente dos cuentas operativas autorizadas:
1. **Rich Moshe** (`rich@soulmar.org`): Administrador (gestión total).
2. **Dra. Mariana Caicedo** (`mariana@soulmar.org`): Doctora (trabajo asignado, revisión clínica, solicitud de cambios, aprobaciones y registro corporativo).

- **Principio de rol protegido:** Desde «Mi perfil», cada usuario puede personalizar su foto, nombre visible y la etiqueta de su cargo (ej. «Doctora», «Administrador», «Directora Clínica»). **Modificar la etiqueta de cargo jamás altera los permisos reales ni el rol de seguridad del sistema**, el cual permanece protegido en servidor y en políticas de base de datos.
- **Acceso privado:** Portal de autenticación cerrado sin registro público.

---

## 4. Pila Tecnológica (Tech Stack)

- **Framework:** Next.js 16 (App Router con Turbopack y TypeScript).
- **Estilos:** Tailwind CSS v4 con variables CSS nativas para la paleta Soulmar.
- **Iconografía:** `lucide-react`.
- **Generación de Reportes:** `jspdf` con maquetación A4 vertical y saltos de página inteligentes.
- **Persistencia:** LocalStorage reactivo en entorno local y cliente de Supabase (`@supabase/supabase-js`) con esquema relacional versionado y Row Level Security en `supabase/schema.sql`.

---

## 5. Instrucciones de Instalación y Ejecución

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo
npm run dev

# 3. Compilar para producción
npm run build
npm run start
```

Abrir [http://localhost:3000](http://localhost:3000) en el navegador.

---

## 6. Variables de Entorno y Conexión Supabase

Revisar el archivo `.env.example`:
```env
NEXT_PUBLIC_APP_NAME="Suite Soulmar"
NEXT_PUBLIC_DEFAULT_TIMEZONE="America/Bogota"

# Supabase (Opcional - la suite funciona autónomamente con persistencia local integrada)
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_clave_anonima_publica
SUPABASE_SERVICE_ROLE_KEY=tu_clave_secreta_de_servicio
```

Para aplicar las tablas y políticas RLS en Supabase, ejecutar el script SQL ubicado en `supabase/schema.sql`.
