import {validarHuella,type Huella} from './huellas-combate';
import type {AnimacionEtapa} from "./vfx";
/**
 * Motor de transformaciones YUGEN.
 * Cada transformación es una activación por partida; sus etapas son transiciones
 * internas y NO consumen usos adicionales.
 */
import type {Regla} from './reglas';
/** Empuja las fichas cuando esta etapa aumenta las casillas ocupadas. */
export type EmpujeHuella = {cantidad:number;caras:number};
export const EMPUJE_HUELLA_INICIAL:Readonly<EmpujeHuella>={cantidad:1,caras:4};
export function validarEmpujeHuella(valor:unknown):string|null {
  if(valor===undefined)return null;
  if(!valor||typeof valor!=='object')return 'Configura el empuje del crecimiento.';
  const {cantidad,caras}=valor as EmpujeHuella;
  if(!Number.isInteger(cantidad)||cantidad<0||cantidad>20)return 'El empuje admite de 0 a 20 dados de daño.';
  if(!Number.isInteger(caras)||caras<2||caras>100)return 'Los dados del empuje deben tener entre 2 y 100 caras.';
  return null;
}
export type TipoTransformacion = 'forma' | 'poder';
export type MantenimientoEtapa = {
  ph?:number; ph_gratis_desde?:number; vida_pct?:number; fatiga?:number;
  umbral_vida_pct?:number; fase_anterior?:string;
  merma_maxima_pct_por_turno?:number; merma_maxima_tope_pct?:number; fatiga_por_turno?:number;
};

export type EtapaTransformacion = {
  /** Si no se configura, conserva la huella base del actor. */
  huella?:Huella;
  empuje_huella?:EmpujeHuella;
  descripcion?:string;
  vfx?:AnimacionEtapa;
  id:string;
  nombre:string;
  stats:Record<string,number>;
  habilidades?:string[];
  bonos?:Record<string,number>;
  nivel_creacion_minimo?:number;
  mantenimiento?:MantenimientoEtapa;
  dominio?:{ancho:number;alto:number;cd:number;atributo:string;animacion?:import('./vfx').AnimacionRegla};
  al_cruzar_miradas?:{cd:number;alcance:number;estado:import('./estados').DefinicionEstado};
  /** Retrato opcional de esta etapa (URL o imagen optimizada). */
  imagen_url?:string;
  /** Pasivas automáticas que solo están activas en esta etapa. */
  reglas?:Regla[];
  /** Ojo de esta fase (primitiva «Visión»): abierto mientras dure la etapa. */
  vision?:import('./vision').Vision;
  /** El personaje deja de obedecer a su jugador y actúa automáticamente. */
  descontrolada?:boolean;
  /** Curación única al entrar en una etapa de posesión. */
  curacion_entrada?:number;
  /** Nuevo máximo de HP durante una posesión. No modifica el máximo permanente. */
  vida_maxima_posesion?:number;
};
export type DefinicionTransformacion = {
  id:string;
  familia?:string;
  nombre:string;
  tipo:TipoTransformacion;
  etapas:EtapaTransformacion[];
  duracion_turnos?:number;
  coste_ph?:number;
  descenso_libre?:boolean;
  /** Grafo de formas: cómo se pasa de una etapa a otra (`_realidad` es el cuerpo
   * original). Sin transiciones, las etapas son una cadena lineal. */
  transiciones?:import('./transformaciones-grafo').Transicion[];
  /** Posesión involuntaria comprobada al comienzo de cada turno con HP bajo. */
  posesion?:{umbral_pct:number;cd:number;etapa_id:string};
};
export type TransformacionActiva = {
  huella?:Huella;
  empuje_huella?:EmpujeHuella;
  vfx?:AnimacionEtapa;
  creado_turno?:number;
  definicion_id:string;
  tipo:TipoTransformacion;
  etapa_id:string;
  /** Retrato temporal, nunca sustituye el original del personaje. */
  imagen_etapa?:string;
  /** Pérdida de control de la etapa actual, distinta de la transformación normal. */
  descontrolada?:boolean;
  vida_maxima_alterada?:boolean;
  stats_originales:Record<string,number>;
  vida_original:number;
  vida_forma:number;
  turnos_restantes:number|null;
};
export type EstadoTransformable = {
  stats:Record<string,number>;
  vida:number;
  ph:number;
  transformacion?:TransformacionActiva|null;
  transformaciones_usadas?:string[];
};
function maxVidaForma(stats:Record<string,number>):number {
  return Math.max(1,Math.trunc(stats.vida??stats.hp??1));
}
function comprobarEtapa(d:DefinicionTransformacion,id:string) {
  const e=d.etapas.find(e=>e.id===id);
  if(!e)throw Error('La etapa no pertenece a esta transformación.');
  const error=validarHuella(e.huella)||validarEmpujeHuella(e.empuje_huella);if(error)throw Error(error);
  return e;
}
export function activarTransformacion<T extends EstadoTransformable>(actor:T,def:DefinicionTransformacion,etapaId=def.etapas[0]?.id):T {
  if(!etapaId)throw Error('La transformación necesita al menos una etapa.');
  if(actor.transformacion)throw Error('Ya hay una transformación activa.');
  if(actor.transformaciones_usadas?.includes(def.id))throw Error('Esta transformación ya se utilizó en la partida.');
  const etapa=comprobarEtapa(def,etapaId);
  if(etapa.descontrolada)throw Error('La etapa descontrolada solo se activa mediante la posesión.');
  const coste=Math.max(0,def.coste_ph??0);
  if(actor.ph<coste)throw Error('PH insuficiente.');
  const original={...actor.stats};
  const stats={...original,...etapa.stats};
  const forma=def.tipo==='forma';
  const activa:TransformacionActiva={
    definicion_id:def.id,tipo:def.tipo,etapa_id:etapa.id,imagen_etapa:etapa.imagen_url||undefined,vfx:etapa.vfx,huella:etapa.huella,empuje_huella:etapa.empuje_huella,
    stats_originales:original,vida_original:actor.vida,
    vida_forma:forma?maxVidaForma(stats):actor.vida,
    turnos_restantes:def.duracion_turnos&&def.duracion_turnos>0?def.duracion_turnos:null
  };
  return {...actor,stats,vida:forma?activa.vida_forma:actor.vida,ph:actor.ph-coste,
    transformacion:activa,transformaciones_usadas:[...(actor.transformaciones_usadas??[]),def.id]};
}
export function cambiarEtapaTransformacion<T extends EstadoTransformable>(actor:T,def:DefinicionTransformacion,etapaId:string):T {
  const activa=actor.transformacion;
  if(!activa||activa.definicion_id!==def.id)throw Error('Esta transformación no está activa.');
  const etapa=comprobarEtapa(def,etapaId);
  if(etapa.descontrolada)throw Error('La posesión no puede activarse manualmente.');
  const stats={...activa.stats_originales,...etapa.stats};
  // El avance de etapa no regenera HP. En forma, la vida restante se limita
  // al nuevo máximo; en poder, la vida real permanece intacta.
  const vida=activa.tipo==='forma'?Math.min(actor.vida,maxVidaForma(stats)):actor.vida;
  return {...actor,stats,vida,transformacion:{...activa,etapa_id:etapaId,imagen_etapa:etapa.imagen_url||undefined,vfx:etapa.vfx,huella:etapa.huella,empuje_huella:etapa.empuje_huella,vida_forma:vida}};
}
/** Activación automática y forzada por una salvación fallida; ignora el límite
 * de uso manual y los costes, pero no hace que el jugador pierda su ficha base. */
export function forzarPosesion<T extends EstadoTransformable>(actor:T,def:DefinicionTransformacion,etapaId:string):T {
 const etapa=comprobarEtapa(def,etapaId);
 if(!etapa.descontrolada)throw Error('La etapa elegida no es descontrolada.');
 const originales={...(actor.transformacion?.stats_originales||actor.stats)};
 const stats={...originales,...etapa.stats};
 if(etapa.vida_maxima_posesion!==undefined)stats.vida=etapa.vida_maxima_posesion;
 const max=Math.max(1,Math.trunc(stats.vida??stats.hp??1));
 const curacion=Math.max(0,Math.trunc(etapa.curacion_entrada||0));
 const vida=Math.max(1,Math.min(max,actor.vida+curacion));
 const activa:TransformacionActiva={
   definicion_id:def.id,tipo:'poder',etapa_id:etapa.id,imagen_etapa:etapa.imagen_url||undefined,vfx:etapa.vfx,huella:etapa.huella,empuje_huella:etapa.empuje_huella,
   descontrolada:true,vida_maxima_alterada:true,
   stats_originales:originales,vida_original:actor.transformacion?.vida_original??actor.vida,
   vida_forma:vida,turnos_restantes:null
 };
 const usadas=new Set([...(actor.transformaciones_usadas||[]),def.id]);
 return {...actor,stats,vida,transformacion:activa,transformaciones_usadas:[...usadas]};
}
export function terminarTransformacion<T extends EstadoTransformable>(actor:T):T {
  const activa=actor.transformacion;
  if(!activa)return actor;
  const vida=activa.tipo==='forma'?activa.vida_original:actor.vida;
  return {...actor,stats:{...activa.stats_originales},vida,transformacion:null};
}
export function danarTransformado<T extends EstadoTransformable>(actor:T,dano:number):{actor:T;muerto:boolean;forma_rota:boolean} {
  const cantidad=Math.max(0,Math.trunc(dano));
  const vida=Math.max(0,actor.vida-cantidad);
  const nuevo={...actor,vida};
  if(vida>0)return {actor:nuevo,muerto:false,forma_rota:false};
  if(actor.transformacion?.tipo==='forma')
    return {actor:terminarTransformacion(nuevo),muerto:false,forma_rota:true};
  return {actor:nuevo,muerto:true,forma_rota:false};
}
export function avanzarTurnoTransformacion<T extends EstadoTransformable>(actor:T):T {
  const activa=actor.transformacion;
  if(!activa||activa.turnos_restantes===null)return actor;
  if(activa.turnos_restantes<=1)return terminarTransformacion(actor);
  return {...actor,transformacion:{...activa,turnos_restantes:activa.turnos_restantes-1}};
}
