// node juego.cjs salida.jpg prado 200 "{z:1}" "ve=>({pos,target,fov,near,far})" [ancho alto fotogramas]      foto del juego entero, sin tarjeta gráfica. Antes: npx vite --port 5399. Con - usa la cámara del juego
const { chromium } = require('playwright');
(async()=>{ const [sale,tramo,pasos,tecl,cam,w=640,h=400,ult=4]=process.argv.slice(2);
 const b=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=swiftshader']}),p=await b.newPage({viewport:{width:+w,height:+h}});let n=0;
 p.on('console',m=>{if(m.type()==='error'&&n++<4)console.log(m.text().slice(0,600))});p.on('pageerror',e=>console.log('PAG',e.message));
 const c0=Date.now();await p.goto(`http://localhost:5399/animations/brinco/ver.html?prueba&escala=1&desde=${tramo}`);await p.waitForFunction('window.b',null,{timeout:170000});const c1=Date.now();
 await p.evaluate(`(async()=>{const b=window.b;b.m.tam(${w},${h},1);const T=(${tecl});${cam!=='-'?`const C=(${cam});b.camara.vista=(ve)=>C(ve);`:''}
  b.pasa(T,${pasos}-${ult}-60);for(let i=60+${+ult};i>0;i--){b.pasa(T,1);if(i<=${ult}){while(b.pinta(i===${ult}?.5:undefined)===false)await b.m.espera();await b.m.espera();}else b.m.pieza('brinco')?.mueve.paso(b.partida.estado(0),1/60);}})()`);
 await p.screenshot({path:sale,type:'jpeg',quality:92});console.log(sale,c1-c0,Date.now()-c1);await b.close();})();
