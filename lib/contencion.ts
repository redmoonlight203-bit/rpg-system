/** Un sello pasivo con umbral y desgaste interno. Solo el GM ve el seguimiento de la contención. */
export type DefinicionContencion={umbral_pct:number;caras:number;dados_por_turno:number;requiere_muerte_confirmada?:boolean;animacion?:string};
export const nuevaContencion=():DefinicionContencion=>({umbral_pct:10,caras:20,dados_por_turno:1,requiere_muerte_confirmada:true,animacion:'contencion-grieta'});
export function validarContencion(d:DefinicionContencion|undefined):string|null{
 if(d===undefined)return null;
 if(!d||!Number.isInteger(d.umbral_pct)||d.umbral_pct<1||d.umbral_pct>99||!Number.isInteger(d.caras)||d.caras<2||d.caras>100||
  !Number.isInteger(d.dados_por_turno)||d.dados_por_turno<1||d.dados_por_turno>10)return 'Configura el porcentaje de ruptura y los dados de desgaste.';
 if(d.requiere_muerte_confirmada!==undefined&&typeof d.requiere_muerte_confirmada!=='boolean')return 'Elige cuándo se confirma el despertar.';
 if(d.animacion!==undefined&&(typeof d.animacion!=='string'||!/^[a-z0-9_-]{1,100}$/.test(d.animacion)))return 'Identificador de animación inválido.';
 return null;
}
