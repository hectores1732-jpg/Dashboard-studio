# Dashboard Studio

Plataforma de gestión interactiva con mapa de eventos, indicadores, operaciones, clientes, usuarios y reportes.

> **Es una demostración frontend.** Usa datos sintéticos, los guarda en `localStorage` y simula los roles en la interfaz. No tiene backend, base de datos ni autenticación real.

## Funcionalidades

- **Mapa de eventos de Chile:** mapa de calor, puntos por categoría, regiones coloreadas según volumen, filtros y simulación de eventos en vivo.
- **Dashboard ejecutivo:** ingresos, operaciones, crecimiento mensual y comparación con el período anterior.
- **Gestión comercial:** catálogo de servicios y registro de operaciones.
- **Clientes:** fichas, historial y solicitudes.
- **Administración:** usuarios, permisos por rol, actividad y configuración.
- **Reportes:** exportación a CSV, con protección contra inyección de fórmulas, e impresión para guardar como PDF.
- **Interfaz:** modo claro y oscuro, y color de acento configurable.

## Tecnologías

| Área | Herramientas |
|---|---|
| Aplicación | Next.js 15 (App Router), React 19, TypeScript |
| Estilos | Tailwind CSS, Lucide |
| Mapas | Leaflet, leaflet.heat, GeoJSON |
| Gráficos | Recharts |
| Calidad | Pruebas nativas de Node.js, ESLint |

## Instalación

Requiere Node.js 22.6 o superior.

```bash
git clone https://github.com/josepxlagos-hub/dashboard-studio.git
cd dashboard-studio
npm ci
npm run dev
```

Abre <http://localhost:3000> y elige un perfil. No hacen falta contraseñas ni variables de entorno.

También puedes entrar directamente con un perfil: `/login?perfil=admin`, `gerencia`, `comercial` o `cliente`.

## Verificación

```bash
npm test           # pruebas
npm run typecheck  # tipos
npm run lint       # linter
npm run build      # compilación de producción
```

Detén el servidor de desarrollo antes de compilar, porque ambos usan la carpeta `.next`.

## Estructura

```text
app/         Rutas y páginas
components/  Componentes de interfaz, gráficos, mapas y formularios
data/        Comunas de Chile
lib/demo/    Datos sintéticos, reglas de negocio, permisos y persistencia
public/geo/  Límites regionales en GeoJSON
tests/       Pruebas automatizadas
```

## Datos y limitaciones

- Las personas, empresas, correos, operaciones y eventos son ficticios. Los nombres y ubicaciones de las comunas son reales.
- Los datos se guardan solo en el navegador y se pueden restablecer.
- Los permisos se comprueban en el cliente, por lo que no constituyen una medida de seguridad. Un sistema real debe validarlos en el servidor.
- El mapa base se carga desde OpenStreetMap y requiere conexión a internet.

## Autoría y uso de IA

Proyecto de [josepxlagos-hub](https://github.com/josepxlagos-hub), desarrollado con asistencia de IA.

Se usó Claude Code para revisar el proyecto antes de publicarlo, ejecutar las verificaciones y redactar este README y el `.gitignore`.
