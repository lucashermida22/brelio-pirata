# Lerelio por dentro: dónde va cada cosa

Lerelio es una app: portada, animaciones, instalación y descarga, sonido y servidor. «Noche de Selecciones» es una animación más. Lo que sirve a varias animaciones no vive dentro de ninguna.

```
app/          la web: portada, jugadores, recursos, atajos y chuleta
  versus/     lanzar una animación: ctx, música, cierre y preparación por adelantado
  pwa/  precarga/   instalar, guardar y descargar
motor/        lo que comparten las animaciones          (carpeta nueva)
  webgpu/     motor propio nuevo, para fotorrealismo
  webgl/      motor propio de Noche de Selecciones
  three/      base de three.js
  comun/      reloj, calidad automática, matemáticas
  sonido/     volumen general y pistas
piezas/       personajes y cosas que salen en varias    (carpeta nueva)
animations/<id>/    lo propio de cada una: guion, escenas, assets/ y tools/
pruebas/      capturas, medir fluidez y sincronía, grabar  (carpeta nueva)
media/        canciones, fotos y vídeos, por clave
worker/       servidor
scripts/      lo que usa el build
docs/         documentos
```

## Las reglas

1. **Las dependencias van hacia abajo.** `app/` y `animations/` usan `piezas/` y `motor/`; `piezas/` usa `motor/`. `motor/` no importa nada de los demás.
2. **Una animación no importa de otra.** Si dos necesitan lo mismo, sube a `motor/` (dibujar, sonar, medir) o a `piezas/` (personajes, objetos). Mientras solo lo use una, se queda en su carpeta.
3. **Un motor no sabe qué escena dibuja.** La escena le pasa sus piezas y sus ajustes. Si un fichero de `motor/` nombra al dragón o a un estadio, está mal puesto.
4. **Todos los motores se usan igual desde la app**: por `play(ctx)` (el contrato está en el [`README`](../README.md#añadir-una-animación)) y, si quiere montarse por adelantado, `prepara(ctx, { espera, cuantas })`. La app no pregunta qué motor hay debajo.
5. **Las herramientas que fabrican los recursos de una animación** van en `animations/<id>/tools/`. Las que sirven para probar cualquiera, en `pruebas/`.
6. **Un solo service worker**, `app/pwa/sw.js`, y una sola caché. Ninguna animación trae el suyo.

## Para que se publique y se descargue solo

El build saca del propio código qué necesita cada animación (`scripts/pwa.mjs`), así que cada fichero tiene que verse escrito:

- Bien: `new URL('./assets/valle.pack', import.meta.url).href`, o `ctx.url('clave')` para lo de `media/`.
- Mal: formar la dirección a trozos (`base + 'assets/' + nombre`). En desarrollo funciona, pero el build no copia el fichero ni la PWA lo descarga.
- Máximo 25 MB por fichero (límite de Cloudflare).

## Qué motor uso

| Quiero | Motor | Guía |
|---|---|---|
| Algo rápido de montar con modelos y luces | `three` | [`MOTOR-3D.md`](MOTOR-3D.md) |
| Mucha gente, estadio, escenas como las de Selecciones | `webgl` | [`MOTOR-SELECCIONES.md`](MOTOR-SELECCIONES.md) |
| Fotorrealismo: agua, bruma, luz que rebota | `webgpu` (en pruebas) | se escribirá al publicarlo |

WebGPU no está en todos los navegadores: la animación que lo use debe decir qué se ve cuando falta. Mientras se elige entre el motor propio y three.js con WebGPU, las dos versiones de la prueba viven en `animations/dragon/`.

`prepara` no obliga a usar WebGL: basta con montar en un lienzo propio y pasarlo a `ctx.fx` en `play()`. Al traer la primera animación con WebGPU hay que ajustar tres cosas de `app/versus/previa.js`: que cada animación diga qué necesita (hoy `puede()` exige WebGL), que diga cuánta memoria gasta (los límites son los de Noche de Selecciones), y recordar que solo hay una montada a la vez.

## Dónde está hoy y adónde va

Lo nuevo va directo a su sitio. Lo ya publicado se mueve después, en PR pequeñas que no cambien nada de lo que se ve, por este orden y cuando la PR 20, que toca los mismos ficheros, esté resuelta. **Mientras una fila siga aquí, el fichero está en la columna «Hoy»**; quien la mueva, la borra.

| Orden | Hoy | Va a |
|---|---|---|
| 1 | `animations/selecciones/engine/` | `motor/webgl/` |
| 1 | `animations/selecciones/{reloj,calidad}.js`, `app/versus/ritmo.js`, `app/versus/cadencia.js` (llega con la PR 20), `animations/perf.js` | `motor/comun/` |
| 2 | `app/volume.js`, `animations/selecciones/audio/pista.js` | `motor/sonido/` |
| 3 | `app/versus/gl.js` | `motor/three/` |
| 4 | `animations/selecciones/sagrada/mati3d*.js` y sus `assets/mati3d*` (los usa la chuleta), `animations/ring/boxer.js` | `piezas/` |
| 5 | de `animations/selecciones/tools/`, lo que prueba cualquier animación (`ui`, `shot`, `rodar`, `grabar*`, `desfase`, `mezcla`); `scripts/shot.cjs` | `pruebas/` |
| 6 | `animations/titanes/motor.js` cambia trozos del texto de `engine/glsl.js` | opciones del motor, sin parches |

Al mover algo:

- Un commit solo de `git mv` y rutas, sin tocar nada más, para que las ramas abiertas se puedan juntar.
- Busca la ruta antigua también en `scripts/`, `docs/` y `AGENTS.md`: `scripts/pwa.mjs` y `scripts/atajos.mjs` llevan rutas escritas a mano.
- Pasa `npm run build` y compara `dist/descargas.json` con el de antes: cada animación debe pedir lo mismo.
- Prueba Noche de Selecciones y Titanes, que comparten shaders.
