// Etiquetas legibles de las claves de atributo. Sin dependencias: la usan el motor y la interfaz.
/** Atributos de combate que entiende el motor. Una sola etiqueta por clave. */
export const ATRIBUTOS_COMBATE:{clave:string;nombre:string;corto:string}[]=[
 {clave:'vida',nombre:'Vida máxima',corto:'Vida'},
 {clave:'vida_actual',nombre:'Vida actual',corto:'Vida act.'},
 {clave:'ph',nombre:'PH máximos',corto:'PH'},
 {clave:'ph_actual',nombre:'PH actuales',corto:'PH act.'},
 {clave:'fatiga',nombre:'Límite de fatiga',corto:'Fatiga'},
 {clave:'fatiga_actual',nombre:'Fatiga actual',corto:'Fatiga act.'},
 {clave:'armadura',nombre:'Armadura',corto:'ARM'},
 {clave:'dano',nombre:'Daño adicional',corto:'Daño'},
 {clave:'bono_impacto',nombre:'Precisión (bono al impacto)',corto:'Precisión'},
 {clave:'salvacion',nombre:'Salvación',corto:'Salvación'},
 {clave:'iniciativa',nombre:'Iniciativa',corto:'Iniciativa'},
 {clave:'movimiento',nombre:'Movimiento',corto:'Movim.'},
];
const POR_CLAVE=new Map(ATRIBUTOS_COMBATE.map(a=>[a.clave,a]));
export const nombreAtributo=(clave:string)=>POR_CLAVE.get(clave)?.nombre??clave.replace(/_/g,' ');
export const cortoAtributo=(clave:string)=>POR_CLAVE.get(clave)?.corto??clave.replace(/_/g,' ');
/** Etiqueta para frases («+2 armadura», «precisión +1»): nunca muestra «bono_impacto» ni guiones bajos. */
export function etiquetaClave(clave:string):string{
 const n=POR_CLAVE.get(clave)?.nombre.replace(/\s*\(.*\)$/,'');
 if(!n)return clave.replace(/_/g,' ');
 return /^.[a-záéíóúñ]/.test(n)?n.charAt(0).toLowerCase()+n.slice(1):n;
}
