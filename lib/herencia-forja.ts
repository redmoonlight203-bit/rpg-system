import {faltantesRequisitos,type RequisitosUso} from './combate';

type HabilidadForja={tipo_creacion?:string;estado?:string;personal_de?:string|null;requisitos_uso?:RequisitosUso};

/** La ficha de Forja tiene linaje. La pertenencia a un clan corresponde al personaje de campaña. */
export function habilidadesHeredadasPorLinaje<T extends HabilidadForja>(creaciones:T[],razas:string[],stats:Record<string,number>,conocidas:string[]):T[]{
 return creaciones.filter(c=>{
  const r=c.requisitos_uso;
  return c.tipo_creacion==='habilidad'&&c.estado==='aprobado'&&!c.personal_de&&r?.herencia&&r.razas?.length&&!r.clanes?.length&&
   !faltantesRequisitos(r,razas,stats,conocidas).length;
 });
}
