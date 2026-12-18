# rgf-ds en Raya

Raya usa [`rgf-ds`](https://rgf-design-system.vercel.app) como design system. La regla es simple:
si un componente falta o está mal, **se arregla en el design system**
([`rgf-design-system`](https://github.com/RicardoGF396/rgf-design-system), `packages/ui`) y se
publica una versión nueva. Aquí solo se deja un parche cuando frenaría un sprint, siempre con un
`// TODO(rgf-ds):` que diga qué debería hacer el design system.

Este archivo es la bitácora de lo que vamos encontrando mientras construimos Raya.

## Versión en uso

`rgf-ds@0.5.0` — React 19, Tailwind CSS v4, componentes shadcn/ui sobre Base UI.

## Hallazgos abiertos

### DS-01 · `CardTitle`, `CardDescription` y `EmptyTitle` no aceptan `render`

**Versión:** 0.5.0
**Qué pasa:** son `div` fijos (`React.ComponentProps<"div">`), a diferencia de los componentes
construidos sobre Base UI, que sí exponen `render`. El título de una tarjeta que *es* el título de
la pantalla queda sin rol de encabezado, así que un lector de pantalla no lo anuncia y
`getByRole('heading')` no lo encuentra en las pruebas.

**Cómo lo vimos:** la prueba de Playwright del inicio de sesión
(`e2e/sign-in.spec.ts`) falló buscando `heading` "Entrar a Raya".

**Parche aquí:** `role="heading" aria-level={1}` a mano en `sign-in-page.tsx`,
`placeholder-page.tsx` y `not-found-page.tsx`.

**Lo que debería hacer el design system:** aceptar `render` en los subcomponentes de texto
(`CardTitle`, `CardDescription`, `CardAction`, `EmptyTitle`, `EmptyDescription`), como el resto de
la librería, para poder escribir `<CardTitle render={<h1 />}>`. El nivel del encabezado depende del
contexto, así que la decisión es del consumidor; el design system solo debe dejarla pasar.

## Resueltos

_(todavía ninguno)_
