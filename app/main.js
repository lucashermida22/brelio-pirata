// Arranque de Lerelio: estilos, datos (Worker o localStorage), animaciones y rutas.
import './styles/base.css';
import './styles/app.css';
import './styles/recursos.css';
import { recupera } from './pwa/actualiza.js';
import { initPwa } from './pwa/index.js';
import { $, toast } from './util.js';
import { state } from './state.js';
import * as api from './api.js';
import { loadAnimations, initRuntime, warmAll } from './versus/runtime.js';
import { initUI, render, showTeams } from './ui.js';
import { initRecursos, showRecursos } from './recursos.js';
import { initPulse } from './pulse/index.js';
import { getVolume, setVolume } from './volume.js';
import { askWhoLeaves } from './despedida.js';
import { showStats } from './stats.js';
import { initChuleta } from './chuleta/index.js';
import { initPrecarga } from './precarga/index.js';
import './styles/despedida.css';

// «Recursos» es una página más: #recursos. El resto es la agenda.
function route() {
  const rec = location.hash === '#recursos', st = location.hash === '#estadisticas', other = rec || st;
  document.body.dataset.view = rec ? 'recursos' : st ? 'stats' : 'app';
  $('#recursosView').hidden = !rec;
  $('#statsView').hidden = !st;
  $('#app').hidden = other;
  $('#heroSec').hidden = other;
  $('#storiesSec').hidden = other;
  $('#navRecursos').setAttribute('aria-current', rec ? 'page' : 'false');
  $('#navStats').setAttribute('aria-current', st ? 'page' : 'false');
  if (rec) { showRecursos(); window.scrollTo(0, 0); }
  if (st) { showStats(); window.scrollTo(0, 0); }
}

// Modo «key» del Worker: pide la clave del grupo
function askGroupKey(retry) {
  return new Promise((resolve) => {
    const k = window.prompt(retry ? 'Clave incorrecta. Prueba otra vez:' : 'Clave del grupo:');
    resolve(k && k.trim() ? k.trim() : null);
  });
}

async function boot() {
  api.onAuthRequired(askGroupKey);
  initRuntime();
  const [, mode] = await Promise.all([loadAnimations(), api.init()]);
  state.players = await api.listPlayers();
  if (mode === 'remote' && !state.players.length) state.players = await api.seedPlayers(state.players).catch(() => []);
  if (mode === 'remote') {
    api.migrateLegacy(state.players).then(async (changed) => { if (changed) { state.players = await api.listPlayers(); render(); } }).catch(() => {});
  } else {
    document.body.dataset.backend = 'local';
  }
  initUI();
  // Ajustes: volumen general
  { const pop = $('#ajustesPop'), r = $('#vol'), out = $('#volVal'), show = () => { out.textContent = Math.round(getVolume() * 100) + '%'; };
    r.value = Math.round(getVolume() * 100); show();
    $('#ajustes').addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; });
    document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target)) pop.hidden = true; });
    r.addEventListener('input', () => { setVolume(r.value / 100); show(); }); }
  $('#leave').addEventListener('click', askWhoLeaves);
  initRecursos();
  initPulse();   // la onda de color de los botones que no hacen nada
  initChuleta(); // el botón del pie: Mati te da los atajos
  initPrecarga(); // y su pareja: bajar todas las animaciones de una vez
  addEventListener('hashchange', route);
  route();
  recupera(showTeams);   // si se acaba de recargar por una versión nueva
  initPwa().catch((e) => console.warn('[pwa]', e));
  warmAll(state.animPref !== 'random' ? state.animPref : null);
  window.__brelio = { state, api, showTeams };   // para depurar desde la consola
  if (mode === 'local') console.info('[brelio] Sin Worker: jugadores y pachangas en localStorage.');
}

boot().catch((e) => { console.error(e); toast('Algo ha fallado al arrancar'); });
