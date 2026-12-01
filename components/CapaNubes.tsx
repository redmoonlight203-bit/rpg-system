'use client';
// Capa visual de las zonas del tablero (primitiva «Zona»): las casillas de una zona se funden en una sola masa.
// Cada zona se dibuja en capas SVG independientes (sombra, cuerpo, luz y, en la tormenta, relámpagos) que derivan
// despacio con transform/opacity; con movimiento reducido quedan quietas. Solo decoración: no recibe clics.
import {useId,useMemo} from 'react';
import type {AspectoZona,ColorZona,ZonaTablero} from '../lib/zonas';

const COLOR:Record<ColorZona,{cuerpo:string;luz:string;sombra:string}>={
 blanco:{cuerpo:'#e9eef5',luz:'#ffffff',sombra:'#3a4658'},
 gris:{cuerpo:'#a9b3bf',luz:'#e3e8ee',sombra:'#262d38'},
 azul:{cuerpo:'#8fbbe8',luz:'#e4f1ff',sombra:'#1d3352'},
 violeta:{cuerpo:'#3d2f5e',luz:'#9a86d0',sombra:'#0d0818'},
 dorado:{cuerpo:'#e6c977',luz:'#fff3c9',sombra:'#4a3712'},
 rojo:{cuerpo:'#c96a6c',luz:'#ffd1d1',sombra:'#3d1013'},
 verde:{cuerpo:'#8fcb9f',luz:'#e3ffe9',sombra:'#143522'},
};
/** Azar determinista por casilla: la nube no cambia de forma al volver a dibujarse. */
function azar(semilla:string){let h=2166136261;for(let i=0;i<semilla.length;i++){h^=semilla.charCodeAt(i);h=Math.imul(h,16777619);}
 return ()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return ((h>>>0)%10000)/10000;};}
type Bocanada={x:number;y:number;r:number};
function bocanadas(z:ZonaTablero):Bocanada[]{
 const r:Bocanada[]=[],dentro=new Set(z.celdas),niebla=z.aspecto==='niebla';
 for(const k of z.celdas){
  const [cx,cy]=k.split(',').map(Number),rnd=azar(z.uid+k),x0=cx*100+50,y0=cy*100+50;
  // Núcleo de la casilla: sin huecos dentro de la masa.
  const fuera=[[0,-1],[1,0],[0,1],[-1,0]].filter(([dx,dy])=>!dentro.has(`${cx+dx},${cy+dy}`));
  const esquina=fuera.length>=2&&fuera.some(([dx])=>dx!==0)&&fuera.some(([,dy])=>dy!==0);
  const hx=esquina?fuera.reduce((t,[dx])=>t-dx*14,0):0,hy=esquina?fuera.reduce((t,[,dy])=>t-dy*14,0):0;
  r.push({x:x0+hx,y:y0+hy,r:esquina?58:74});
  for(let i=0;i<(niebla?1:2);i++)r.push({x:x0+(rnd()-.5)*54,y:y0+(rnd()-.5)*46,r:niebla?56+rnd()*16:36+rnd()*24});
  // Borde: bocanadas que sobresalen; arriba, más grandes (copas de cúmulo).
  for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
   if(dentro.has(`${cx+dx},${cy+dy}`)||esquina&&rnd()<.5)continue;
   const arriba=dy===-1&&!niebla,radio=arriba?40+rnd()*26:28+rnd()*18;
   r.push({x:x0+dx*(34+rnd()*10)+(dy?(rnd()-.5)*50:0),y:y0+dy*(arriba?40:30)+(dx?(rnd()-.5)*50:0),r:radio});
  }
 }
 return r;
}
/** Bocanadas sueltas para la textura esponjosa (no alineadas a la rejilla). */
function copos(z:ZonaTablero):Bocanada[]{
 const r:Bocanada[]=[];
 for(const k of z.celdas){const [cx,cy]=k.split(',').map(Number),rnd=azar(z.uid+'c'+k);
  for(let i=0;i<4;i++)r.push({x:cx*100+50+(rnd()-.5)*92,y:cy*100+50+(rnd()-.5)*88,r:20+rnd()*26});}
 return r;
}
function rayos(z:ZonaTablero):string[]{
 const rnd=azar(z.uid+':rayo'),lista=z.celdas.filter((_,i)=>i%2===0).slice(0,5);
 return lista.map(k=>{const [cx,cy]=k.split(',').map(Number);let x=cx*100+30+rnd()*40,y=cy*100+8;const p=[`${x},${y}`];
  for(let i=0;i<6;i++){x+=(rnd()-.5)*44;y+=20+rnd()*12;p.push(`${Math.round(x)},${Math.round(y)}`);}return p.join(' ');});
}
/** Caja de la zona en porcentaje del tablero (para el destello de la tormenta). */
function caja(z:ZonaTablero,columnas:number,filas:number):React.CSSProperties{
 const ps=z.celdas.map(k=>k.split(',').map(Number)),xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);
 const x0=Math.min(...xs),x1=Math.max(...xs)+1,y0=Math.min(...ys),y1=Math.max(...ys)+1;
 return {left:`${x0/columnas*100}%`,top:`${y0/filas*100}%`,width:`${(x1-x0)/columnas*100}%`,height:`${(y1-y0)/filas*100}%`};
}
function centro(z:ZonaTablero,columnas:number,filas:number){
 const ps=z.celdas.map(k=>k.split(',').map(Number));
 const x=ps.reduce((t,p)=>t+p[0]+.5,0)/ps.length,y=ps.reduce((t,p)=>t+p[1]+.5,0)/ps.length;
 return `${(x/columnas*100).toFixed(1)}% ${(y/filas*100).toFixed(1)}%`;
}
const ESTILO_CAPA:Record<AspectoZona,{cuerpo:number;luz:number;sombra:number;deriva:number}>={
 nube:{cuerpo:.62,luz:.55,sombra:.42,deriva:14},
 tormenta:{cuerpo:.82,luz:.42,sombra:.6,deriva:18},
 niebla:{cuerpo:.45,luz:.25,sombra:.18,deriva:10},
 campo:{cuerpo:.24,luz:.5,sombra:0,deriva:0},
 llamas:{cuerpo:.38,luz:.46,sombra:.56,deriva:0},
};

function Zona({z,columnas,filas,id}:{z:ZonaTablero;columnas:number;filas:number;id:string}){
 const puntos=useMemo(()=>bocanadas(z),[z]);
 const lineas=useMemo(()=>z.aspecto==='tormenta'?rayos(z):[],[z]);
 const copas=useMemo(()=>copos(z),[z]);
 const c=COLOR[z.color]||COLOR.gris,e=ESTILO_CAPA[z.aspecto]||ESTILO_CAPA.nube;
 const vb=`0 0 ${columnas*100} ${filas*100}`;
 const svg=(clase:string,hijos:React.ReactNode,extra:React.CSSProperties={})=>
  <svg className={`capa-nube ${clase}`} viewBox={vb} preserveAspectRatio="none" overflow="visible" aria-hidden="true" style={extra}>{hijos}</svg>;
 const ruido=`${id}-ruido`,suave=`${id}-suave`,brillo=`${id}-brillo`;
 if(z.aspecto==='llamas'){
  return <div className="capa-nubes-zona aspecto-llamas" aria-hidden="true">
   {svg('nube-cuerpo',z.celdas.map(k=>{
    const [x,y]=k.split(',').map(Number);
    return <image key={k} href="/arte/rei-gan/vfx/llama-suelo.webp" x={x*100-10} y={y*100-24} width={120} height={124}/>;
   }))}
  </div>;
 }
 if(z.aspecto==='campo'){
  return <div className="capa-nubes-zona aspecto-campo" style={{transformOrigin:centro(z,columnas,filas)}}>
   {svg('nube-cuerpo',<>
    <defs><filter id={brillo} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <g filter={`url(#${brillo})`} fill={c.cuerpo} fillOpacity={e.cuerpo} stroke={c.luz} strokeOpacity={.8} strokeWidth={3}>
     {z.celdas.map(k=>{const [x,y]=k.split(',').map(Number);return <rect key={k} x={x*100+4} y={y*100+4} width={92} height={92} rx={16}/>;})}
    </g></>)}
  </div>;
 }
 return <div className={`capa-nubes-zona aspecto-${z.aspecto}`} style={{transformOrigin:centro(z,columnas,filas),'--deriva':`${e.deriva}px`} as React.CSSProperties}>
  {e.sombra>0&&svg('nube-sombra',<>
   <defs><filter id={suave} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter></defs>
   <g filter={`url(#${suave})`} fill={c.sombra} opacity={e.sombra}>{puntos.map((p,i)=><circle key={i} cx={p.x} cy={p.y+16} r={p.r*1.02}/>)}</g></>)}
  {svg('nube-cuerpo',<>
   <defs>
    {/* Cuerpo: bocanadas fundidas, bordes deshilachados y suaves. */}
    <filter id={ruido} x="-30%" y="-30%" width="160%" height="160%">
     <feTurbulence type="fractalNoise" baseFrequency={z.aspecto==='niebla'?'0.006 0.018':'0.017'} numOctaves={3} seed={(z.uid.length*7)%97} result="t"/>
     <feDisplacementMap in="SourceGraphic" in2="t" scale={z.aspecto==='niebla'?46:36} xChannelSelector="R" yChannelSelector="G" result="d"/>
     <feGaussianBlur in="d" stdDeviation={z.aspecto==='niebla'?12:6}/>
    </filter>
    <radialGradient id={`${id}-cuerpo`} cx="50%" cy="40%" r="75%"><stop offset="0" stopColor={c.cuerpo}/><stop offset="1" stopColor={c.sombra} stopOpacity=".9"/></radialGradient>
   </defs>
   <g filter={`url(#${ruido})`} opacity={e.cuerpo} fill={c.cuerpo}>
    {puntos.map((p,i)=>z.aspecto==='niebla'
     ?<ellipse key={i} cx={p.x} cy={p.y} rx={p.r*1.25} ry={p.r*.62}/>
     :<circle key={i} cx={p.x} cy={p.y} r={p.r}/>)}
   </g></>)}
  {svg('nube-luz',<>
   <defs>
    <filter id={`${id}-luzf`} x="-40%" y="-40%" width="180%" height="180%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves={2} seed={(z.uid.length*11)%83} result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="14" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="2.5"/></filter>
    <radialGradient id={`${id}-copo`} cx="42%" cy="34%" r="62%"><stop offset="0" stopColor={c.luz} stopOpacity=".95"/><stop offset=".55" stopColor={c.luz} stopOpacity=".45"/><stop offset="1" stopColor={c.cuerpo} stopOpacity="0"/></radialGradient>
    <radialGradient id={`${id}-hondo`} cx="50%" cy="70%" r="60%"><stop offset="0" stopColor={c.sombra} stopOpacity=".55"/><stop offset="1" stopColor={c.sombra} stopOpacity="0"/></radialGradient>
   </defs>
   <g filter={`url(#${id}-luzf)`} opacity={e.luz*1.6}>
    {copas.map((p,i)=><circle key={'h'+i} cx={p.x+4} cy={p.y+p.r*.55} r={p.r*1.05} fill={`url(#${id}-hondo)`}/>)}
    {copas.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={p.r} fill={`url(#${id}-copo)`}/>)}
   </g></>)}
  {lineas.length>0&&svg('nube-rayos',<>
   <defs><filter id={`${id}-rayof`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
   <g filter={`url(#${id}-rayof)`} fill="none" stroke="#f7f1ff" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
    {lineas.map((l,i)=><polyline key={i} points={l} className="nube-rayo" style={{animationDelay:`${-((i*1.3)%5)}s`}}/>)}
   </g></>)}
  {z.aspecto==='tormenta'&&<div className="nube-destello" aria-hidden="true" style={caja(z,columnas,filas)}/>}
 </div>;
}

export default function CapaNubes({zonas,columnas,filas}:{zonas:ZonaTablero[];columnas:number;filas:number}){
 const base=useId().replace(/:/g,'');
 if(!zonas.length)return null;
 return <div className="capa-nubes" aria-hidden="true" style={{gridColumn:`1 / span ${columnas}`,gridRow:`1 / span ${filas}`}}>
  {zonas.map((z,i)=><Zona key={z.uid} z={z} columnas={columnas} filas={filas} id={`${base}-z${i}`}/>)}
 </div>;
}
