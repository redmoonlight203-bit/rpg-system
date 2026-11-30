// Auditoría de llaves de atributo: qué claves están definidas, cuáles se usan y dónde.
// Una «huérfana» se usa en creaciones o personajes pero no existe en Estadísticas; una «sin uso» existe pero nada la usa.
import {ATRIBUTOS_COMBATE} from './etiquetas';

export type FuenteLlaves={id:string|number;nombre:string;tipo:'creacion'|'personaje';stats?:unknown;json?:unknown[]};
export type FilaLlave={clave:string;etiqueta:string|null;definida:boolean;derivada:boolean;usos:number;donde:string[];estado:'ok'|'huerfana'|'sin_uso'};
const DERIVADAS=new Set(ATRIBUTOS_COMBATE.map(a=>a.clave));
const NO_ATRIBUTO=new Set(['nivel']);
const VALIDA=/^[a-z_][a-z0-9_]*$/;

/** Claves usadas como atributo dentro de reglas y acciones (campos `atributo` a cualquier profundidad). */
export function atributosEnJson(v:unknown,salida=new Set<string>()):Set<string>{
 if(Array.isArray(v)){for(const x of v)atributosEnJson(x,salida);return salida;}
 if(v&&typeof v==='object')for(const [k,x] of Object.entries(v)){
  if(k==='atributo'&&typeof x==='string'&&VALIDA.test(x))salida.add(x);
  else atributosEnJson(x,salida);
 }
 return salida;
}

export function auditarLlaves(definidas:{clave:string;etiqueta:string}[],fuentes:FuenteLlaves[]):FilaLlave[]{
 const filas=new Map<string,FilaLlave>();
 const fila=(clave:string)=>{
  let f=filas.get(clave);
  if(!f){const def=definidas.find(d=>d.clave===clave);f={clave,etiqueta:def?.etiqueta??ATRIBUTOS_COMBATE.find(a=>a.clave===clave)?.nombre??null,definida:!!def,derivada:DERIVADAS.has(clave),usos:0,donde:[],estado:'ok'};filas.set(clave,f);}
  return f;
 };
 for(const d of definidas)fila(d.clave);
 for(const fuente of fuentes){
  const claves=new Set<string>();
  if(fuente.stats&&typeof fuente.stats==='object'&&!Array.isArray(fuente.stats))for(const [k,v] of Object.entries(fuente.stats))if(typeof v==='number'&&VALIDA.test(k)&&!NO_ATRIBUTO.has(k))claves.add(k);
  for(const j of fuente.json||[])atributosEnJson(j,claves);
  for(const k of claves){const f=fila(k);f.usos++;if(f.donde.length<5)f.donde.push(`${fuente.tipo==='personaje'?'Personaje':'Creación'} «${fuente.nombre}»`);}
 }
 for(const f of filas.values())f.estado=!f.definida&&!f.derivada&&f.usos?'huerfana':f.definida&&!f.usos?'sin_uso':'ok';
 const orden={huerfana:0,sin_uso:1,ok:2};
 return [...filas.values()].sort((a,b)=>orden[a.estado]-orden[b.estado]||b.usos-a.usos||a.clave.localeCompare(b.clave));
}
