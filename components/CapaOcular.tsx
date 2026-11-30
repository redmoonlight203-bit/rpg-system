'use client';
import type {CSSProperties} from 'react';
import {Eye, EyeOff, Radar} from 'lucide-react';
import OjoVisual from './OjoVisual';
import type {Posicion,VistaOcular,ObjetivoOcular} from '../lib/combate';
import {NOMBRE_DIRECCION,VECTOR_DIRECCION,CAMPOS_OCULARES,LADOS_OCULARES,direccionAtaque,parOcular,type AparienciaOjo,type ParOcular,type DireccionOcular} from '../lib/vision';
import {casillasHuella,centroHuella,type Huella} from '../lib/huellas-combate';
import './ocular.css';

const GIRO:Record<DireccionOcular,number>={n:0,ne:45,e:90,se:135,s:180,so:225,o:270,no:315};
const ETIQUETA_ATRIBUTO:Record<string,string>={vida:'Vida máx.',ph:'PH máx.',armadura:'ARM',bono_impacto:'Impacto',dano:'Daño',salvacion:'Salvación',iniciativa:'Iniciativa',movimiento:'Movimiento',fatiga:'Fatiga máx.',nivel:'Nivel'};
const IRIS_NATURAL:AparienciaOjo={color:'#706456',secundario:'#231c19',patron:'anillos',marcas:0,velo:0};

export function ParDeOjos({ojos,size=46,abriendo=false}:{ojos:ParOcular;size?:number;abriendo?:boolean}){
 return <span className="ocular-par" role="group" aria-label={abriendo?'Despertar ocular':'Ojos de la ficha'}>
  {(['izquierdo','derecho'] as const).map(lado=>{
   const ojo=ojos[lado];
   return <span key={lado} className={ojo?'is-despierto':'is-natural'} data-lado={lado}>
    <OjoVisual apariencia={ojo?.apariencia||IRIS_NATURAL} nombre={ojo?`${lado} · ${ojo.nombre}`:`${lado} · natural`} size={size} abriendo={abriendo}/>
   </span>;
  })}
 </span>;
}

/** Variables CSS del ojo principal (color e intensidad del velo). */
export function estiloOcular(vista?:VistaOcular|null,clave?:string):CSSProperties|undefined{
 const v=vista?.visiones.find(o=>o.clave===clave)||vista?.visiones[0];if(!v)return undefined;
 return {'--ojo':v.apariencia.color,'--ocular-opacidad':[0,.13,.23,.35][v.apariencia.velo]??.18} as CSSProperties;
}
/** Casillas desde las que golpear un punto débil: clave «x,y» → nombre del objetivo. */
export function casillasDebiles(vista:VistaOcular|null|undefined,fichas:{id:string;nombre:string;posicion:Posicion;huella?:Huella}[],columnas:number,filas:number):Map<string,string>{
 const r=new Map<string,string>();if(!vista)return r;
 for(const f of fichas){
  const objetivo=vista.objetivos[f.id];
  if(!objetivo?.puntos?.length)continue;
  const propia=casillasHuella(f,f.posicion),centro=centroHuella(f,f.posicion);
  const ocupadas=new Set(propia.map(p=>p.x+','+p.y));
  for(const d of objetivo.puntos)for(const p of propia){
   const v=VECTOR_DIRECCION[d],q={x:p.x+v.x,y:p.y+v.y},k=q.x+','+q.y;
   if(q.x<0||q.y<0||q.x>=columnas||q.y>=filas||ocupadas.has(k)||direccionAtaque(centro,q)!==d)continue;
   const premio=objetivo.premios?.[d]||objetivo.recompensa;
   r.set(k,premio?`${f.nombre} · ${premio}`:f.nombre);
  }
 }
 return r;
}
/** El premio que muestra el tablero coincide con el del lado desde el que se ataca. */
export function lineaOcular(vista:VistaOcular|null|undefined,objetivo:{id:string;posicion:Posicion;huella?:Huella},origen?:Posicion):string|null{
 const o=vista?.objetivos[objetivo.id];if(!o?.puntos?.length||!origen)return null;
 const d=direccionAtaque(centroHuella(objetivo,objetivo.posicion),origen);
 if(d&&o.puntos.includes(d))return `Punto débil desde el ${NOMBRE_DIRECCION[d]} · ${o.premios?.[d]||o.recompensa||'Sin premio'}`;
 return `Puntos débiles al ${o.puntos.map(p=>NOMBRE_DIRECCION[p]).join(', ')}`;
}

/** Marcas sobre una ficha vista por el ojo: flechas en sus lados débiles y un anillo si está analizada. */
export function MarcasOculares({objetivo}:{objetivo?:ObjetivoOcular}){
 if(!objetivo)return null;
 return <>{objetivo.detalle&&<span className="ocular-revelado" aria-hidden="true"/>}
  {!!objetivo.puntos?.length&&<span className="ocular-puntos" aria-hidden="true">{objetivo.puntos.map(d=><i key={d} className="ocular-punto" style={{left:`${50+VECTOR_DIRECCION[d].x*46}%`,top:`${50+VECTOR_DIRECCION[d].y*46}%`,'--giro':GIRO[d]+'deg'} as CSSProperties}/>)}</span>}</>;
}

/** Cabecera del ojo abierto: dibujo, nombre, turnos y conmutador de amenazas. */
export function HudOcular({vista,clave,onElegir,velo,onVelo,verAmenazas,onAmenazas}:{vista:VistaOcular;clave?:string;onElegir:(id:string)=>void;velo:boolean;onVelo:()=>void;verAmenazas:boolean;onAmenazas:()=>void}){
 const v=vista.visiones.find(o=>o.clave===clave)||vista.visiones[0];
 const vistos=Object.keys(vista.objetivos).length;
 const campo=CAMPOS_OCULARES.find(o=>o.valor===v.campo)?.nombre;
 const ventajas=[v.enfoque?.ventaja&&'Ventaja al atacar',v.enfoque?.ignora_cobertura&&'Ignora cobertura',v.enfoque?.desventaja_rival&&'Reflejos defensivos'].filter(Boolean);
 return <section className="ocular-hud" aria-label="Poderes oculares activos">
  <ParDeOjos ojos={parOcular(vista.visiones)} size={37}/>
  <div className="ocular-hud-resumen">
   {vista.visiones.length>1?<label><span>Ojo del velo</span>
    <select aria-label="Ojo del velo" value={v.clave} onChange={e=>onElegir(e.target.value)}>
     {vista.visiones.map(o=><option key={o.clave} value={o.clave}>{o.nombre}{o.origen?' · '+o.origen:''}</option>)}
    </select></label>:<strong>{v.nombre}</strong>}
   <small>{[LADOS_OCULARES.find(l=>l.valor===(v.lado||'ambos'))?.nombre,campo,v.alcance?`${v.alcance} casillas`:'Alcance ilimitado',
    v.restantes!==null?`${v.restantes} turno${v.restantes===1?'':'s'}`:'Sin límite de turnos',
    v.atravesar?'Atraviesa muros':''].filter(Boolean).join(' · ')}</small>
   <small>{vistos? `${vistos} ${vistos===1?'enemigo detectado':'enemigos detectados'}`:'Sin enemigos detectados'}
    {v.mantenimiento?` · ${v.mantenimiento.coste} ${v.mantenimiento.recurso} por turno`:''}</small>
   {!!ventajas.length&&<small className="ocular-ventajas">{ventajas.join(' · ')}</small>}
  </div>
  <div className="ocular-hud-controles">
   {!!vista.amenaza?.length&&<button type="button" aria-pressed={verAmenazas} onClick={onAmenazas}><Radar size={15}/> Amenazas</button>}
   {v.apariencia.velo>0&&<button type="button" aria-pressed={velo} onClick={onVelo}>{velo?<Eye size={15}/>:<EyeOff size={15}/>} Velo</button>}
  </div>
 </section>;
}

/** Lo que el ojo revela de la unidad enfocada. */
export function PanelOcular({nombre,objetivo,origen,posicion,huella}:{nombre:string;objetivo?:ObjetivoOcular;origen?:Posicion;posicion:Posicion;huella?:Huella}){
 if(!objetivo)return null;
 const d=objetivo.detalle,linea=lineaOcular({visiones:[],objetivos:{x:objetivo}},{id:'x',posicion,huella},origen);
 const atributos=d?.atributos?Object.entries(d.atributos).filter(([k])=>k in ETIQUETA_ATRIBUTO||!['vida_actual','corrupto'].includes(k)).sort(([a],[b])=>Number(b in ETIQUETA_ATRIBUTO)-Number(a in ETIQUETA_ATRIBUTO)).slice(0,14):[];
 return <section className="ocular-panel" aria-label={`Lo que ve tu ojo de ${nombre}`}>
  <header><Eye size={14} aria-hidden="true"/>Tu ojo ve a {nombre}</header>
  {linea&&<p className="ocular-debil">{linea}</p>}
  {!!objetivo.puntos?.length&&<div className="ocular-premios" aria-label="Premios por dirección">
   {objetivo.puntos.map(lado=><div key={lado}><strong>{NOMBRE_DIRECCION[lado]}</strong><span>{objetivo.premios?.[lado]||objetivo.recompensa||'Sin premio'}</span></div>)}
  </div>}
  {(d?.vida||d?.ph)&&<div className="ocular-atributos">
   {d.vida&&<span>Vida {Number(d.vida.actual.toFixed(1))}/{d.vida.max}</span>}
   {d.ph&&<span>PH {d.ph.actual}/{d.ph.max}</span>}
  </div>}
  {d?.tecnica_observada&&<p className="ocular-debil">Técnica observada · {d.tecnica_observada}</p>}
  {!!atributos.length&&<div className="ocular-atributos" aria-label="Atributos">{atributos.map(([k,x])=><span key={k}>{ETIQUETA_ATRIBUTO[k]||k.replaceAll('_',' ')} {x}</span>)}</div>}
  {!!d?.estados?.length&&<ul className="ocular-lista" aria-label="Estados">{d.estados.map((e,i)=><li key={i}>{e.nombre} <small>{e.restantes?`${e.restantes} turnos`:'sin límite'}</small></li>)}</ul>}
  {!!d?.acciones?.length&&<ul className="ocular-lista" aria-label="Acciones">{d.acciones.map((a,i)=><li key={i}>{a.nombre} <small>{a.resumen}{a.coste_ph?` · ${a.coste_ph} PH`:''}</small></li>)}</ul>}
  {!!d?.pasivas?.length&&<p className="ocular-debil">Pasivas: {d.pasivas.join(', ')}</p>}
 </section>;
}
