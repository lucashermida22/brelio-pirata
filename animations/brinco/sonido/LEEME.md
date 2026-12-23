# Sonido de Brinco

Música propia que crece con las madejas y cambia con el dibujo, y efectos que contestan al jugador. Usa `motor/sonido/`.

```js
const son = creaSonido(juego);      // empieza a cargar
son.arranca();                      // desde una tecla o un toque
son.cuadro(dt, camara);             // en cada fotograma; camara: { pos, target }
son.para();                         // al salir: se apaga en 0,3 s y lo suelta todo
```

| Fichero | Qué es |
|---|---|
| `index.js` | qué suena con cada aviso de la partida y cuánto se oye cada capa |
| `tomas.js` | direcciones de los sonidos |
| `falsa.js` | carrera de mentira, con los mismos avisos y sin gráfica |
| `voz.js` | la voz de casa de Ana: qué dice en cada momento y cuánto calla |
| `oye.html` | página de prueba; «Carrera sola» la corre entera |
| `prueba.mjs` | corre una carrera, la graba sin altavoces y comprueba capas, dibujos, turbo, peligro y techo |
| `tools/musica.py`, `tools/efectos.py` | componen y hacen todos los sonidos |
| `tools/tomas.py` | rehace `tomas.js` con lo que haya en `assets/` |

## Qué suena

- **Persecución.** Debajo de cada tramo va una capa de caza a doble velocidad. Con `ve.turbo` se abre otra encima en 40 ms y se va al acabar.
- **La madeja gigante** rueda detrás del oído, a la distancia de `ve.caza.lejos`, y da un bote cada cuarto de vuelta. Desde 15 m entra la capa de peligro y baja el resto de la música; a 4 m está entera. Cae a los 0,5 s de empezar.
- **Prado.** Empiezan las guitarras y se suman melodía, ritmo, segunda voz y fiesta según `total / de`. En carrera está todo dentro con la mitad de las madejas.
- **Túnel.** Un arreglo del mismo tema por dibujo: `foto` lana, `manga` tinta, `neon` y `grabado`. El cambio cae en la corchea siguiente, 145 ms como mucho.
- **Torre, nether y casa.** Cada una tiene su arreglo y se enlazan en el tiempo siguiente, sin perder el paso. En el camino a la casa vuelve el tema del prado entero.
- **Trucos.** Cada vuelta en el aire suena más aguda, y al caer bien suena un arpegio más largo cuantas más vueltas.
- **Meta.** Los dos golpes en la puerta son los dos primeros tiempos de la frase final. La medalla suena en el medio compás siguiente al aviso `meta`, y después queda la música de la casa hasta que se repite.
- **Ana** calla al menos 5 segundos entre dos frases y no repite ninguna antes de 25. En el repositorio es una voz de catálogo, no imita a nadie. Con `npm run dev`, si están los ficheros de `voz-ana/` (git no los mira), habla solo la voz de casa, con más pausa: 14 segundos callada, salvo lo que solo se dice una vez.

Es carrera si `ve` trae `giraEnAire`. Sin él suena como un paseo: sin prisa, con cubos y caída en el tejado de la casa.

## Lo que lee además del contrato

- `ve.aPuerta`, metros hasta el cencerro. Si no está, Ana no dice «no, no, no» antes de entrar.
- `bota.que2`: `'oveja'` bala; con cualquier otro valor suena a paja.
- El aviso `gigante`, opcional, para que el golpe de la madeja al caer coincida con la imagen.
- Volver a entrar en el prado desde el prado no corta la música.

## Sincronía

Los efectos se disparan con el aviso de la partida, así que no acumulan retraso. Las capas de un tramo arrancan en la misma muestra. Brinco no va con guion, por eso tiene su propio `AudioContext` y no cuelga del reloj de Noche de Selecciones. `son.pulso()` da el compás que se está oyendo, por si algo tiene que moverse a tiempo.

## Rehacer sonidos

`python3 tools/musica.py --solo neon,neon-extra` rehace solo esas capas (necesita `fluidsynth` y sus bancos). `python3 tools/efectos.py` rehace los efectos en 18 s y necesita las tomas de partida, que están en los ficheros del proyecto (`brinco/sonido/tomas/`) y no van al repositorio.
