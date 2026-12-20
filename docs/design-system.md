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

### DS-02 · El `ThemeProvider` no declara `color-scheme`

**Versión:** 0.5.0
**Severidad:** alta — afecta a cualquier app del design system cuyo tema no coincida con el del
sistema operativo.

**Qué pasa:** `ThemeProvider` pone y quita las clases `light` / `dark` en `<html>`, pero ni él ni
`theme.css` declaran nunca la propiedad CSS `color-scheme`. Esa propiedad es la única forma de
decirle al navegador con qué paleta pintar *sus* controles. Sin ella, el navegador sigue al sistema
operativo, aunque la página esté en el tema contrario.

El resultado: con el sistema en oscuro y la app en claro, el navegador rellena los campos
autocompletados con su paleta oscura — fondo azul grisáceo y texto blanco — sobre una tarjeta
blanca. El texto queda ilegible. Lo mismo le pasa a las barras de desplazamiento, los selectores de
fecha y los menús de `<select>`.

**Cómo lo vimos:** en la pantalla de inicio de sesión, el campo de correo autocompletado por Chrome
salía con fondo oscuro y texto blanco. El `Input` del design system no tiene la culpa: su color
computado era el correcto (`oklch(0.145 0 0)` sobre `oklch(1 0 0)`). Lo que estaba mal era el
esquema del documento:

```
htmlClass:        "light"     <- la app sí está en claro
colorSchemeRoot:  "normal"    <- pero nadie se lo dijo al navegador
sistemaEnOscuro:  true        <- así que el navegador pinta en oscuro
```

**Parche aquí:** las dos reglas al final de `src/styles.css`.

**Lo que debería hacer el design system:** declararlo en `theme.css`, junto a los bloques de
tokens, para que llegue solo a todas las apps:

```css
.light {
  color-scheme: light;
}

.dark {
  color-scheme: dark;
}
```

Conviene revisar también el `<meta name="color-scheme">` que las plantillas sugieran: con estas
reglas puestas, la meta deja de decidir nada, que es justo lo que se busca.


## Resueltos

_(todavía ninguno)_
