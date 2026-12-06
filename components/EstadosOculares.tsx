import type {CSSProperties} from 'react';
import {aspectoEstadoOcular} from '../lib/estados';

const FASES_OCULARES = {
 'rei-gan-despertado': {nombre:'Despertado', recurso:'despertado', color:'#ff826f'},
 'rei-gan-cristalizado': {nombre:'Cristalizado', recurso:'cristalizado', color:'#fa81c7'},
 'rei-gan-marchitado': {nombre:'Marchitado', recurso:'marchitado', color:'#d9cdff'},
} as const;

export function iconoOcular(recurso:string){
 return `/arte/rei-gan/iconos/${recurso}.png`;
}

export function marcasOculares(estados:readonly {id:string;clave?:string;restantes:number}[], entrada?:string){
 const fase=entrada&&Object.hasOwn(FASES_OCULARES,entrada)?FASES_OCULARES[entrada as keyof typeof FASES_OCULARES]:undefined;
 const marcas=estados.flatMap(e=>{
  const aspecto=aspectoEstadoOcular(e.clave||e.id);
  return aspecto?[{...aspecto,restantes:e.restantes}]:[];
 }).sort((a,b)=>a.prioridad-b.prioridad);
 return {fase,marcas};
}

export function MarcaOcular({icono,color,etiqueta,duracion,extras=0,fase=false}:{icono:string;color:string;etiqueta:string;duracion?:number;extras?:number;fase?:boolean}){
 return <span className={`ficha-ocular ${fase?'ficha-ocular-fase':'ficha-ocular-estado'}`} title={etiqueta} aria-hidden="true"
  style={{'--estado-ocular':color} as CSSProperties}>
  <img src={iconoOcular(icono)} alt="" loading="lazy"/>
  {duracion!==undefined&&duracion>0&&<b>{duracion}</b>}
  {extras>0&&<small>+{extras}</small>}
 </span>;
}
