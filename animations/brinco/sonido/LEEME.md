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
| `falsa.js` | partida de mentira, con los mismos avisos |
| `oye.html` | página de prueba; «Partida sola» la juega entera |
| `prueba.mjs` | juega una partida, la graba sin altavoces y comprueba capas, dibujos y techo |
| `tools/musica.py`, `tools/efectos.py` | componen y hacen todos los sonidos |

## Qué suena

- **Prado.** Empieza una guitarra. Entran la melodía (1 madeja de 30), el ritmo (desde 3), la segunda voz (desde 9) y la fiesta (desde 18). Va por proporción: sirve con cualquier número de madejas.
- **Túnel.** Un arreglo del mismo tema por dibujo: `foto` lana, `manga` tinta, `neon` y `grabado`. El cambio cae en la corchea siguiente, 145 ms como mucho. Cuantas más madejas, más lleno.
- **Cubos y casa.** Ocho bits mientras se convierte (`ve.cubos` de 0 a 1), golpe al caer y la música de la casa. Los dos golpes en la puerta son los dos primeros tiempos de la frase final.
- **Madejas y campanas** cantan notas del acorde que suena, y las madejas seguidas suben.
- **Ana** dice una frase cada 6 segundos como mucho y se corta con el tolón. Es una voz de catálogo, no imita a nadie.

## Lo que lee además del contrato

`ve.aPuerta`, metros hasta el cencerro. Si no está, Ana no dice «no, no, no» antes de entrar; lo demás funciona igual.

## Sincronía

Los efectos se disparan con el aviso de la partida, así que no acumulan retraso. Las capas de un tramo arrancan en la misma muestra. Brinco no va con guion, por eso tiene su propio `AudioContext` y no cuelga del reloj de Noche de Selecciones. `son.pulso()` da el compás que se está oyendo, por si algo tiene que moverse a tiempo.

## Rehacer sonidos

`python3 tools/musica.py --solo neon,neon-extra` rehace solo esas capas (necesita `fluidsynth` y sus bancos). `python3 tools/efectos.py` rehace los efectos en 12 s y necesita las tomas de partida, que están en los ficheros del proyecto (`brinco/sonido/tomas/`) y no van al repositorio.
