/**
 * Iluminación del combate (docs/iluminacion.md).
 *
 * La luz es independiente del cono de visión: el cono dice hacia dónde mira una ficha y la luz dice qué
 * distingue dentro de él. Cada casilla tiene un nivel: 2 iluminada, 1 penumbra, 0 oscura.
 *
 * Fuentes: la hora del encuentro (exteriores), las piezas del mapa (antorcha, farol, cristal), las antorchas
 * en el suelo o en la mano, los objetos de la Forja con luz, las zonas que iluminan y las criaturas que brillan.
 * Las zonas de oscuridad mágica anulan toda luz y también la visión en la oscuridad.
 *
 * Módulo puro (el motor Edge lo incrusta): sin dependencias del combate.
 */
export type HoraEncuentro='dia'|'atardecer'|'noche_luna'|'noche_cerrada';
export const HORAS_ENCUENTRO:{valor:HoraEncuentro;nombre:string;ayuda:string}[]=[
 {valor:'dia',nombre:'Día',ayuda:'Exteriores iluminados; interiores con techo en penumbra.'},
 {valor:'atardecer',nombre:'Atardecer',ayuda:'Exteriores iluminados cerca; penumbra a lo lejos.'},
 {valor:'noche_luna',nombre:'Noche con luna',ayuda:'Penumbra cercana a la luz de la luna; oscuro más allá.'},
 {valor:'noche_cerrada',nombre:'Noche cerrada',ayuda:'Solo se ve lo que alumbran antorchas, faroles y magia.'},
];
export const esHora=(v:unknown):v is HoraEncuentro=>HORAS_ENCUENTRO.some(h=>h.valor===v);
export type NivelLuz=0|1|2;
/** Radio iluminado y anillo de penumbra (en casillas). */
export type FuenteLuz={radio:number;penumbra:number};
/** Luz configurable en la Forja (objetos) o en una zona. duracion: turnos propios (0 = sin límite). */
export type DefinicionLuz=FuenteLuz&{nombre?:string;duracion?:number};
export type FocoLuz=FuenteLuz&{x:number;y:number;origen:string};
/** Antorcha en la mano: se apaga cuando la ronda llega a `apaga_en_ronda`. */
export type AntorchaPortada={nombre:string;radio:number;penumbra:number;apaga_en_ronda:number|null};
export type AntorchaSuelo=AntorchaPortada&{id:string;posicion:{x:number;y:number}};
export type OndaRuido={id:string;autor:string;celdas:string[];tamano:'pequena'|'mediana'|'grande';ronda:number};

export const ANTORCHA_IMPROVISADA={nombre:'Antorcha improvisada',radio:3,penumbra:2,duracion:10};
/** Piezas del generador de mapas que emiten luz. */
export const LUZ_PIEZAS:Record<string,FuenteLuz>={antorcha:{radio:3,penumbra:2},farol:{radio:4,penumbra:2},cristal:{radio:1,penumbra:2}};
/** Una criatura que brilla (estado «luminoso») o que acaba de lanzar magia. */
export const LUZ_BRILLO:FuenteLuz={radio:0,penumbra:1};

const entero=(v:unknown,min:number,max:number)=>Number.isInteger(v)&&(v as number)>=min&&(v as number)<=max;
export function validarLuz(l:DefinicionLuz|undefined):string|null{
 if(!l||typeof l!=='object')return 'Luz sin definir.';
 if(!entero(l.radio,0,10))return 'El radio de luz va de 0 a 10 casillas.';
 if(!entero(l.penumbra,0,6))return 'La penumbra va de 0 a 6 casillas.';
 if(l.radio+l.penumbra<1)return 'La luz debe alumbrar al menos una casilla.';
 if(l.duracion!==undefined&&!entero(l.duracion,0,50))return 'La duración va de 0 (sin límite) a 50 turnos.';
 if(l.nombre!==undefined&&(typeof l.nombre!=='string'||l.nombre.length>60))return 'Nombre de luz inválido.';
 return null;
}

/** Luz natural que llega a una casilla según la hora, si está bajo techo y lo lejos que está del observador. */
export function luzAmbiente(hora:HoraEncuentro,interior:'techo'|'subterraneo'|undefined,distancia:number):NivelLuz{
 if(interior==='subterraneo')return 0;
 if(interior==='techo')return hora==='dia'?1:0;
 if(hora==='dia')return 2;
 if(hora==='atardecer')return distancia<=4?2:1;
 if(hora==='noche_luna')return distancia<=4?1:0;
 return 0;
}
const radio=(a:{x:number;y:number},b:{x:number;y:number})=>Math.round(Math.hypot(a.x-b.x,a.y-b.y));
/**
 * Nivel que aportan las fuentes a cada casilla (sin la luz natural). Los muros cortan la luz: la cara del
 * muro sí se ilumina. Las casillas de `oscuras` no reciben luz.
 */
export function iluminar(dims:{columnas:number;filas:number},focos:FocoLuz[],visible:(a:{x:number;y:number},b:{x:number;y:number})=>boolean,oscuras:Set<string>):Map<string,NivelLuz>{
 const nivel=new Map<string,NivelLuz>();
 for(const f of focos){
  const total=f.radio+f.penumbra;
  for(let y=Math.max(0,f.y-total);y<=Math.min(dims.filas-1,f.y+total);y++)for(let x=Math.max(0,f.x-total);x<=Math.min(dims.columnas-1,f.x+total);x++){
   const k=`${x},${y}`,d=radio(f,{x,y});
   if(d>total||oscuras.has(k))continue;
   const n:NivelLuz=d<=f.radio?2:1;
   if((nivel.get(k)||0)>=n)continue;
   if(d&&!visible(f,{x,y}))continue;
   nivel.set(k,n);
  }
 }
 return nivel;
}
/** Mancha de ruido de 3×3 (o 5×5 si es grande) que contiene al autor, sin estar siempre centrada en él. */
export function celdasOnda(origen:{x:number;y:number},tamano:OndaRuido['tamano'],dims:{columnas:number;filas:number},semilla:string):string[]{
 let h=2166136261;for(const ch of semilla){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}
 const lado=tamano==='grande'?2:1,dx=((h>>>0)%3)-1,dy=((h>>>8)%3)-1;
 const cx=Math.min(dims.columnas-1-lado,Math.max(lado,origen.x+dx*lado)),cy=Math.min(dims.filas-1-lado,Math.max(lado,origen.y+dy*lado));
 const celdas:string[]=[];
 for(let y=cy-lado;y<=cy+lado;y++)for(let x=cx-lado;x<=cx+lado;x++)if(x>=0&&y>=0&&x<dims.columnas&&y<dims.filas)celdas.push(`${x},${y}`);
 return celdas;
}
