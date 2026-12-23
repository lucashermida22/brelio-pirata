- `crowd_a.webp`, `crowd_n.webp`: impostores del público horneados con `tools/bake_crowd.py` a partir de los avatares y animaciones de Microsoft Rocketbox (© Microsoft, licencia MIT, https://github.com/microsoft/Microsoft-Rocketbox).
- `grass_a.webp`, `grass_n.webp`: césped propio, generado y horneado con `tools/bake_grass.py`.

## Helicóptero EC-LOL (`heli.pack`, `heli_*.webp`)
- Modelo, pintura y rotulación propios (`tools/heli/`). Rótulos con Inter (SIL OFL 1.1).
- Tripulación: avatares `Pilot_Male_01`, `Male_Adult_12` y `Female_Adult_05` y clip `m_sit_chair_idle_neutral_01` de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), licencia MIT.

## Rótulos y camisetas (`hud/fonts/saira*.woff2`)
- Tipografía [Saira](https://github.com/Omnibus-Type/Saira) (Omnibus-Type), licencia SIL OFL 1.1 (`hud/fonts/OFL.txt`), recortada a los caracteres que se usan.
- Una letra por selección para nombres y dorsales (`hud/fonts/pais/`): Fugaz One, Changa One, Righteous, Limelight, Poller One, Abril Fatface, Germania One, Cinzel, Bungee, Russo One, Anton, Dela Gothic One, Reem Kufi, Lilita One, Skranji, Caesar Dressing y Staatliches (SIL OFL 1.1) y Ultra (Apache 2.0). Autores en `hud/fonts/pais/LICENCIAS.txt`; recortadas y renombradas con `tools/letras.py`.
- Camisetas, marcas, parches, banderas y rótulos: dibujo propio en canvas. Las marcas de ropa son inventadas.

## Escudos (`escudos.webp`)
- Montaje propio con un guiño por país (`tools/escudos/`). No son los escudos de las federaciones: parten de la heráldica de cada Estado.
- Piezas heráldicas: paquete [coat-of-arms](https://www.npmjs.com/package/coat-of-arms) 6.5.0 (licencia MIT del paquete). Sus SVG salen en su mayoría de Wikimedia Commons, cada uno con su propia licencia, que no hemos comprobado uno a uno. Los leones ingleses, de [flag-icons](https://github.com/lipis/flag-icons) 7.9.0 (MIT).
- Gallo, laureles y silbato: [game-icons.net](https://game-icons.net) (CC BY 3.0), recoloreados. Jarra, pretzel, mano, queso, tulipán, pierogi y pepinillo: [Noto Emoji](https://github.com/googlefonts/noto-emoji) (© Google, Apache 2.0), retocados.
- **players.pack, players-*.webp** — cuerpos, cabezas y movimientos de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (licencia MIT, © Microsoft Corporation): Sports_Male_02/03/04, Male_Adult_01/12/16 y clips `m_idle_*`, `m_walk_*`, `m_run_*`, `m_cheer_*`, `m_claphands_*`, `m_dancing_*`, `m_wave_*`. Marcas originales eliminadas; UV de la equipación, pliegues, oclusión y poses a mano con `tools/players_*.py`.

## Huevo «dep» (`dep.pack`, `dep-*.webp`)
- Portadores: avatares `Business_Male_01`, `Business_Male_03` y `Business_Male_05` de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (© Microsoft Corporation, licencia MIT), retocados con `tools/dep_people.py`. Son personajes genéricos, no retratan a nadie.
- Sombreros, gafas, flor, ataúd, placa, bastón, pétalos y coreografía: propios, generados por código.

## Efectos (`fx-*.webp`)
- Humo, llamarada y fuegos artificiales: simulación propia con `tools/fx.py`, sin material ajeno.

## Sonido (`media/selecciones/*.mp3`, `audio/`)
- Efectos, ambientes, narrador (voz sintética, no imita a nadie) y `victoria-propia.mp3`: generados para este proyecto con ElevenLabs; letra propia.
- `himno-propio.mp3`: arreglo propio a la manera de «Zadok the Priest» de G. F. Händel (1727, dominio público), escrito a nota en `tools/musica.py`. `dep.mp3`: tema original.
- Instrumentos de lo escrito a nota: [MuseScore General](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) (licencia MIT) y FluidR3 GM (© Frank Wen, licencia MIT), con FluidSynth.
- `entrada-xx.mp3` y `salida-xx.mp3`: temas originales, escritos a nota en `tools/paises.py`. No citan canciones de ningún Mundial.
- `sintonias.mp3`: sintonías originales de las escenas secretas, escritas a nota en `tools/sintonias.py`, con los mismos instrumentos y el mismo público que lo demás.
- `himno-xx.mp3`: arreglo y grabación propios sobre melodías de dominio público. Las notas de es fr en de it nl hr mx jp pl se leyeron del paquete npm [anthem-scores](https://www.npmjs.com/package/anthem-scores) 0.1.1 (MIT; partituras de Wikipedia y Wikisource, CC BY-SA 4.0, y la de Croacia, de Rabanus Flavus, CC0); br (F. M. da Silva, 1831) y no (R. Nordraak, 1864), de tablaturas públicas; sc es «Scotland the Brave», tradicional. ar, pt, uy, co y ma son piezas inventadas, no sus himnos.
- **Grabaciones comerciales, dos:** `himno.mp3` (fragmento de la cabecera de la UEFA Champions League 2020/21) y `victoria.mp3` (fragmento de la canción de victoria, que Joan pidió que fuera «Superestrella», de Aitana). Los ficheros los aportó Joan, que dice que tienen permiso para usarlas; ese permiso no está en el repositorio ni lo hemos visto. Si hubiera que quitarlas, `audio/README.md` explica cómo volver a las propias.

## Afición del plano de calle (`gente.pack`, `gente_c.webp`, `gente_n.webp`)
- Avatares `Male_Adult_17`, `Male_Adult_01`, `Female_Adult_02` y `Female_Adult_05` y clips `m_walk_neutral`, `m_walk_cool_01`, `f_walk_neutral`, `f_walk_stroll_01`, `m_cheer_05` y `f_cheer_04` de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), licencia MIT, © Microsoft Corporation. Bufandas y banderas de capa propias (`tools/gente_build.py`).

## Figurantes del fondo (`gags.pack`, `gags-*.webp`)
- Avatares `Security_Male_01`, `Medical_Male_03`, `Gardener_Male_01`, `Sports_Male_03` y `Male_Adult_08` y sus clips `m_*` de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (© Microsoft Corporation, licencia MIT), retocados con `tools/gags_build.py`. Personajes genéricos, ninguna persona real.
- Atrezo (`world/gags-cosas.js`): propio, generado por código.

## Huevo «alex» (`alex-*.pack`, `alex-*.webp`)
- Avatares genéricos y clips `m_*` y `f_*` de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (© Microsoft Corporation, licencia MIT), retocados con `tools/alex_people.py`: ninguno retrata a nadie. La foto de Alex es la del selector de la app (`media/jugadores/p1.jpg`), plana y sin tocar, en una careta de cartón. Las caretas de las dos bailarinas (`assets/alex-careta1.webp` y `alex-careta2.webp`) son la cabeza de dos amigos, recortada y sin retocar; la escena solo les da más luz.
- Jacuzzi, villa, islotes, mar, cafetera, elefante, láseres y pantallas: propios, generados por código.
- `media/selecciones/alex.mp3`: música, efectos y el grito del gol, con voz sintética (no imita a nadie), generados para este proyecto con ElevenLabs y mezclados con `tools/alex_sonido.py`.

## Huevo «lucas» (`lucas.pack`, `lucas-*.webp`, `media/selecciones/lucas.mp3`)
- Cuerpo genérico: avatar `Medical_Male_03` y clips `m_*` de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (© Microsoft Corporation, licencia MIT), retocado con `tools/lucas_build.py`: no retrata a nadie. Las caras son las fotos de la app, planas y sin tocar.
- Consola, túnel, imanes, vaca, bici, carteles, corazón y silueta: propios, generados por código.
- Sonido: narrador con voz sintética de ElevenLabs («Juanjo Energico»), público y golpes de las tomas del proyecto; música y efectos propios, sintetizados en `tools/lucas_audio.py`.

## Huevo «sarrio» (`sarrio.pack`, `media/selecciones/sarrio.mp3`)
- El sarrio (malla, pelo, esqueleto y movimientos): propio, generado por código con `tools/sarrio.py`.
- Sonido: jota instrumental, pezuñas, silbido y balido generados para este proyecto con ElevenLabs; público, locutor, helicóptero y balón de las tomas del proyecto; golpes y muelles sintetizados en `tools/sarrio_sonido.py`, que lo mezcla todo.

## Ana en su especial («ana», «jaca»)
- `ana-persona.pack`, `ana-persona-*.webp`: cuerpo genérico, avatar `Female_Adult_08` y clips `f_*` de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (© Microsoft Corporation, licencia MIT), con la camiseta repintada en `tools/ana_persona.py`. No retrata a nadie: la cara va en una careta con su foto.
- `media/selecciones/ana-foto.jpg`: foto de Ana que ha dado Joan, solo encuadrada.

## La Sagrada Familia por fuera (`sagrada-fuera.pack`, `sagrada-piedra.webp`)
- Basílica, esculturas, andamio y grúas: modelo propio generado por código (`tools/sagrada_fuera.py`, `sagrada_fachadas.py`, `sagrada_piezas.py`). Las fotos solo se han mirado; ninguna es textura.
- `sagrada-piedra.webp`: mezcla de los materiales [hacked_concrete](https://polyhaven.com/a/hacked_concrete) y [granular_concrete](https://polyhaven.com/a/granular_concrete) de Poly Haven (CC0).
- El cielo es `ana-cielo.webp`, ya acreditado. El barrio se monta en `sagrada/fuera.js`.
- `sagrada-dentro.pack`, `sagrada-vidrio.webp`, `sagrada-luz.webp`: propios, generados con `tools/sagrada_dentro.py` (geometría, dibujo de las vidrieras y luz cocida). Medidas y número de puntas de las columnas, del blog de la Sagrada Família; las fotos de la nave solo se miraron, no hay ninguna dentro.
- `sagrada-grano.webp`: grano de piedra a partir de tres texturas CC0 de [Poly Haven](https://polyhaven.com) (`seaside_rock`, `worn_rock_natural_01`, `rock_2`), preparado con `tools/sagrada_grano.py`.

## Mujer que reza (`sagrada-rezo*`)
- Es una persona inventada. La malla base del cuerpo y sus formas son de [MakeHuman](https://github.com/makehumancommunity/makehuman) (malla y formas con licencia CC0). La postura, la ropa, el pelo, las texturas y el movimiento son propios: `tools/sagrada_rezo.py` y `tools/rezo_*.py`. El pelo usa el atlas propio `ana-jinete-pelo.webp`.

## Chuleta de atajos (`media/chuleta/entrada.mp3`)
- Música, voz sintética (no imita a nadie) y sonido de cartas generados para este proyecto con ElevenLabs, mezclados con `tools/chuleta_sonido.py`.
- Pulso contra Mati (`media/chuleta/pulso-musica.mp3` y `pulso-voces.mp3`): música y voz sintética generadas para este proyecto con ElevenLabs. Los golpes se hacen al vuelo en `app/chuleta/pulso.js`.
