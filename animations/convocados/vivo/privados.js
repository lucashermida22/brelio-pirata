// La carpeta se lee solo en esta pestaña. No se guarda ni se envía al servidor.
const raiz = '/media/convocados/';
const ficheros = new Map();
const clave = (url) => {
  const u = new URL(url, location.href);
  return u.origin === location.origin && u.pathname.startsWith(raiz)
    ? decodeURIComponent(u.pathname.slice(raiz.length)) : null;
};
export function privados(prefijo) {
  return [...ficheros].filter(([k]) => k.startsWith(prefijo));
}
export function rutaLocal(url) {
  const archivo = ficheros.get(clave(url));
  return archivo ? URL.createObjectURL(archivo) : url;
}
export function conectar(lista) {
  if (!lista?.length || ficheros.size) return;
  for (const [k, f] of lista) ficheros.set(k, f);
  const red = self.fetch.bind(self);
  self.fetch = (input, config) => {
    const k = clave(input instanceof Request ? input.url : input);
    if (k === null) return red(input,config);
    const f = ficheros.get(k);
    if (!f) return Promise.resolve(new Response(null,{status:404}));
    const tipo = f.type || (/\.webp$/i.test(k) ? 'image/webp' : 'application/octet-stream');
    const metodo = config?.method || input.method || 'GET';
    return Promise.resolve(new Response(metodo === 'HEAD' ? null : f, {
      headers: {'Content-Type':tipo,'Content-Length':String(f.size)},
    }));
  };
}

export async function preparar(s,nav) {
  const disponibles = await Promise.all(['cubos/normal.json','llamada.mp4'].map(async k=>{
    const r = await fetch(raiz+k,{method:'HEAD'}).catch(()=>null);
    return r?.ok && !/html/i.test(r.headers.get('content-type')||'');
  }));
  if (disponibles.every(Boolean)) return;
  const inicio = s.querySelector('button');
  inicio.hidden = nav.hidden = true;
  const panel = document.createElement('div');
  panel.style.cssText='max-width:440px;padding:24px;text-align:center;line-height:1.55';
  panel.innerHTML='<h1>La última Arenita</h1><p>Elige la carpeta privada «convocados» para ver la película completa. Los archivos se quedan en tu dispositivo.</p><input type="file" webkitdirectory multiple aria-label="Carpeta convocados"><p role="status"></p>';
  s.append(panel);
  const selector=panel.querySelector('input');
  selector.onchange=()=>{
    const archivos=new Map();
    for(const f of selector.files){
      const k=f.webkitRelativePath.split('/').slice(1).join('/');
      if (/^(cubos|figuras|jordi|cartas|recortes)\/[^/]+\.(glb|gz|json|bin|hdr|webp|jpe?g|png|ktx2|dat|avif)$/i.test(k) || k==='cancion-alvaro-corta.wav' || k==='llamada.mp4') archivos.set(k,f);
    }
    if(!['cubos/normal.json','figuras/mati.glb','jordi/jordi.glb','llamada.mp4'].every(k=>archivos.has(k))){
      panel.querySelector('[role=status]').textContent='Faltan archivos. Elige la carpeta que contiene cubos, figuras, jordi y llamada.mp4.';
      return;
    }
    conectar([...archivos]);
    panel.remove();
    inicio.hidden=nav.hidden=false;
  };
}
