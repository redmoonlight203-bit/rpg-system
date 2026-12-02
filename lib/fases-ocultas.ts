import type {Efecto} from './creacion';
import {ID_REALIDAD} from './transformaciones-grafo';

type Requisito={atributo:string;minimo:number};
export type PoderConFases={id:string;configuracion?:{efectos?:Efecto[];configuracion_invocacion?:{requisito_forma?:Requisito}|null;[k:string]:unknown}|null};

/**
 * Lo que el portador todavía no alcanza permanece en secreto en su ficha.
 * `niveles` contiene el nivel de cada copia con progresión. Una copia sin nivel
 * conocido no tiene fases limitadas. Las fases por encima de su nivel desaparecen.
 * También desaparecen las técnicas y poderes del mismo personaje que exigen
 * un atributo de fase (`fase_rei_gan` ≥ 2) que ninguna fase alcanzada concede.
 */
export function ocultarFasesBloqueadas<T extends PoderConFases>(poderes:T[],niveles:Record<string,number>):T[]{
  const alcanzado:Record<string,number>={},definidos=new Set<string>();
  const sinFasesAjenas=poderes.map(p=>{
    const efectos=p.configuracion?.efectos;
    if(!efectos?.some(e=>e.transformacion))return p;
    const nivel=niveles[p.id]??Infinity;
    const limpios=efectos.map(e=>{
      const t=e.transformacion;if(!t)return e;
      for(const etapa of t.etapas)for(const k of Object.keys(etapa.stats||{}))definidos.add(k);
      const etapas=t.etapas.filter(et=>et.nivel_creacion_minimo===undefined||nivel>=et.nivel_creacion_minimo);
      for(const etapa of etapas)for(const [k,v] of Object.entries(etapa.stats||{}))alcanzado[k]=Math.max(alcanzado[k]??0,v);
      if(etapas.length===t.etapas.length)return e;
      const quedan=new Set([ID_REALIDAD,...etapas.map(et=>et.id)]);
      return {...e,transformacion:{...t,etapas,transiciones:t.transiciones?.filter(x=>quedan.has(x.desde)&&quedan.has(x.hasta))}};
    }).filter(e=>!e.transformacion||e.transformacion.etapas.length>0);
    return {...p,configuracion:{...p.configuracion,efectos:limpios}};
  });
  const cumple=(r?:Requisito|null)=>!r||!definidos.has(r.atributo)||(alcanzado[r.atributo]??0)>=r.minimo;
  return sinFasesAjenas.flatMap(p=>{
    const c=p.configuracion;
    if(!c||!cumple(c.configuracion_invocacion?.requisito_forma))return c?[]:[p];
    const efectos=c.efectos?.filter(e=>cumple(e.requisito_forma));
    if(c.efectos?.length&&!efectos?.length)return [];
    return efectos&&efectos.length!==c.efectos?.length?[{...p,configuracion:{...c,efectos}}]:[p];
  });
}
