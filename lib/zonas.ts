/**
 * Primitiva «Zona» del Yunque general (plan-yunque-general, primitiva 5): un área que queda en el tablero
 * después de la acción que la crea (nubes, niebla, una cúpula, un campo de hielo…).
 *
 * Mientras dura, quien esté dentro recibe bonos según su bando respecto al creador; cada turno del creador
 * puede costar PH de mantenimiento; al disiparse (por tiempo, por no poder mantenerla o porque el creador cae)
 * puede aplicar un estado del catálogo a quienes sigan dentro, con salvación opcional.
 *
 * Todo es configuración: la Nebulización es solo una combinación de estas piezas.
 * Módulo puro (el motor Edge lo incrusta).
 */
import type {AnimacionRegla} from './vfx';
import type {DefinicionEstado} from './estados';
import {validarDefinicionEstado} from './estados';
export type ColorZona='azul'|'gris'|'blanco'|'violeta'|'dorado'|'rojo'|'verde';
export const COLORES_ZONA:ColorZona[]=['azul','gris','blanco','violeta','dorado','rojo','verde'];
/** Cómo se dibuja en el tablero: nube con volumen, tormenta con relámpagos, niebla baja o cúpula de energía. */
export type AspectoZona='nube'|'tormenta'|'niebla'|'campo'|'llamas';
export const ASPECTOS_ZONA:AspectoZona[]=['nube','tormenta','niebla','campo','llamas'];
export type DisipacionZona={
 /** A quién afecta al disiparse: bando contrario al creador, el suyo o todos (nunca al propio creador). */
 afecta:'enemigos'|'aliados'|'todos';
 /** Estado del catálogo (`lib/estados.ts`) que aplica, p. ej. «ciego». */
 estado:string;
 /** Turnos del estado (0: lo que diga su definición). */
 duracion?:number;
 salvacion?:{cd:number;atributo:string};
};
export type DefinicionZona={
 /** Clave de la zona: dos zonas con la misma clave no suman sus bonos sobre una misma criatura. */
 id:string;
 nombre:string;
 color?:ColorZona;
 aspecto?:AspectoZona;
 /** Turnos del creador que dura (1 a 20). */
 duracion:number;
 /** PH que paga el creador al terminar cada uno de sus turnos. Si no puede pagar, la zona se disipa. */
 mantenimiento_ph?:number;
 /** Zonas con esta clave que un mismo creador mantiene a la vez; al crear una de más se disipa la más antigua. */
 max_activas?:number;
 /** Bonos dentro de la zona para el bando del creador (p. ej. +3 salvación). */
 aliados?:Record<string,number>;
 /** Bonos (normalmente negativos) dentro de la zona para el bando contrario (p. ej. −3 impacto). */
 enemigos?:Record<string,number>;
 /** La acción solo crea la zona: no necesita objetivos en el área ni les aplica su efecto. */
 solo_zona?:boolean;
 al_disiparse?:DisipacionZona;
 /** Cada criatura que toca el suelo adquiere una sola vez este estado por instancia de la zona. */
 al_contacto?:{estado:DefinicionEstado; coste_fatiga_sostener?:number; animacion_sostener?:AnimacionRegla};
 /** Efecto visual que se reproduce en el centro de la zona al disiparse. */
 animacion?:AnimacionRegla;
 /** Iluminación (docs/iluminacion.md): la zona queda iluminada con este anillo de penumbra alrededor (0-4). */
 ilumina?:number;
 /** Oscuridad mágica: dentro no funciona ninguna luz ni la visión en la oscuridad. */
 oscuridad?:boolean;
 descripcion?:string;
};
export type ZonaActiva={uid:string;def:DefinicionZona;creador:string;bando:string;celdas:string[];restantes:number;
 /** Turno del creador en que nació: no gasta duración ni mantenimiento en ese mismo turno. */
 turno_creacion:number; ronda_creacion?:number; contactos?:string[]; sostenida_en?:number};
/** Atributos que una zona puede modificar (los mismos que usan los estados y el combate). */
export const ATRIBUTOS_ZONA=['salvacion','bono_impacto','armadura','dano','movimiento','iniciativa'] as const;
export const NOMBRE_ATRIBUTO_ZONA:Record<string,string>={salvacion:'Salvación',bono_impacto:'Impacto',armadura:'ARM',dano:'Daño',movimiento:'Movimiento',iniciativa:'Iniciativa'};
const ID=/^[a-z_][a-z0-9_]{0,40}$/;
const entero=(v:unknown,min:number,max:number)=>Number.isInteger(v)&&(v as number)>=min&&(v as number)<=max;
function validarBonos(b:unknown,quien:string):string|null{
 if(b===undefined)return null;
 if(!b||typeof b!=='object'||Array.isArray(b))return `Bonos de ${quien} inválidos.`;
 const lista=Object.entries(b as Record<string,unknown>);
 if(lista.length>4)return `Hasta 4 bonos para ${quien}.`;
 for(const [k,v] of lista){
  if(!(ATRIBUTOS_ZONA as readonly string[]).includes(k))return `Atributo de zona desconocido: ${k}.`;
  if(!entero(v,-10,10)||v===0)return `Cada bono de ${quien} va de −10 a +10 (distinto de 0).`;
 }
 return null;
}
export function validarZona(z:DefinicionZona|undefined):string|null{
 if(!z||typeof z!=='object')return 'Zona sin definir.';
 if(!ID.test(z.id||''))return 'La zona necesita una clave (minúsculas y guiones bajos).';
 if(typeof z.nombre!=='string'||!z.nombre.trim()||z.nombre.length>60)return 'La zona necesita un nombre.';
 if(z.color!==undefined&&!COLORES_ZONA.includes(z.color))return 'Color de zona inválido.';
 if(z.aspecto!==undefined&&!ASPECTOS_ZONA.includes(z.aspecto))return 'Aspecto de zona inválido.';
 if(!entero(z.duracion,1,20))return 'La zona dura de 1 a 20 turnos.';
 if(z.mantenimiento_ph!==undefined&&!entero(z.mantenimiento_ph,0,20))return 'Mantenimiento de 0 a 20 PH por turno.';
 if(z.max_activas!==undefined&&!entero(z.max_activas,1,6))return 'De 1 a 6 zonas activas a la vez.';
 const ea=validarBonos(z.aliados,'aliados');if(ea)return ea;
 const ee=validarBonos(z.enemigos,'enemigos');if(ee)return ee;
 const contacto=z.al_contacto;
 if(contacto!==undefined){
  if(!contacto?.estado)return 'Al contacto: elige un estado.';
  const fallo=validarDefinicionEstado(contacto.estado);if(fallo)return fallo;
  if(contacto.estado.duracion.tipo!=='turnos')return 'El estado de contacto necesita una duración en turnos.';
  if(contacto.coste_fatiga_sostener!==undefined&&!entero(contacto.coste_fatiga_sostener,1,20))return 'Sostener cuesta de 1 a 20 Fatiga.';
 }
 const d=z.al_disiparse;
 if(d!==undefined){
  if(!d||!['enemigos','aliados','todos'].includes(d.afecta))return 'Al disiparse: elige a quién afecta.';
  if(typeof d.estado!=='string'||!d.estado.trim())return 'Al disiparse: elige el estado.';
  if(d.duracion!==undefined&&!entero(d.duracion,0,10))return 'Al disiparse: duración de 0 a 10 turnos.';
  if(d.salvacion&&(!entero(d.salvacion.cd,1,40)||typeof d.salvacion.atributo!=='string'||!d.salvacion.atributo))return 'Al disiparse: salvación inválida.';
 }
 if(z.descripcion!==undefined&&(typeof z.descripcion!=='string'||z.descripcion.length>300))return 'Descripción de zona demasiado larga.';
 if(z.ilumina!==undefined&&!entero(z.ilumina,0,4))return 'La penumbra de una zona luminosa va de 0 a 4 casillas.';
 if(z.oscuridad!==undefined&&typeof z.oscuridad!=='boolean')return 'Oscuridad mágica inválida.';
 if(z.ilumina!==undefined&&z.oscuridad)return 'Una zona no puede iluminar y oscurecer a la vez.';
 const a=z.animacion as {id?:unknown;escala?:unknown}|undefined;
 if(a!==undefined&&(!a||typeof a!=='object'||typeof a.id!=='string'||!/^[a-z0-9_-]{1,100}$/.test(a.id)||a.escala!==undefined&&(typeof a.escala!=='number'||!Number.isFinite(a.escala)||a.escala<0.5||a.escala>4)))return 'Animación de la zona inválida.';
 return null;
}
const firma=(n:number)=>n>0?`+${n}`:`${n}`;
const bonos=(b?:Record<string,number>)=>Object.entries(b||{}).map(([k,v])=>`${firma(v)} ${NOMBRE_ATRIBUTO_ZONA[k]||k}`).join(', ');
/** Frase en vivo del editor y de la carta. */
export function describirZona(z:DefinicionZona,nombreEstado:(id:string)=>string=id=>id):string{
 const partes=[`Deja «${z.nombre}» durante ${z.duracion} ${z.duracion===1?'turno':'turnos'}`];
 if(z.mantenimiento_ph)partes.push(`cuesta ${z.mantenimiento_ph} PH por turno mantenerla`);
 if(z.aliados&&Object.keys(z.aliados).length)partes.push(`dentro, los aliados tienen ${bonos(z.aliados)}`);
 if(z.enemigos&&Object.keys(z.enemigos).length)partes.push(`los enemigos, ${bonos(z.enemigos)}`);
 if(z.al_contacto)partes.push(`tocar el suelo aplica ${z.al_contacto.estado.nombre}`);
 if(z.al_contacto?.coste_fatiga_sostener)partes.push(`cada turno adicional cuesta ${z.al_contacto.coste_fatiga_sostener} Fatiga`);
 if(z.max_activas)partes.push(`máximo ${z.max_activas} a la vez`);
 if(z.ilumina!==undefined)partes.push(`ilumina su área${z.ilumina?` con ${z.ilumina} de penumbra alrededor`:''}`);
 if(z.oscuridad)partes.push('dentro no funciona ninguna luz');
 const d=z.al_disiparse;
 if(d)partes.push(`al disiparse, ${d.afecta==='enemigos'?'los enemigos':d.afecta==='aliados'?'los aliados':'todos'} dentro${d.salvacion?` que fallen una salvación CD ${d.salvacion.cd}`:''} quedan con ${nombreEstado(d.estado)}`);
 return partes.join('; ')+'.';
}
export const claveEstadoZona=(z:Pick<DefinicionZona,'id'>)=>`zona:${z.id}`;
/** Bonos que corresponden a un miembro dentro de la zona (sin bonos: no se marca). Nunca afecta a otro bando que no sea el suyo o el contrario. */
export function bonosEnZona(z:ZonaActiva,bandoMiembro:string):Record<string,number>{
 return {...(bandoMiembro===z.bando?z.def.aliados:z.def.enemigos)||{}};
}
export const zonaContiene=(z:Pick<ZonaActiva,'celdas'>,casillas:string[])=>casillas.some(k=>z.celdas.includes(k));
/** Zonas de una misma clave y creador que sobran al añadir una nueva (las más antiguas primero). */
export function zonasSobrantes(zonas:ZonaActiva[],nueva:Pick<ZonaActiva,'creador'|'def'>):ZonaActiva[]{
 const max=nueva.def.max_activas;if(!max)return [];
 const mismas=zonas.filter(z=>z.creador===nueva.creador&&z.def.id===nueva.def.id);
 return mismas.slice(0,Math.max(0,mismas.length-(max-1)));
}
/** Zona nueva del Yunque: dos turnos, sin bonos. */
export const nuevaZona=():DefinicionZona=>({id:'zona',nombre:'Zona',color:'gris',duracion:2});
/** Plantillas del grimorio: punto de partida editable, nunca casos especiales del motor. */
export const PLANTILLAS_ZONA:{id:string;nombre:string;ayuda:string;zona:DefinicionZona}[]=[
 {id:'nube',nombre:'Nube protectora',ayuda:'+2 salvación a los tuyos, −2 impacto al rival',zona:{id:'nube',nombre:'Nube',color:'blanco',duracion:3,max_activas:2,aliados:{salvacion:2},enemigos:{bono_impacto:-2}}},
 {id:'niebla',nombre:'Niebla cegadora',ayuda:'Al disiparse, ciega a quien falle',zona:{id:'niebla',nombre:'Niebla',color:'gris',aspecto:'niebla',duracion:2,enemigos:{bono_impacto:-2},al_disiparse:{afecta:'enemigos',estado:'ciego',salvacion:{cd:12,atributo:'salvacion'}}}},
 {id:'orbe_luz',nombre:'Orbe de luz',ayuda:'Ilumina el área y un anillo de penumbra',zona:{id:'orbe_luz',nombre:'Orbe de luz',color:'dorado',aspecto:'campo',duracion:3,solo_zona:true,ilumina:2}},
 {id:'oscuridad',nombre:'Oscuridad mágica',ayuda:'Ninguna luz funciona dentro, ni la visión en la oscuridad',zona:{id:'oscuridad',nombre:'Oscuridad',color:'violeta',aspecto:'niebla',duracion:2,solo_zona:true,oscuridad:true}},
 {id:'campo',nombre:'Campo sostenido',ayuda:'Cuesta PH cada turno; protege mientras pagues',zona:{id:'campo',nombre:'Campo',color:'violeta',aspecto:'campo',duracion:5,mantenimiento_ph:1,aliados:{armadura:2}}},
];
/** Para el tablero: casillas, color y a quién pertenece. */
export type ZonaTablero={uid:string;nombre:string;color:ColorZona;aspecto:AspectoZona;bando:string;celdas:string[];restantes:number;frase:string};
export function zonasParaTablero(zonas:ZonaActiva[]|undefined):ZonaTablero[]{
 return (zonas||[]).map(z=>({uid:z.uid,nombre:z.def.nombre,color:z.def.color||'gris',aspecto:z.def.aspecto||'nube',bando:z.bando,celdas:z.celdas,restantes:z.restantes,frase:describirZona(z.def)}));
}
