# Brinco: contrato entre las piezas

Minijuego propio sobre `motor/webgpu/` (reglas en `docs/MOTOR-WEBGPU.md`, que siguen valiendo salvo lo que se dice aquí). Tres tramos seguidos: **prado** → **túnel** → **casa**. Rama del juego: `claude/project-thread-cr3m9x`, sacada de la del motor. Todo lo de Brinco vive en `animations/brinco/`.

El personaje, el túnel, los niveles y la música son originales. No se usan personajes, objetos, niveles, sonidos ni melodías de Nintendo ni parecidos, y no se suben texturas de Minecraft ni ficheros del servidor: el repositorio es público.

## El juego nuevo: una carrera que huye de una madeja gigante

Brinco **corre solo**, cuesta abajo, y una madeja de lana de ocho metros rueda detrás. Dos minutos de principio a fin, sin pantallas que leer.

**Mandos.** `A` y `D` van de lado (o flechas). `ESPACIO` (o `W`) salta en el acto; si se mantiene, salta más. **En el aire, `ESPACIO` otra vez da volteretas** mientras se mantenga. `S` (o mayúsculas) con `A` o `D` **derrapa**: al soltarla da turbo; en el aire, cae en picado. `R` vuelve a empezar al instante.

**El truco es apostar.** Cada voltereta acabada antes de caer da turbo; caer a media vuelta es un tortazo. Más vueltas, mucho más turbo. Con turbo se rompen los muros.

| Regla | Qué pasa |
| --- | --- |
| Voltereta entera | turbo: 0,7 s con una, 1,7 con dos, 3 con tres. Por encima de un muro, el 70 %. En un salto en llano, nada |
| Derrape soltado a tiempo | 0,5 s de turbo con la primera chispa, 1,2 con la segunda |
| Por los pelos: pasar a menos de 0,8 m de algo que tira | 0,35 s de turbo |
| Curvas | echan hacia fuera; por dentro se recorre menos |
| Caer a media vuelta | tortazo: se queda a algo menos de la mitad de la velocidad |
| Caer encima de una oveja o un almiar | rebota y encadena trucos sin tocar el suelo |
| Chocar de frente | tropieza y pierde la mitad; con turbo, lo revienta y sigue |
| La madeja gigante lo alcanza | lo lía, da una vuelta con ella y lo escupe: 1,5 s perdidos. No se muere nunca |
| Caer al vacío | reaparece un poco más allá: 0,8 s perdidos |
| Madeja pequeña | quita 0,1 s al tiempo final: por eso compensa desviarse |

**Se gana** llamando a la puerta. Tiempo final = reloj − 0,1 × madejas. Medallas de bronce, plata y oro, y el récord guardado en el ordenador. **Se repite** porque la mejor carrera sale de fantasma corriendo al lado, porque hay una ruta alta en cada tramo que solo se coge si se llega con turbo, y porque se pasa el teclado al siguiente.

### Recorrido, segundo a segundo

Cada 2 o 3 segundos hay que decidir algo. Velocidad normal: 18 m/s en el prado, 24 en el túnel, 18 en los cubos; el turbo suma 12.

| Segundos | Metro | Qué pasa | Qué se decide |
| --- | --- | --- | --- |
| **Prado** 0–2 | 0 | ya corriendo; ¡PUM!, la madeja gigante cae detrás | nada: huir |
| 2–5 | 60 | rampa grande y dos segundos de vuelo | cuántas vueltas |
| 6–9 | 115–165 | rebaño de ovejas | esquivar o ir botando por encima |
| 10 | 190 | muro con un hueco a un lado | hueco, salto o reventarlo con turbo |
| 12–16 | 215–290 | dos caminos: tejados por la derecha, prado por la izquierda | tejados con turbo y madejas, o lo fácil |
| 17 | 305 | ovejas que cruzan | cuándo pasar |
| 19 | 335 | barranco: rampa en medio, puente estrecho a un lado | trucos o seguro |
| 21–25 | 375–450 | eses con tiras de turbo a un lado y a otro | trazada |
| 26–29 | 460–520 | tres muros seguidos a compás | saltar a ritmo |
| 30–34 | 545–640 | almiares que lanzan, rampa final y vuelo hasta dentro del cencerro | la apuesta mayor |
| *Paso* | | la madeja gigante se encaja en la boca: TOLÓN. Se deshace, y ese hilo es la carretera del túnel | |
| **Túnel** 0–27 | 0–640 | aros que dan turbo, agujas que se cruzan, saltos, el tornillo y el rizo | en cada cambio de dibujo, línea fácil abajo o aros altos |
| **Cubos** 0–50 | 0–900 | la torre, la cruz, el pasillo y el jardín, por un camino que lleva a la casa | en cada construcción, un camino seguro y uno alto con turbo |
| Final | | la puerta: el reloj se para al llamar | |

### Cómo se siente

Se mide sin gráfica con `node animations/brinco/tools/tacto.mjs`; si se toca `carrera.js`, `mando.js` o un `forma.js`, tiene que seguir en verde.

| Regla | Por qué |
| --- | --- |
| Jugar bien gana a aporrear | antes, aporrear `ESPACIO` sin mirar hacía 80 s y esquivar con cuidado, 89. Solo pagan los trucos con algo en juego |
| Cambiar de lado en 0,1 s; frenar es más rápido que arrancar | el mando contesta ya, y el peso se ve en lo que se inclina |
| El salto propio sube ligero, se aguanta arriba y cae 1,75 veces más pesado; las rampas vuelan como siempre | un salto que flota no se puede apuntar |
| Vale saltar 0,12 s tarde al salir de un borde y pulsar antes de caer; una voltereta casi acabada se acaba sola | el jugador cree que ha llegado, y ha llegado |
| Golpes: todo clavado de 3 a 6 pasos | sin parón, un golpe no pesa |
| 0,8 s entre decisiones y un respiro de más de un segundo entre grupos | antes venía algo cada 0,4 s: no se elegía, se sufría |
| La cámara no se da la vuelta mientras se juega | de cara, `A` y `D` van al revés y no se ve dónde se cae |

De dónde sale: [Celeste and Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html), [Designing Game Feel: A Survey](https://arxiv.org/abs/2011.09201), [Platformer controls](https://gamedeveloper.com/design/platformer-controls-how-to-avoid-limpness-and-rigidity-feelings), [Gameplay progression on runners](https://gamedeveloper.com/design/studying-gameplay-progression-on-runners), [Racing game design](https://gamedesignskills.com/game-design/racing/).

### Lo que cuesta un tramo de carrera: solo números

`partida.js` corre cualquier `forma` que traiga `curva`. Prado, túnel y cubos usan la misma, así que saltos, trucos, turbo, choques y reapariciones ya están hechos.

```js
export const forma = {
  id, largo: 640, punta: 18,                                  // metros y velocidad normal
  curva: (d) => ({ p, t, n }),                                // centro, hacia delante y hacia arriba, unitarios. Si salta de sitio (portal), poner ese metro en «cortes»
  cortes: [412],                                              // la cámara corta y avisa «portal»
  ancho: (d, total) => 8,                                     // media anchura
  piso: (d, lado, alto) => 0,                                 // alto del suelo sobre la curva; -Infinity es vacío. Una rampa es un piso que sube y se corta: lanza sola
  madejas: [{ d, lado, alto, color, pos }],                   // pos: ese mismo sitio en el mundo
  cosas: [{ que: 'muro', d, lado, medio: 4, largo: 0.5, alto: 1, mueve: (s) => lado }],
  madeja: true,                                               // la gigante persigue en este tramo
  paso: (e, dt, di) => {},                                    // opcional, para lo que no quepa arriba: se llama en cada paso fijo
  mira: (ve, aspecto) => camara, final: { pos, target, fov }, // opcionales, como ahora
};
```

`medio`: media anchura; `largo`: medio grosor a lo largo; `alto`: por encima se pasa. `mueve(s)`, si está, da el lado en cada segundo del tramo y tiene que ser una función pura. Tipos de `que`:

| `que` | Qué hace |
| --- | --- |
| `muro` | se salta o se revienta con turbo |
| `duro` | se salta; no se revienta |
| `oveja` | de frente, empujón; por encima, rebote |
| `bota` | almiar, bloque de slime…: por encima lanza muy alto (`fuerza`, m/s, 17 si no se dice); de frente se esquiva |
| `turbo` | tira en el suelo: 0,8 s de turbo |
| `aro` | se cruza por dentro (`alto` es la altura del centro, `medio` el radio): 0,6 s de turbo |

Las que se rompen o ya se han usado: `juego.gastada(i)`, con `i` su sitio en `forma.cosas`. Cada tramo dibuja sus cosas; hasta entonces las dibuja el juego en feo (`cosas.js`).

**Nuevo en `juego.ve`:** `derrapa` (-1, 0 o 1: hacia dónde), `chispa` (0 a 2, lo cargado), `turbo` (segundos que quedan), `vueltas` (trucos de este salto), `giraEnAire` (true mientras gira), `total`, `reloj` (segundos de toda la carrera), `caza: { d, lejos, giro, radio }` (la gigante: metro en el que va, metros hasta Brinco, radianes rodados), `fantasma: { tramo, d, lado, alto, voltereta }` o `null`. Estados nuevos: `'tropieza'`, `'liado'` (rueda con la gigante). `voltereta` va de 0 a 2π y vuelve a empezar en cada vuelta. `d`, `lado` y `alto` valen ya en los tres tramos.

**Avisos nuevos:** `derrapa`, `chispa` (`nivel`), `derrape` (`nivel`, `turbo`: al soltarlo), `pelo` (`i`: por los pelos), `truco` (`vueltas`, `turbo`), `tortazo`, `rompe` (`i`), `choca` (`i`), `bota` (`i`, `que2`), `turbo`, `aro`, `lia`, `escupe`, `portal`, `peligro` (la gigante está a menos de 8 m), `meta` (`tiempo`, `medalla`, `record`).

### Quién hace qué ahora

| Hilo | Qué |
| --- | --- |
| Juego | reglas, `prado/forma.js`, cámara, marcador, fantasma, récord |
| Brinco | madejas pequeñas y la gigante (dentro de `prado/`), ovejas, tropiezo, liado y turbo del modelo, y `prado/zona.js` entera |
| Túnel | paisaje del prado con el hilo de Brinco; en `tunel/forma.js`, aros, agujas y rutas altas |
| Casa | el camino por el mundo de cubos hasta la puerta, unos 50 s |
| Sonido | trucos, turbo, golpes y la gigante, que se oye venir por detrás |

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

A y D o flechas de lado, ESPACIO para saltar y girar, R para volver a empezar, ESC para salir. En móvil, pulgar izquierdo mueve y pulgar derecho salta. En un tramo sin `curva` se anda libre con W A S D, como antes.

## Topes

Los del motor: 14 ms de gráfica por fotograma en el Mac, 40 MB por zona, 25 MB por fichero. Brinco con Ana, hasta 6 MB y 120.000 triángulos de cerca.

## Paseo y carrera

Se abre en paseo (`calma: true`, `ve.calma`); con V, el botón o `?modo=carrera` se pasa a la carrera, desde el principio. `P`, el botón o cambiar de pestaña lo paran.

- El paseo es la misma simulación a pasos de 1/60 con el reloj a 0,4 (`?ritmo=`), y a 0,3 en el túnel. Todo lo que se mueve se lee de `juego.ve`, que va interpolado: quien cuente pasos irá a saltos.
- En paseo `ve.caza` y `ve.fantasma` son `null`, chocar es un bote y no hay cronómetro ni medallas.
- Cámara del paseo, en `creaCalmada` (`camara.js`): horizonte recto, sin temblor ni desenfoque, y nunca más de unos 35 grados por segundo reales. Los `rizos` de una forma (`{ de, a, pos, centro }`) se miran enteros desde `pos`.
- `vistas: [{ de, a, mira, atras, sube, peso, fov, funde, gira }]`: metros donde la cámara se abre hacia algo grande. `gira`, cuánto puede irse Brinco hacia el borde, de 0 a 1.
- En la carrera nada tapa a Brinco: la cámara sube por encima de la bola, y donde no puede, la bola se pinta detrás de la cámara (`sinTapar`).
- El volumen de todo es `VOLUMEN`, en `sonido/index.js`.
