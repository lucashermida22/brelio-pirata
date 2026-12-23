// Mati en modo JoJo dentro de «sagrada»: primera vez (mati, posa, sepia), segunda (para, poses, stand, zawarudo, punos, listo) y el estilo, que también usa la visita a la rave.
// Contrato: docs/SAGRADA-PIEZAS.md. Mientras un plano no esté aquí, sagrada.js sigue con el anterior.
//   estilo-jojo.js: tinta, tramas y colores · jojo-cosas.js: la figura con sus poses y las letras ゴ
import './jojo.css';
import { m4, lerp, lerp3, clamp, smooth, norm, sub } from '../engine/math.js';
import { coloca } from '../memes/cosas.js';
import { crearEstilo } from './estilo-jojo.js';
import { figuraDeSiempre, crearLetras } from './jojo-cosas.js';

// marcas dentro de cada plano, en segundos: las comparte la mezcla de sonido
export const J1 = { posa: { ficha: .72 }, sepia: { bicho: .25, quieto: .85 } };

export async function crearJojo(D) {
  const { E, K, T, A, Mu, Ti, Pp, Fu, AGUA } = D, estilo = crearEstilo(E), fig = figuraDeSiempre(K, A, Mu), Le = await K.pieza('letras go', () => crearLetras(E, 14)); await estilo.lista;
  const LILA = [.36, .10, .62], ROJA = [.72, .03, .06];
  const go = (lista, ojo, u, c, k = 1) => { K.ve(Le, true); Le.vacia(); lista.forEach(([p, h, g], i) => Le.flota(i, p, h * k, ojo, u, c, g)); Le.sube(); };
  const [X0, Y0, Z0] = AGUA, ALTO = Y0 + 3.3;      // dónde se queda parado en el aire

  const planos = {
    // 1 · Cae del cielo. En cuanto asoma, todo pasa a tinta y colores imposibles
    mati(u, v) {
      const w = T.posa - u, y = ALTO + 24 * w + 3 * w * w, giro = v * 3.4 - 1.4; D.sinJug(); Fu.hueco(0); fig.pose('caida', u).pon({ pos: [X0, y, Z0], yaw: 1.2 + .8 * Math.sin(v * 2), cab: -1.15 + .45 * Math.sin(u * 3), ala: giro * .35 }).muleta([Math.sin(u * 5), Math.cos(u * 5), .4]);
      const k = smooth(0, 1, v / 1.78), pos = [X0 + lerp(6.2, 4.6, k), y - lerp(3.2, .2, k), Z0 + lerp(3.4, 2.2, k)]; D.sombra(X0, y, Z0, 6);
      D.cam = K.tiembla(D.c_(pos, [X0 - .3, y + lerp(1.7, .95, k), Z0 - .5], lerp(50, 44, k), { roll: lerp(-.22, .16, k) }), u, .35);
      go([[[X0 - 2.6, y + 2.9, Z0 + 2.3], 1.15, .15], [[X0 - 2.2, y + 1.9, Z0 - 2.9], 1.4, -.1], [[X0 - 3.4, y + .1, Z0 - 3.6], 1.0, .2], [[X0 - 3.2, y - .7, Z0 + 3.3], .85, -.2]], pos, u, LILA, smooth(.25, .5, v));
      estilo.pon(D.post, { k: clamp((v - .10) / .42), paleta: 0, caras: [fig.cara()], caja: [[X0 - 5, y - 3, Z0 - 5], [X0 + 4, y + 5, Z0 + 5]], centro: [.5, .52], giro: v * 1.1, lineas: .9 });
      D.di(u, T.mati + .3, () => D.rot('grito abajo chico2', '¡MATI!'));  D.di(u, T.posa - .04, D.fuera);
    },
    // 2 · A tres metros del agua se queda quieto. Pose, muleta al sol y su ficha
    posa(u, v) {
      D.sinJug(); Fu.hueco(0); const y = ALTO + .06 * Math.sin(v * 1.6), golpe = Math.exp(-v * 7); fig.pose('heroe', v).pon({ pos: [X0, y - .2, Z0], yaw: 1.62, ala: -.26, cab: -.10 }).muleta([-.30, .80, -.52]);
      const k = smooth(0, 1, v / 2.72), pos = [X0 + lerp(3.5, 2.9, k), Y0 + lerp(2.0, 2.4, k), Z0 + lerp(.8, .1, k)]; D.sombra(X0, y + .5, Z0, 6);
      D.cam = K.tiembla(D.c_(pos, [X0, y + 1.06, Z0 - lerp(.95, .8, k)], lerp(46, 43, k) + 16 * golpe, { roll: .07 }), u, 1.2 * golpe);
      go([[[X0 - 1.2, y + 2.05, Z0 + 1.35], .52, .15], [[X0 - .5, y + .72, Z0 + 1.0], .36, -.12], [[X0 - .7, y + .1, Z0 - 2.1], .46, .1]], pos, u, ROJA, smooth(0, .15, v));
      D.post.flash[3] = .5 * Math.exp(-v * 12);
      estilo.pon(D.post, { paleta: 1, caras: [fig.cara()], caja: [[X0 - 2.2, Y0 + .25, Z0 - 3.4], [X0 + 1.6, y + 4, Z0 + 3]], centro: [.52, .74], giro: v * .35, lineas: .7 * golpe });
      D.di(u, T.posa + J1.posa.ficha, () => D.rot('ficha', 'MATI', 'sin avión y sin prisa')); D.di(u, T.sepia - .04, D.fuera);
    },
    // 3 · Vuelve a caer, sale el bicho… y la imagen se queda en papel viejo. No se sabe si se lo ha comido
    sepia(u, v) {
      const Q = J1.sepia, t = Math.min(v, Q.quieto), w = t - Q.bicho, y = ALTO - .2 - 2.2 * t * t, s = smooth(Q.quieto - .02, Q.quieto + .10, v), sale = smooth(0, .55, w); D.sinJug(); Fu.hueco(0);
      fig.pose('caida', t * .8).pon({ pos: [X0 + 1.22, y + 1.12, Z0 + .80], yaw: .62, cab: -lerp(.2, 3.0, smooth(0, .6, t)), ala: .12 }).muleta([.8, .5, .5]);
      K.ve(Ti, w > 0); Ti.root.matrix = coloca(m4(), [X0, Y0 - 6.0 + 4.3 * sale, Z0 - 1.3], .62, .30 * sale); Ti.set({ boca: .1 + .95 * smooth(.12, .5, w), giro: 0, onda: .03, brasa: .9 }); Pp.set(w, [X0, Y0, Z0], 1); K.ve(Pp, w > 0); D.sombra(X0, 2, Z0, 9);
      const c = D.c_([X0 + 4.6, 1.5, Z0 + 6.6], [X0 - .5, lerp(3.7, 2.5, smooth(0, .7, t)), Z0 - .5], lerp(46, 42, clamp((v - Q.quieto) / 2))); D.cam = s > 0 ? c : K.tiembla(c, u, 1.5 * smooth(0, .15, w));
      const m = v > Q.quieto ? .30 * Math.exp(-(v - Q.quieto) * 14) : 0; D.post.flash[3] = m;
      estilo.pon(D.post, { paleta: 1, caras: s > 0 ? [] : [fig.cara()], caja: [[X0 - 4, Y0 + .1, Z0 - 5], [X0 + 4, 9, Z0 + 4]], centro: [.52, .55], sepia: s, giro: .3, lineas: .8 * (1 - s) });
      D.di(u, T.sepia + Q.quieto + .15, () => D.rot('flecha', 'CONTINUARÁ')); D.di(u, T.sepia + 2.95, D.fuera);
    },
  };
  return { planos, en: {}, relleno: { mati: .9, posa: 1.1, sepia: 1.1 }, piezas: [Le, Ti, A, Mu], fig, estilo,
    // viste(u, k, paleta, opciones): pone el estilo JoJo encima del plano que sea. k 0…1 lo hace entrar; opciones, las de estilo-jojo.js
    viste(u, k = 1, paleta = 0, x = {}) { estilo.pon(D.post, { k, paleta, giro: u * .6, ...x }); },
    sal() { E.cam.shift = null; },
  };
}
