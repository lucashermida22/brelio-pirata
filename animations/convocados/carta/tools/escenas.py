"""Qué se esculpe en cada carta. Medidas en la carta de 1536 x 2304. Un modelo pone el punto `centro` en `px`, a `esc` píxeles por unidad."""
import json, math, sys
W, H = 1536, 2304
C, P, F, J = '/animations/convocados/', '/animations/convocados/personajes/glb/', '/media/convocados/figuras/', '/media/convocados/jordi/'
D = '/animations/dragon/three/hecho/valle/dragon.glb'

def toma(piezas, centro, px, esc, desde=(0, 0, 1), arriba=(0, 1, 0), fondo=20):
    return dict(piezas=piezas, centro=centro, desde=desde, arriba=arriba, alto=H / esc, fondo=fondo, w=W, h=H, corre=[(W / 2 - px[0]) / esc, (px[1] - H / 2) / esc])

g = math.radians(74)
MARCO = {
    'cabeza': toma([dict(glb=D, clip='sentado', t=1, gira={'mandibula': [20, 0, 0]})], [0, 4.2, 3], (768, 262), 275, fondo=40),
    'ala': toma([dict(glb=D, clip='asoma', t=1, solo='.')], [-6.2, 4.35, 0], (150, 470), 205, desde=[.1, .45, 1], arriba=[math.sin(g), math.cos(g), 0], fondo=60),
    'garra': toma([dict(glb=D, clip='sentado', t=1)], [-.85, -2.6, 3], (225, 1760), 235, desde=[0, .6, 1], fondo=40),
}
HEROES = {
    'alex': [toma([dict(glb=P + 'alex-poza.glb', clip='escena', t=4)], [.03, .1, 0], (768, 1440), 1050, desde=[0, .2, 1])],
    'pol': [toma([dict(glb=F + 'pol-cubos.glb', clip='pone', t=1.5)], [0, 1, 0], (760, 1400), 580, desde=[.12, .12, 1])],
    'joan': [toma([dict(glb=F + 'joan-cubos.glb', clip='pica', t=.2)], [0, 1.2, 0], (800, 1340), 680, desde=[.12, .08, 1])],
    'ana': [toma([dict(glb=P + 'ciervo-cubos.glb', clip='engorda', t=.1)], [0, 1.2, 0], (1165, 1230), 520, desde=[-.55, .15, 1]),
            toma([dict(glb=F + 'ana-cubos.glb', clip='galletas', t=.5)], [0, 1.2, 0], (690, 1350), 650, desde=[.12, .1, 1])],
    'alvaro': [toma([dict(glb=P + 'alvaro-moto.glb', clip='escena', t=5), dict(glb=C + 'alvaro/assets/moto.glb')], [0, 1, 0], (768, 1365), 720, desde=[-.25, .14, 1])],
    'mati': [toma([dict(glb=C + 'mati/assets/mati.glb', clip='escena5', t=8, solo='Stand')], [0, 1.6, 0], (768, 1110), 720),
             toma([dict(glb=C + 'mati/assets/mati.glb', clip='escena5', t=8, solo='Mati', quita='careta')], [0, 1.35, 0], (768, 1390), 720)],
    'lucas': [toma([dict(glb=C + 'orbita/assets/cohete.glb', solo='Morro|Cuerpo|Cola')], [-1.3, .3, 0], (1130, 1130), 300, arriba=[.32, 1, 0]),
              toma([dict(glb=F + 'lucas-orbita.glb', clip='escena', t=0, quita='cristal|piel|pelo')], [0, .1, 0], (790, 1190), 800, desde=[.1, 0, 1])],
    'jordi': [toma([dict(glb=J + 'puesto.glb', solo='Pincho')], [0, 1, 0], (1500, 1370), 900),
              toma([dict(glb=J + 'jordi.glb', clip='escena', t=.5)], [0, 1.35, 0], (690, 1360), 1000, desde=[.1, 0, 1])],
}
if __name__ == '__main__':
    q = sys.argv[1:] or ['marco', *HEROES]; s = {}
    for n in q: s.update(MARCO if n == 'marco' else {f'{n}-{i}': t for i, t in enumerate(HEROES[n])})
    print(json.dumps(s))
