"""El reloj del especial de Ana, leído de ana/tiempos.json (lo escribe quien pone las cámaras; aquí solo se lee).

T[id] principio de cada plano · F[id] su instante fuerte · C[id] sus cortes · FIN duración
nuevo(s) pasa un segundo del primer guion (82 s, el de la partitura y las locuras) al reloj de ahora, por tramos rígidos
VOZ [(desde, hasta, suma)] de la toma de narración: cada trozo suena en toma + suma, sin estirar
"""
import json, os
RUTA = os.environ.get('RELOJ') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ana', 'tiempos.json')
J = json.load(open(RUTA)); T = {p['id']: p['t'] for p in J['planos']}; F = {p['id']: p['fuerte'] for p in J['planos']}; C = {p['id']: p['cortes'] for p in J['planos']}
FIN, VOZ, VOZ0 = J['fin'], J['voz'], 5.40      # VOZ0: dónde entraba la toma en el primer guion
def nuevo(s):
    a, b = [x for x in J['tramos'] if x[1] <= s + 1e-6][-1] if s >= J['tramos'][0][1] else J['tramos'][0]; return a + s - b
def voz(s):
    """lo mismo para algo que va pegado a la narración"""
    q = s - VOZ0; return q + ([v for v in VOZ if v[0] <= q + 1e-6] or VOZ[:1])[-1][2]
