# Créditos del mundo grande

Fotos de suelo y roca de [Poly Haven](https://polyhaven.com), licencia CC0, reducidas y con el brillo igualado por `tools/suelos.py`:
marble_cliff_01, marble_cliff_03, aerial_rocks_02, rocky_terrain_02, forest_ground_04, coast_sand_05, snow_field_aerial, leafy_grass, marble_cliff_04 y marble_cliff_05.

La zona Sierra (`assets/yosemite/`) es el valle de Yosemite, preparada por `tools/yosemite.py` a partir de:

- Relieve: U.S. Geological Survey, 3D Elevation Program, 1 m (CA_YosemiteNP_2019_D19) y 1/3 de segundo. Dominio público.
- Altura de los árboles: High Resolution Canopy Height Maps, Meta y World Resources Institute. CC BY 4.0.
- Color del suelo: contiene datos modificados de Copernicus Sentinel de 2023.

En las demás zonas el relieve se genera con código. Los árboles y los matorrales vienen de `motor/webgpu/arboles/`, y las montañas de fuera del valle, de `motor/webgpu/lejos/`: sus fuentes están allí. La hierba se genera con código de este repositorio.

Lo que se ve a pocos metros, de [Poly Haven](https://polyhaven.com), licencia CC0:

- Suelo y roca (`tools/cerca.py`): rocky_trail, forest_leaves_04, forrest_ground_01, rock_face_03.
- Matas, helechos, brotes y rocas sueltas (`tools/matas.py`): shrub_02, shrub_03, fern_02, rock_moss_set_01.
