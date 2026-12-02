/** Configuración de una orden de combate con disparador y una sola resolución. */
export type OrdenCondicionada={
 disparador:'ataque'|'tecnica'|'movimiento';
 resultado:'redirigir_aliado'|'cancelar';
 rondas:number;
 max_activas:number;
 resistencia?:{cd:number;atributo:string};
 persiste_sin_fase?:boolean;
};
export const nuevaOrden=():OrdenCondicionada=>({disparador:'ataque',resultado:'redirigir_aliado',rondas:3,max_activas:2,resistencia:{cd:14,atributo:'salvacion'}});
export function validarOrden(o:OrdenCondicionada|undefined):string|null{
 if(o===undefined)return null;
 if(!o||!['ataque','tecnica','movimiento'].includes(o.disparador)||!['redirigir_aliado','cancelar'].includes(o.resultado)||o.resultado==='redirigir_aliado'&&o.disparador!=='ataque')return 'Selecciona un disparador y un resultado compatibles.';
 if(!Number.isInteger(o.rondas)||o.rondas<1||o.rondas>10||!Number.isInteger(o.max_activas)||o.max_activas<1||o.max_activas>10)return 'La orden admite de 1 a 10 rondas y órdenes activas.';
 if(o.persiste_sin_fase!==undefined&&typeof o.persiste_sin_fase!=='boolean')return 'Vigencia de la orden inválida.';
 const s=o.resistencia;
 if(s&&(!Number.isInteger(s.cd)||s.cd<1||s.cd>100||typeof s.atributo!=='string'||!/^[a-z_][a-z_0-9]{0,63}$/.test(s.atributo)))return 'La resistencia de la orden necesita un atributo y una CD válidos.';
 return null;
}
