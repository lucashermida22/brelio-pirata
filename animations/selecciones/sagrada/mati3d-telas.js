// Las telas del Mati 3D, dibujadas a tinta. mati3d.js llama a tela() para las zonas 1 (negro: camiseta, fajín y cuello), 2 (blanco: pantalón) y 9 (forro morado)
//   c: color ya sombreado, se modifica · N, V: normal y mirada · li, os, tin: luz, sombra y tinta de la paleta · m: cuánta luz (0..1, corte en `corte`) · ao: hueco (0..1)
//   también a mano: vOP (posición en reposo, metros), vUV, vCol (g: ao, b: surco), uSol, uTrama
export const TELA = `
void tela(int z,inout vec3 c,vec3 N,vec3 V,vec3 li,vec3 os,vec3 tin,float m,float corte,float ao){
 float nv=max(dot(N,V),0.),d=dot(N,uSol)*.5+.5;
 if(z==2){ float e=max(fwidth(m),.004); c=mix(c,vec3(1.),smoothstep(.90-e,.90+e,m)*.7); }
 if(z==1){ float f=pow(1.-nv,2.5); c=mix(c,li*2.2+vec3(.02,.02,.05),smoothstep(.42,.50,f*(.4+d))); }
}`;
export const telas = () => ({});      // uniformes propios de las telas (texturas, si hacen falta)
