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


### DS-03 · `Input` no tiene tamaños, y a la escala le falta un paso

**Versión:** 0.5.0
**Qué pasa:** `Input` escribe su altura a mano (`h-8`) y su firma es `React.ComponentProps<"input">`
pelada, sin `size`. `Button` tiene cuatro tamaños (`h-6`, `h-7`, `h-8`, `h-9`) y `SelectTrigger`
dos. Así que se puede pedir un botón más alto pero no un campo más alto, y los tres controles
quedan clavados en `h-8` sin un token de altura que un producto pueda retocar de una vez.

**Ojo con las cifras:** el tema fija `html { font-size: var(--wds-root-font-size, 90%) }`, así que
toda la escala en `rem` rinde al 0.9. `h-8` no son 32 px sino **28.8**, y `h-9` son 32.4. Eso
explica por qué los controles se sienten apretados aunque sobre el papel midan lo de siempre. Hay
salida — subir `--wds-root-font-size` a 100% — pero mueve la interfaz entera, no sólo los campos.

Hay además un detalle que probablemente explica la omisión: `size` ya existe como atributo nativo
de `<input>`, donde significa un número de caracteres. Para exponer la prop hay que taparlo con
`Omit<..., 'size'>`. Vale la pena hacerlo: cualquier otro nombre rompe la simetría con `Button`, y
el atributo nativo no lo usa nadie.

**Cómo lo vimos:** rediseñando el inicio de sesión, pidiendo campos más altos. No hubo forma de
hacerlo sin pisar la clase desde fuera.

**Qué debería hacer el design system:** darle a `Input` la misma prop `size` que a `Button`, y
añadir el paso `xl` (`h-10`, 36 px reales) que le falta a la escala, en los dos. Mejor aún, sacar la altura de
`Input`, `Button` y `SelectTrigger` a un token común.

**Parche aquí:** `src/components/input.tsx` envuelve el `Input` del design system y añade la
escala. Se borra el día que la prop exista.

### DS-04 · El autocompletado de Chrome ignora el tema

**Versión:** 0.5.0
**Qué pasa:** un campo autocompletado se pinta con el lavanda del navegador y deja de parecerse al
resto del formulario. `background-color` no lo corrige: Chrome la aplica en una capa que la hoja de
estilos no alcanza. Es primo de DS-02 — las dos son cosas que el navegador pinta por su cuenta y
que el design system no reclama.

**Cómo lo vimos:** al entrar con las credenciales guardadas en el inicio de sesión.

**Qué debería hacer el design system:** neutralizarlo en el `Input`, con los tokens del tema. El
camino que funciona es aplazar la transición de color (`transition: background-color 600000s`), que
deja a la vista el fondo propio del campo. El truco habitual de `box-shadow: inset` también tapa el
color, pero en Tailwind v4 el anillo de foco **es** una sombra, así que lo borra.

**Parche aquí:** la regla sobre `[data-slot='input']` en `src/styles.css`.

### DS-05 · No hay campo de contraseña

**Versión:** 0.5.0
**Qué pasa:** el design system no trae un campo de contraseña, así que cada producto que pida una
reconstruye lo mismo: el botón del ojo, su etiqueta cambiante, el cambio de `type` y el
`type="button"` que evita que el botón envíe el formulario. Son cuatro detalles fáciles de olvidar,
y tres de ellos son de accesibilidad.

**Cómo lo vimos:** el inicio de sesión no tenía forma de ver la contraseña escrita.

**Qué debería hacer el design system:** un `PasswordInput` armado sobre `InputGroup`, que ya tiene
las piezas (`InputGroupAddon align="inline-end"` + `InputGroupButton`).

**Parche aquí:** `src/components/password-input.tsx`.

### DS-06 · El acento "azul" no pasa AA en modo oscuro

**Versión:** 0.5.0
**Qué pasa:** `:root[data-accent="azul"]` usa `oklch(0.546 0.2 262)` en claro y lo **aclara** a
`oklch(0.62 0.19 260)` en oscuro, con `--primary-foreground` en blanco las dos veces. Aclarar el
fondo manteniendo el texto blanco baja el contraste: 4.4:1 en claro, pero **3.76:1 en oscuro**, por
debajo del 4.5:1 que pide WCAG AA para texto normal. El texto de todo botón primario queda flojo en
oscuro. Los presets `violeta` y `rojo` siguen el mismo patrón y conviene medirlos también.

**Cómo lo vimos:** al fijar el azul de Raya, calculando la pareja clara/oscura antes de escribirla.

**Qué debería hacer el design system:** o no aclarar el primario en oscuro, o aclararlo y pasar
`--primary-foreground` a un tono oscuro. Aclarar y dejar el texto blanco es lo único que no
funciona.

**Aquí no aplica:** Raya usa el mismo `oklch(0.57 0.21 261.4)` en los dos modos, 4.64:1 en ambos.
El anillo de foco sí se aclara en oscuro, porque se mide contra el fondo y no contra el texto.

### DS-07 · El velo del diálogo es negro y no se puede cambiar

**Versión:** 0.5.0
**Qué pasa:** `DialogOverlay` trae `bg-black/10` escrito a mano, y `DialogContent` monta su propio
`<DialogOverlay />` sin argumentos, así que no hay forma de pasarle clases desde fuera. Ni
`CommandDialog` ni ningún consumidor puede tocarlo. En una interfaz clara, un velo negro ensucia
el blanco de debajo en vez de apagarlo.

**Cómo lo vimos:** el panel de búsqueda tenía que abrirse sobre un difuminado blanco.

**Qué debería hacer el design system:** sacar el color del velo a un token (`--overlay`), que por
defecto puede seguir siendo negro translúcido, y dejar que `DialogContent` acepte props para su
overlay.

**Parche aquí:** una regla sobre `[data-slot='dialog-overlay']` en `src/styles.css`, derivada de
`--background`, así que sigue al tema en vez de quedarse blanca en modo oscuro.

### DS-08 · Los iconos del design system son de otra familia

**Versión:** 0.5.0
**Qué pasa:** `rgf-ds` lleva 20 iconos dibujados a mano en `dist/icons` — chevrons, check, lupa,
filtro — con la geometría de Lucide: lienzo de 24, trazo de 2, extremos redondeados. La librería
de Raya es [Phosphor](https://phosphoricons.com), que usa lienzo de 256 y otro grosor. Los dos
juegos acaban en la misma fila: el chevron del `Select` lo pone el design system y el icono de al
lado lo pone el producto, y la diferencia de trazo se nota aunque nadie sepa nombrarla.

**Cómo lo vimos:** al pasar el proyecto a Phosphor. Los iconos internos del design system no se
pueden cambiar desde fuera.

**Qué debería hacer el design system:** adoptar Phosphor para esos 20, o exponerlos como props
para que el producto pase los suyos. Lo primero es más simple y evita que cada producto tenga que
acordarse.

**Aquí no hay parche:** son internos de los componentes. Convive, pero conviene mirarlo de cerca
en los `Select`, la tabla y el buscador, que es donde los dos juegos se tocan.

### DS-09 · El `Select` muestra el id en vez del nombre

**Versión:** 0.5.0
**Qué pasa:** `SelectValue` muestra el **valor** elegido, no la etiqueta del `SelectItem`, salvo que a
la raíz se le pase `items`. Con ids de base de datos, el campo cerrado enseña un UUID. Es el
comportamiento de Base UI, y el wrapper de `rgf-ds` lo deja pasar tal cual. Además, el placeholder
sólo aparece con `value={null}`: un estado inicial de `''` lo esconde.

**Cómo lo vimos:** tres selects del Sprint 2 (residente al dar de alta una obra, obra al dar de alta
un trabajador, obra destino de un movimiento) mostraban el UUID en producción. Confirmado con una
prueba: sin `items`, el texto del disparador es el id.

**Qué debería hacer el design system:** que `SelectValue` muestre por omisión el texto del
`SelectItem` elegido, o que `Select` exija `items` en sus tipos. Lo primero es lo que cualquiera
espera; lo segundo al menos lo hace imposible de olvidar.

**Parche aquí:** cada `Select` de Raya recibe `items` y `value={x || null}`. Lo cubren
`tests/transfer-dialog.test.tsx` y `tests/attendance-page.test.tsx`.

### DS-10 · `Table` se envuelve en un contenedor que no se puede tocar

**Versión:** 0.5.0
**Qué pasa:** `Table` pinta un `<div data-slot="table-container" class="relative w-full overflow-x-auto">`
alrededor de la `<table>`, y su `className` va a la tabla, no a ese div. Un elemento con
`overflow-x: auto` también recorta en vertical, así que ese div se vuelve el contenedor de scroll
y un `<th>` con `sticky top-0` se queda fijo respecto a él, que nunca hace scroll vertical: el
encabezado se va con la página. Tampoco se le puede dar alto.

**Cómo lo vimos:** al rehacer la matriz de asistencia al estilo de las tablas de Attio, con
encabezado fijo y a todo lo ancho.

**Qué debería hacer el design system:** aceptar `containerClassName` (o `containerProps`) en
`Table`, o dejar que quien la usa ponga su propio contenedor.

**Parche aquí:** `src/features/attendance/attendance-page.tsx` alcanza el contenedor con
`[&_[data-slot=table-container]]:h-full` y `:overflow-auto`, con un `TODO(rgf-ds)`.

### DS-11 · `SheetContent` no deja cambiar su alto con `className`

**Versión:** 0.5.0
**Qué pasa:** con `side="bottom"` (y `top`), `SheetContent` pone `data-[side=bottom]:h-auto`. Un
`h-dvh` en `className` pierde, porque el selector con atributo es más específico, y
tailwind-merge no lo quita porque las dos clases llevan variantes distintas. El panel se queda del
alto de su contenido.

**Cómo lo vimos:** el panel de firma del sprint 3B tenía que ocupar toda la pantalla del celular
y salía de unos 240 px de alto, con el área para firmar casi inutilizable.

**Qué debería hacer el design system:** dejar el alto fuera de las clases por lado, o aceptar una
prop `size` (`auto`, `half`, `full`), para que `className` pueda decidirlo.

**Parche aquí:** `src/features/check-in/sign-sheet.tsx` y `add-person-sheet.tsx` dan el alto con el
mismo prefijo (`data-[side=bottom]:h-dvh`), con un `TODO(rgf-ds)`.

### DS-12 · `DataTableShell` no exporta la clave de su columna principal

**Versión:** 0.5.0
**Qué pasa:** para ordenar de entrada por la columna principal, `defaultSort.key` tiene que ser
`"__primary__"`, la constante interna `PRIMARY_SORT_KEY`, que el paquete no exporta. Sin ella, el
orden inicial es siempre ascendente.

**Cómo lo vimos:** la lista de Semanas del sprint 4 tiene que mostrar la más reciente primero.

**Qué debería hacer el design system:** exportar `PRIMARY_SORT_KEY`, o aceptar
`defaultSort: { key: 'primary', dir }` como alias documentado.

**Parche aquí:** `src/features/weeks/weeks-page.tsx` escribe `"__primary__"`, con un `TODO(rgf-ds)`.

## Resueltos

_(todavía ninguno)_

### DS-13 · `Avatar` solo tiene iniciales como respaldo

**Versión:** 0.5.0
**Qué pasa:** cuando no hay foto, `AvatarFallback` solo puede mostrar texto. No hay manera de
dibujar una figura generada a partir de una semilla.

**Cómo lo vimos:** las obras, los residentes y los trabajadores no tienen foto, y se quería una
figura propia para cada uno.

**Qué debería hacer el design system:** aceptar `seed` y `variant` en `Avatar` y dibujar la figura
con los tokens `--chart-*` del tema.

**Parche aquí:** `src/components/entity-avatar.tsx` envuelve `Avatar` con `boring-avatars` y
convierte los tokens oklch a hex. Lleva un `TODO(rgf-ds)`.

### DS-14 · `DataTableShell` no tiene el formato de hoja de las tablas de registros

**Versión:** 0.5.0
**Qué pasa:** la tabla del design system trae tarjetas de métricas, filtro de periodo y filas sin
rejilla. Las tablas de Raya se quieren como las de Attio: rejilla completa, primera columna fija,
ícono por columna, columnas de ancho ajustable, orden y filtro como botones de la barra, y un pie
que cuenta las filas y suma lo que se puede sumar.

**Qué debería hacer el design system:** un patrón `RecordTable` con esa forma, sobre una tabla
headless.

**Parche aquí:** `src/components/record-table/record-table.tsx`, sobre `@tanstack/react-table`,
con las mismas props que `DataTableShell` más `icon`, `align`, `width` y `total` por columna.
Lleva un `TODO(rgf-ds)`.

## DS-15 · ContextMenu

rgf-ds has no ContextMenu. `RecordTable` opens each row's general options with a right click, on
Base UI's `ContextMenu`, drawn with the dropdown menu's classes (`RowMenu`). rgf-ds should export
`ContextMenu*` parts that match `DropdownMenu*`, so `DropdownMenuItem` stops doing double duty.

## DS-16 · Badge with a status dot

Statuses in tables read as a dot in the status colour and the status's name (`StatusPill`, in
`src/components/status-pill.tsx`). rgf-ds's Badge should offer that variant, taking a tone
(success, warning, danger, info, neutral).

## DS-17 · Menu and select item padding

Two problems, one fix:

- `SelectContent` has no padding around its list, so the hover background of an option runs into
  the popup's edges. `DropdownMenuContent` already has `p-1`, so the menu does not have this.
- Options and labels in `DropdownMenu` and `Select` sit 6 px from the popup's sides (`px-1.5`),
  which reads as cramped.

`src/styles.css` patches both through `data-slot`: 4 px of padding on `select-content`, and 10 px on
the left of the items (and on the right too where there is no check mark).

**In rgf-ds** (`packages/ui/src/components`), ready in the local commit `3b92f69` ("rgf-ds 0.5.1"),
not yet published:

- `select.tsx`: `<SelectPrimitive.List className="p-1">` in `SelectContent`; `SelectGroup` goes
  from `scroll-my-1 p-1` to `scroll-my-1`, so a grouped list is not padded twice; `SelectItem`
  `pl-1.5` → `pl-2.5`; `SelectLabel` `px-1.5` → `px-2.5`.
- `dropdown-menu.tsx`: `px-1.5` → `px-2.5` on the label, item and sub-trigger; `pl-1.5` → `pl-2.5`
  on the checkbox and radio items.

**Once 0.5.1 is out:** bump `rgf-ds` here and delete the DS-17 block in `src/styles.css`.

## DS-18 · Empty state illustration

Empty lists show a small drawing of a record on a dotted sheet (`src/components/empty-state.tsx`),
inside rgf-ds's `Empty`. `EmptyMedia` should offer that "illustration" variant, taking the entity's
icon.

## DS-19 · Sheet sizes

rgf-ds's `SheetContent` caps a side sheet at `sm:max-w-sm`, too narrow for a worker's ficha. The
cap cannot be lifted by a plain class: the design system compiles it to
`.data-[side=right]:sm:max-w-sm[data-side=right]`, a class plus an attribute selector, which beats a
bare `.sm:max-w-2xl` on specificity whatever the source order. An override has to repeat the
variant — `data-[side=right]:sm:max-w-2xl` — so that the two classes conflict and `cn` drops the
design system's own before the CSS is reached. `WorkerSheet` does that. The same trap caught the
height in DS-11, which is the sign that the fix belongs upstream: `SheetContent` should take a
`size`, and no call site should have to know how the cap is spelled.

## DS-20 · Dropdown menu width

`DropdownMenuContent` is always as wide as its trigger (`w-(--anchor-width)`). Opened from a table
cell that stretches across the page, the menu does too. Raya overrides it on the select cell of
`RecordTable` with `w-max min-w-48 max-w-72` and truncates long options.
**In rgf-ds:** size the menu to its content by default, with the trigger width as a minimum and a
max width (as `SelectContent` already does: `w-fit min-w-(--anchor-width) max-w-[…]`).

## DS-21 · Progress indicator tone

`Progress` always appends its own track and indicator, and the indicator is `bg-primary` with no
way to change it. The space meter in the sidebar needs green, yellow and red, so Raya colours it
through a descendant selector on `[data-slot=progress-indicator]`.
**In rgf-ds:** a `tone` prop on `Progress` (`default`, `success`, `warning`, `destructive`), or an
`indicatorClassName`.

## DS-22 · Command dialog width

`CommandDialog` passes its `className` to `DialogContent`, which caps itself at `sm:max-w-sm`. A
plain `max-w-2xl` loses to that breakpoint class, so the search palette stayed narrow and squeezed
each person's puesto, obra and residente to a few letters. Raya passes `sm:max-w-2xl`.
**In rgf-ds:** a `size` prop on `CommandDialog` (and `DialogContent`), or let a `max-w-*` given by
the caller win at every breakpoint.

## DS-23 · Text colour on destructive

rgf-ds has `--destructive` but no `--destructive-foreground`, so text on a red fill has no token.
The attendance grid marks today's day number with a red badge (`bg-destructive`) and white text
(`text-white`, in `attendance-grid.tsx`). **In rgf-ds:** add `--destructive-foreground` to the light
and dark themes, and expose it as `text-destructive-foreground`.
