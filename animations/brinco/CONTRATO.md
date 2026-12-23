# Brinco: contrato entre las piezas

Minijuego propio sobre `motor/webgpu/` (reglas en `docs/MOTOR-WEBGPU.md`, que siguen valiendo salvo lo que se dice aquí). Tres tramos seguidos: **prado** → **túnel** → **casa**. Rama del juego: `claude/project-thread-cr3m9x`, sacada de la del motor. Todo lo de Brinco vive en `animations/brinco/`.

El personaje, el túnel, los niveles y la música son originales. No se usan personajes, objetos, niveles, sonidos ni melodías de Nintendo ni parecidos, y no se suben texturas de Minecraft ni ficheros del servidor: el repositorio es público.

## Quién hace qué

| Parte | Carpeta | La pone |
| --- | --- | --- |
| Partida, mando, cámara, prado y unión | `partida.js`, `mando.js`, `camara.js`, `index.js`, `prado/` | hilo del juego |
| Modelo y movimiento de Brinco con Ana | `brinco/` | hilo del modelo |
| Cencerro por dentro y carretera de lana | `tunel/` | hilo del túnel |
| Llegada en cubos y casa | `casa/` | hilo de la casa |
| Música, efectos y voces | `sonido/` | hilo del sonido |

Cada uno escribe solo en su carpeta. Si falta algo en la partida, se pide al hilo del juego.

## Medidas y ejes

- Metros, Y arriba. Brinco mira a **+Z** con `giro = 0`; `giro` positivo gira hacia +X: `delante = [sin(giro), 0, cos(giro)]`.
- El origen del modelo está en el suelo, en medio de las cuatro pezuñas.
- Brinco: 2,2 de largo, 1,3 de ancho, lomo a 1,5, punta de los cuernos a 2,7. Ana va sentada en `(0; 1,5; −0,15)` y mide 1,0 sentada.
- Para chocar es un cilindro de radio 0,75 y alto 1,6.
- En el tramo de cubos, un bloque es un metro.

## El reloj

La partida va a pasos fijos de 1/60 s (`partida.js`, sin gráfica ni reloj de pared). Mismas teclas, misma partida: así se prueba y se graba. Entre dos pasos se interpola para pintar.

- `f.t` del motor es el segundo de **este tramo**. Viento, nubes y todo lo que no dependa del jugador sale de `f.t`, como siempre.
- Lo que depende del jugador sale de `juego.ve`. Se lee en `prepara(f)`; no se guarda ni se escribe.

## Qué recibe cada pieza: `juego.ve`

```js
{
  tramo: 'prado',            // 'prado' | 'tunel' | 'casa'
  s: 12.4,                   // segundos en este tramo
  pos: [x, y, z],            // pies de Brinco
  posAnt: [x, y, z],         // lo mismo en el fotograma pintado antes: para vel(), que evita que se emborrone
  arriba: [0, 1, 0],         // hacia dónde quedan los cuernos; en el túnel cambia
  adelante: [0, 0, 1],       // unitario; en el túnel sigue la curva
  giro: 0, giroAnt: 0,       // radianes
  vel: [x, y, z],            // metros por segundo
  rapidez: 0,                // en el plano, 0 a 9 (túnel, hasta 22)
  zancada: 0,                // metros corridos
  aPuerta: 0,                // metros a la puerta del tramo, en prado y casa
  fase: 0,                   // zancadas dadas: el galope y el aviso «pisa» salen de aquí
  ladea: 0,                  // -1 a 1, cuánto se inclina en la curva (positivo, hacia +X local)
  estado: 'corre',           // 'quieto' | 'corre' | 'carga' | 'vuela' | 'cae' | 'posa'
  sEstado: 0.2,              // segundos en ese estado
  muelle: 0,                 // 0 a 1, cuánto se ha encogido el muelle mientras se mantiene ESPACIO
  salto: 0,                  // 0 a 1, con qué fuerza salió el último salto
  voltereta: 0,              // radianes, 0 a 2π en los saltos grandes (salto > 0,35); gira hacia delante
  suelo: true,
  madejas: [0, 0, 0, 0, 0, 0],   // cuántas lleva de cada color
  total: 0, de: 30,          // cogidas y cuántas hay
  d: 0, lado: 0, alto: 0,    // solo túnel: metros recorridos, metros a la derecha del centro y metros sobre la pista
}
```

Colores de la lana, en luz lineal, en `lana.js`: 0 rojo, 1 ámbar, 2 verde, 3 turquesa, 4 azul, 5 magenta.

## Avisos: `juego.oye(fn)`

`fn({ que, t, pos, ... })` en el momento en que pasa. Es lo que usan el sonido y las partículas.

| `que` | Datos | Cuándo |
| --- | --- | --- |
| `pisa` | `pata` 0 a 3, `fuerza` | cada pezuña al galope |
| `carga` | | empieza a encoger el muelle |
| `salta` | `fuerza` 0 a 1 | sale del suelo |
| `cae` | `fuerza` 0 a 1 | toca el suelo |
| `madeja` | `color`, `total` | coge una |
| `galleta` | | Ana pierde una (saltos grandes) |
| `vuelve` | | se cayó y reaparece |
| `entra` | `tramo` | empieza un tramo |
| `puerta` | `tramo` | llega al final del tramo: cencerro, cubos o puerta de casa |
| `roza` | `cual` | pasa junto a una luna del túnel |
| `estilo` | `estilo` | la pista cambia de dibujo |
| `fin` | | se acabó |

## Cómo se engancha un tramo

Dos ficheros por carpeta:

**`forma.js`**: solo números, sin gráfica, para que la partida choque con ello y se pueda probar sin tarjeta.

```js
// prado y casa: se anda libre
export const forma = {
  id: 'casa',
  nace: { pos: [x, y, z], giro, tarda: 3 },   // en la casa, en el aire: cae en «tarda» segundos mientras cubos va de 0 a 1; el primer «cae» es el tejado
  suelo: (x, z, y) => alto,        // el suelo más alto que no pase de y + 0,6 (sirve para tejados y pisos)
  cajas: [{ min: [x,y,z], max: [x,y,z] }],   // con lo que se choca; por encima se puede andar
  madejas: [{ pos: [x, y, z], color: 0 }],
  puerta: { pos: [x, y, z], radio: 2 },      // al llegar se acaba el tramo
  cubos: [z0, z1],            // opcional: entre qué z pasa ve.cubos de 0 a 1 si no se nace en el aire
  vacio: -20,                      // por debajo de esto, reaparece en el último sitio firme
};

// túnel: se corre por una curva
export const forma = {
  id: 'tunel', largo: 600,
  curva: (d) => ({ p: [x,y,z], t: [x,y,z], n: [x,y,z] }),   // centro de la pista, hacia delante, hacia arriba; unitarios
  ancho: (d, total) => 4,          // media anchura; crece con las madejas
  lunas: [{ d, lado, alto, cual }],
  estilos: [{ d: 180, todo: 'manga' }, { d: 260, todo: 'neon' }, { d: 340, todo: 'grabado' }, { d: 420, todo: 'foto' }],
};
```

La derecha de la pista es `cruz(t, n)`. De la pista no se cae nadie: en el borde el hilo tira hacia dentro. La carretera se teje delante: a la vista hay unos 60 m hechos, y las agujas van en `d + 60`.

**`zona.js`**: `export const zona = (juego, base) => ({ id, base, ficheros, carga, monta })`, una zona del motor como las demás. En `plano`, una cámara quieta de una hora (`QUIETA`, en `formas.js`): la de verdad la pone `camara.js`, que en el túnel se ladea con la pista (`cam.arriba`). En `monta(k)`, la zona pide a Brinco con `await juego.brinco(k)` y lo mete en su lista de piezas: el mismo modelo sale en los tres tramos.

Los cambios de estilo del túnel los dispara el juego por metros: si la forma trae `estilo(m, d)`, la llama en cada fotograma; si no, usa `m.estilo(...)` con la lista `estilos`. Si la forma trae `mira(ve, aspecto)`, esa es la cámara del túnel. La zona puede pasar `juego.brinco(k, { ambiente })` para alumbrarlo a su manera.

Los tres tramos se preparan antes de dar el mando y no se sueltan al volver a empezar. Entre tramos se cambia con un fundido: a dorado al entrar al cencerro, a blanco al salir a los cubos.

## Brinco: `brinco/index.js`

`export async function creaBrinco(k, juego, { aspecto })` → una pieza del motor. `aspecto`: `'lana'` en prado y túnel, `'cubos'` en la casa. En `prepara(f)` pone `f.foco = { pos, radio: 4, fondo: 12 }` para que tenga sombra. El movimiento sale de `estado`, `zancada`, `muelle`, `voltereta` y `ladea`, mezclando clips. Durante la llegada, `juego.ve.cubos` va de 0 a 1 de la cabeza a la cola.

Hasta que esté, el juego lleva uno provisional hecho con bolas y cilindros, con el mismo contrato: se cambia una línea.

## Sonido: `sonido/index.js`

`export function creaSonido(juego)` → `{ arranca(), para(), cuadro(dt) }`. `arranca()` se llama desde una tecla o un toque, que es cuando el navegador deja sonar.

## Teclas

W A S D o flechas para moverse, ESPACIO mantenido para el muelle, ESC para salir. En el túnel va solo hacia delante: A y D cambian de lado y ESPACIO salta. En móvil, pulgar izquierdo mueve y pulgar derecho es el muelle.

## Topes

Los del motor: 14 ms de gráfica por fotograma en el Mac, 40 MB por zona, 25 MB por fichero. Brinco con Ana, hasta 6 MB y 120.000 triángulos de cerca.
