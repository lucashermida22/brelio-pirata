# python3 tools/vuelo.py <alvaro-dragon.json>  → assets/dragon-vuelo.json
# Parte del recorrido que da el hilo del tráiler y cambia dos cosas: baja un poco entre 2,3 y 3,6 s para que se le vea la cabeza,
# y en la rave lo trae delante de la torre, de canto, porque a la altura original la torre lo tapaba y las alas daban en las paredes.
import json, math, os, sys
d = json.load(open(sys.argv[1]))['dragon']; fps = 30
suave = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (x - a) / (b - a))))
def giro(eje, a): s = math.sin(a / 2); return [eje[0] * s, eje[1] * s, eje[2] * s, math.cos(a / 2)]
def por(a, b): (x, y, z, w), (X, Y, Z, W) = a, b; return [w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z]
pos, quat = [], []
for i, (p, q) in enumerate(zip(d['pos'], d['quat'])):
    s = i / fps; p = [p[0], p[1] - 1.7 * suave(1.9, 2.6, s) * (1 - suave(3.3, 3.8, s)), p[2]]; k = suave(5.2, 6.35, s)
    if k > 0:
        r = [.7 * math.sin(s * 1.3), 11.2 + .5 * math.sin(s * 2.1), 50 + 2.4 * (s - 6)]; m = por(giro([0, 1, 0], .10 * math.sin(s * 1.3 + 1)), por(giro([1, 0, 0], .22 * (1 - suave(5.6, 6.8, s)) - .05), giro([0, 0, 1], .95 + .10 * math.sin(s * 1.7))))
        p = [a + (b - a) * k for a, b in zip(p, r)]; g = 1 if sum(a * b for a, b in zip(q, m)) >= 0 else -1; q = [a + (g * b - a) * k for a, b in zip(q, m)]; n = math.hypot(*q); q = [a / n for a in q]
    pos.append([round(a, 4) for a in p]); quat.append([round(a, 5) for a in q])
json.dump({'fps': fps, 'pos': pos, 'quat': quat}, open(os.path.join(os.path.dirname(__file__), '../assets/dragon-vuelo.json'), 'w'), separators=(',', ':'))
