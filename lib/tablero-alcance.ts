// Tablero de alcance del Yunque: traduce un dibujo sobre la cuadrícula (casillas pintadas, ficha del lanzador
// arrastrada, dibujo desplazado) a `AlcanceHabilidad` y viceversa. Sin React: lo prueban los tests.
import type {AlcanceHabilidad} from './creacion';
import {areaDesde} from './combate';
import {DIRECCIONES_PATRON,girarPatron,MAX_RADIO_PATRON,type CasillaPatron} from './patron-area';

/** Radio visible del tablero: 15 × 15 casillas con el lanzador en el centro. */
export const RADIO_TABLERO=7;
export type Celda=CasillaPatron;
export type ModoGolpe='paso'|'llegada';
export type TipoMovimiento='dash'|'salto'|'teletransporte';
export type VistaAlcance={
 /** Casillas pintadas, relativas al lanzador (0,0). */
 pintadas:Celda[];
 /** Dibujo lanzado a distancia: casilla del tablero donde está su ancla. `null` = nace del lanzador. */
 ancla:Celda|null;
 /** Distancia de lanzamiento (puede superar el tablero visible). */
 alcance:number;
 /** Ficha fantasma: fin del movimiento del lanzador, siempre sobre el eje → tras soltarla. */
 destino:Celda|null;
 casillas:number;
 modo:ModoGolpe;
 tipo:TipoMovimiento;
 ancho:number;
 orientacion:'fija'|'apuntar';
 /** Nombre de la forma clásica de la que viene (aún no convertida a dibujo). */
 nativa?:string;
};

export const clave=(c:Celda)=>c.x+','+c.y;
export const dentroTablero=(c:Celda)=>Math.abs(c.x)<=RADIO_TABLERO&&Math.abs(c.y)<=RADIO_TABLERO;
export const manhattan=(c:Celda)=>Math.abs(c.x)+Math.abs(c.y);
export const chebyshev=(c:Celda)=>Math.max(Math.abs(c.x),Math.abs(c.y));
const unicas=(cs:Celda[])=>[...new Map(cs.filter(dentroTablero).map(c=>[clave(c),{x:c.x,y:c.y}])).values()];
const lado=RADIO_TABLERO*2+1,dim={columnas:lado,filas:lado};
const abs=(c:Celda)=>({x:c.x+RADIO_TABLERO,y:c.y+RADIO_TABLERO});
const rel=(c:Celda)=>({x:c.x-RADIO_TABLERO,y:c.y-RADIO_TABLERO});
const NOMBRES:Record<string,string>={circulo:'círculo',cuadrado:'cuadrado',linea:'línea',cono:'cono',cruz:'cruz'};

/** Casillas del trayecto recto del lanzador hasta el destino (sin la de salida), ensanchado `ancho`. */
export function franjaRecorrido(destino:Celda,ancho=0):Celda[]{
 const pasos=chebyshev(destino),base:Celda[]=[];
 for(let i=1;i<=pasos;i++)base.push({x:Math.round(destino.x*i/pasos),y:Math.round(destino.y*i/pasos)});
 const res:Celda[]=[];
 for(const b of base)for(let dx=-ancho;dx<=ancho;dx++)for(let dy=-ancho;dy<=ancho;dy++)if(Math.abs(dx)+Math.abs(dy)<=ancho)res.push({x:b.x+dx,y:b.y+dy});
 return unicas(res).filter(c=>c.x||c.y);
}

/** Gira todo el dibujo `k` octantes (45°) alrededor del lanzador sin perder casillas. */
export function girarOctantes(cs:Celda[],k:number):Celda[]{
 const d=DIRECCIONES_PATRON[((k%8)+8)%8];
 return cs.map(c=>girarPatron(c,{x:0,y:0},{x:d.x,y:d.y}));
}
export const octanteDe=(c:Celda)=>(Math.round(Math.atan2(c.y,c.x)/(Math.PI/4))+8)%8;

function formaNativa(t:AlcanceHabilidad,centro:Celda):Celda[]{
 return areaDesde(abs({x:0,y:0}),abs(centro),{...t,forma:t.forma},dim).map(rel);
}
const anclaVisible=(alcance:number,cs:Celda[])=>{
 const derecha=cs.length?Math.max(...cs.map(c=>c.x)):0;
 return {x:Math.max(1,Math.min(alcance,RADIO_TABLERO-Math.max(0,derecha))),y:0};
};

export function vistaDesdeAlcance(t:AlcanceHabilidad|undefined,soloDesplazamiento=false):VistaAlcance{
 const base:VistaAlcance={pintadas:[],ancla:null,alcance:t?.alcance??1,destino:null,casillas:0,modo:'llegada',tipo:'dash',ancho:0,orientacion:t?.patron?.orientacion??'apuntar'};
 if(!t)return base;
 if(soloDesplazamiento){
  const n=Math.max(1,t.alcance);
  return {...base,destino:{x:Math.min(n,RADIO_TABLERO),y:0},casillas:n};
 }
 const m=t.movimiento_lanzador,patron=t.forma==='personalizada'?t.patron?.casillas??[]:null;
 if(m){
  const destino={x:Math.min(m.casillas,RADIO_TABLERO-1),y:0},tipo:TipoMovimiento=m.tipo==='carrera'?'dash':m.tipo;
  const mov={...base,destino,casillas:m.casillas,tipo,orientacion:'apuntar' as const};
  if(t.origen_area==='recorrido'){
   const ancho=m.ancho||0,extra=patron?patron.map(c=>({x:c.x+destino.x,y:c.y+destino.y})):[];
   return {...mov,modo:'paso',ancho,pintadas:unicas([...franjaRecorrido(destino,ancho),...extra])};
  }
  if(t.origen_area==='aterrizaje'){
   const pintadas=patron?patron.map(c=>({x:c.x+destino.x,y:c.y+destino.y})):formaNativa(t,destino);
   return {...mov,modo:'llegada',pintadas:unicas(pintadas),nativa:patron?undefined:NOMBRES[t.forma]};
  }
  return {...mov,modo:'llegada'};
 }
 if(patron){
  if(t.origen_area&&t.origen_area!=='lanzador'){
   const ancla=anclaVisible(t.alcance,patron);
   return {...base,ancla,alcance:t.alcance,pintadas:unicas(patron.map(c=>({x:c.x+ancla.x,y:c.y+ancla.y})))};
  }
  return {...base,alcance:0,pintadas:unicas(patron)};
 }
 if(t.forma==='individual')return {...base,alcance:Math.max(t.alcance,0)};
 if(t.origen_area==='lanzador'||t.forma==='linea'||t.forma==='cono'){
  const centro=t.origen_area==='lanzador'?{x:0,y:0}:{x:1,y:0};
  return {...base,alcance:0,pintadas:unicas(formaNativa(t,centro)),orientacion:t.forma==='linea'||t.forma==='cono'?'apuntar':'fija',nativa:NOMBRES[t.forma]};
 }
 const radio=t.forma==='cuadrado'?Math.ceil((t.tamano-1)/2):t.tamano;
 const ancla={x:Math.max(1,Math.min(t.alcance,RADIO_TABLERO-radio)),y:0};
 return {...base,ancla,alcance:t.alcance,pintadas:unicas(formaNativa(t,ancla)),orientacion:'fija',nativa:NOMBRES[t.forma]};
}

const limitar=(cs:Celda[])=>cs.filter(c=>Math.abs(c.x)<=MAX_RADIO_PATRON&&Math.abs(c.y)<=MAX_RADIO_PATRON);

/** Convierte el tablero en datos. Conserva lo que el tablero no decide (afecta, color, empuje, derribo…). */
export function alcanceDesdeVista(v:VistaAlcance,previo:AlcanceHabilidad|undefined,soloDesplazamiento=false):AlcanceHabilidad{
 const comun={afecta:previo?.afecta??'enemigos',color:previo?.color,desplazamiento:previo?.desplazamiento,derribo:previo?.derribo,afecta_lanzador:previo?.afecta_lanzador} satisfies Partial<AlcanceHabilidad>;
 if(soloDesplazamiento)return {...comun,alcance:Math.max(1,Math.min(30,v.casillas||1)),forma:'individual',tamano:0};
 const golpe=previo?.movimiento_lanzador?.alcance_golpe;
 if(v.destino){
  const casillas=Math.max(1,Math.min(30,v.casillas));
  if(v.modo==='paso'){
   const franja=new Set(franjaRecorrido(v.destino,v.ancho).map(clave));
   const extra=limitar(v.pintadas.filter(c=>!franja.has(clave(c))&&(c.x||c.y)).map(c=>({x:c.x-v.destino!.x,y:c.y-v.destino!.y})));
   const tipo=previo?.movimiento_lanzador?.tipo==='carrera'?'carrera':'dash';
   const movimiento_lanzador={tipo,casillas,alcance_golpe:golpe??0,ancho:Math.max(0,Math.min(2,v.ancho))} as const;
   return extra.length
    ?{...comun,alcance:casillas,forma:'personalizada',tamano:0,origen_area:'recorrido',movimiento_lanzador,patron:{orientacion:'apuntar',casillas:extra}}
    :{...comun,alcance:casillas,forma:'linea',tamano:Math.min(12,casillas),origen_area:'recorrido',movimiento_lanzador};
  }
  const relativas=limitar(v.pintadas.map(c=>({x:c.x-v.destino!.x,y:c.y-v.destino!.y})));
  const movimiento_lanzador={tipo:v.tipo,casillas,alcance_golpe:golpe??1};
  if(!relativas.length)return {...comun,alcance:casillas+movimiento_lanzador.alcance_golpe,forma:'individual',tamano:0,movimiento_lanzador};
  return {...comun,alcance:casillas+1,forma:'personalizada',tamano:0,origen_area:'aterrizaje',movimiento_lanzador,patron:{orientacion:'apuntar',casillas:relativas}};
 }
 if(!v.pintadas.length)return {...comun,alcance:Math.max(1,Math.min(60,v.alcance||1)),forma:'individual',tamano:0};
 if(v.ancla){
  const relativas=limitar(v.pintadas.map(c=>({x:c.x-v.ancla!.x,y:c.y-v.ancla!.y})));
  return {...comun,alcance:Math.max(1,Math.min(60,v.alcance)),forma:'personalizada',tamano:0,origen_area:'objetivo',patron:{orientacion:v.orientacion,casillas:relativas}};
 }
 return {...comun,alcance:0,forma:'personalizada',tamano:0,origen_area:'lanzador',patron:{orientacion:v.orientacion,casillas:limitar(v.pintadas)}};
}

/** Al soltar la ficha del lanzador: orienta el dibujo hacia → y decide si golpea a su paso o al llegar. */
export function soltarLanzador(v:VistaAlcance,destino:Celda):VistaAlcance{
 if(!destino.x&&!destino.y)return {...v,destino:null,casillas:0,nativa:undefined};
 const k=(8-octanteDe(destino))%8;
 const giradas=unicas(girarOctantes(v.pintadas,k));
 const d={x:chebyshev(destino),y:0};
 const pintadas=new Set(giradas.map(clave));
 const enRuta=franjaRecorrido(d).filter(c=>pintadas.has(clave(c))).length;
 const modo:ModoGolpe=enRuta>=Math.ceil(d.x/2)?'paso':'llegada';
 // Un dibujo pegado al lanzador que no rodea el destino viaja con él: «salta y golpea alrededor al caer».
 const rodea=giradas.some(c=>Math.abs(c.x-d.x)<=1&&Math.abs(c.y)<=1);
 const pintadasFinales=modo==='llegada'&&!v.ancla&&giradas.length&&!rodea?unicas(giradas.map(c=>({x:c.x+d.x,y:c.y}))):giradas;
 let ancho=0;
 if(modo==='paso')for(const a of [2,1])if(giradas.some(c=>c.x>=1&&c.x<=d.x&&Math.abs(c.y)===a)){ancho=a;break;}
 return {...v,pintadas:pintadasFinales,ancla:null,destino:d,casillas:d.x,modo,ancho,orientacion:'apuntar',tipo:modo==='paso'&&v.tipo!=='dash'?'dash':v.tipo,nativa:undefined};
}

/** Mueve el dibujo entero: si vuelve a pegarse al lanzador deja de ser un área lanzada. */
export function moverDibujo(v:VistaAlcance,delta:Celda):VistaAlcance{
 if(!delta.x&&!delta.y)return v;
 const pintadas=unicas(v.pintadas.map(c=>({x:c.x+delta.x,y:c.y+delta.y})));
 const previa=v.ancla??{x:0,y:0},ancla={x:previa.x+delta.x,y:previa.y+delta.y};
 if(!ancla.x&&!ancla.y)return {...v,pintadas,ancla:null,alcance:0,nativa:undefined};
 return {...v,pintadas,ancla,alcance:Math.max(1,manhattan(ancla)),nativa:undefined};
}

const CON_ARTICULO:Record<string,string>={circulo:'un círculo',cuadrado:'un cuadrado',linea:'una línea',cono:'un cono',cruz:'una cruz'};
const MOVS:Record<string,string>={dash:'Dash',salto:'Salto',teletransporte:'Teletransporte',carrera:'Carrera'};
const AFECTA:Record<string,string>={enemigos:'enemigos',aliados:'aliados',todos:'todos',yo:'solo el lanzador'};
const plural=(n:number,s:string)=>`${n} ${s}${n===1?'':'s'}`;
/** Frase corta para el nodo plegado y el propio tablero. */
export function fraseAlcance(t:AlcanceHabilidad,efecto?:{efecto?:string;portal?:unknown}):string{
 if(efecto?.efecto==='desplazamiento'||efecto?.portal)return `${efecto.portal?'Cruza un umbral':'Se desplaza'} hasta ${plural(t.alcance,'casilla')} sin gastar movimiento.`;
 const dibujo=t.forma==='personalizada'?plural(t.patron?.casillas.length??0,'casilla'):null;
 const forma=dibujo?`un dibujo de ${dibujo}`:t.forma==='individual'?'un objetivo':`${CON_ARTICULO[t.forma]??t.forma} de ${t.tamano}`;
 const m=t.movimiento_lanzador;
 let base:string;
 if(m){
  const mov=`${MOVS[m.tipo]} de ${plural(m.casillas,'casilla')}`;
  base=t.origen_area==='recorrido'?`${mov} que golpea a su paso${m.ancho?` (franja de ${m.ancho*2+1})`:''}${dibujo?` y ${forma} al final`:''}`
   :t.origen_area==='aterrizaje'?`${mov} y golpea ${forma} al llegar`:`${mov} y golpea a un objetivo a ${plural(m.alcance_golpe,'casilla')}`;
 }else if(t.forma==='individual')base=`Un objetivo a ${plural(t.alcance,'casilla')}`;
 else if(dibujo)base=t.origen_area&&t.origen_area!=='lanzador'?`Dibujo de ${dibujo} lanzado a ${plural(t.alcance,'casilla')}`:`Dibujo de ${dibujo} desde el lanzador`;
 else base=`${forma[0].toUpperCase()+forma.slice(1)} ${t.origen_area==='lanzador'?'alrededor del lanzador':t.forma==='linea'||t.forma==='cono'?'desde el lanzador':`a ${plural(t.alcance,'casilla')}`}`;
 return `${base} · ${AFECTA[t.afecta]??t.afecta}.`;
}
