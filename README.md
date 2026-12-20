# raya-web

Frontend de **Raya**: nómina semanal de obra. React 19 + Vite + TypeScript con
[`rgf-ds`](https://rgf-design-system.vercel.app), el design system de la casa, y Tailwind CSS v4.
Desplegado en Vercel. No toca la base de datos: todo pasa por `raya-api`.

La especificación completa está en [`docs/spec.md`](docs/spec.md).

## Puesta en marcha

```bash
npm install
cp .env.example .env     # URL de la API y llaves públicas de Supabase
npm run dev              # http://localhost:5173
```

Necesitas `raya-api` corriendo en `http://localhost:3000` para que el estado de la API responda.

## Variables de entorno

| Variable | Para qué |
| --- | --- |
| `VITE_API_URL` | Base de la API, por ejemplo `http://localhost:3000/api/v1` |
| `VITE_SUPABASE_URL` | URL del proyecto de Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | *Publishable key* (`sb_publishable_…`) de Settings → API Keys. Es segura en el navegador: RLS está activo y no hay políticas públicas |

## Pantallas

- **Administración** (computadora): Buscar, Asistencia, Gastos, Resumen, Semanas y Links.
- **Captura en obra** (celular): `/c/:token`, a partir del sprint 3B.

El inicio de sesión usa Supabase Auth y no hay registro público: las cuentas las crea Normis.

## Design system

Los componentes vienen de `rgf-ds`. Si algo falta o está mal, se arregla **en el design system**
([`rgf-design-system`](https://github.com/RicardoGF396/rgf-design-system)) y se publica, en vez de
parchearlo aquí. Ver `CLAUDE.md`.
