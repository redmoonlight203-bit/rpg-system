/**
 * Primitivas «Manifestación remota», «Cadena», «Conexión» y «Vida del objeto» del Yunque general.
 *
 * - Manifestación: un objeto equipado (un arma, un paraguas, un escudo…) se separa de su portador y actúa como
 *   una entidad propia en el tablero, con iniciativa y movimiento propios, sin dejar de estar equipado: el portador
 *   conserva sus bonos, pasivas y habilidades. La misma instancia vuelve a unirse por contacto, al ser atacada o
 *   mediante una habilidad. Cada unión real emite el evento de regla «Al unirse».
 * - Cadena: un ataque que rebota entre objetivos con memoria de impactos por identidad.
 * - Conexión: enlaza al objetivo con quien lo alcanzó (habilita descargas) o tiende un cable de daño entre el
 *   portador y su manifestación.
 * - Vida del objeto: puntos de vida propios de una pieza viviente, distintos de los del portador.
 *
 * Todo es configuración: Tsukikage o Flor Negra son solo combinaciones de estos campos.
 * Módulo puro (el motor Edge lo incrusta).
 */
export type AfectaRemoto='enemigos'|'aliados'|'todos';
export type DanoSimple={cantidad:number;caras:number;modificador?:number;tipo_dano?:string;elemento?:string;animacion?:string};
export type DefinicionManifestacion={
 /** Nombre en el tablero (por defecto, el del objeto). */
 nombre?:string;
 /** Casillas que se mueve en su turno. */
 movimiento:number;
 armadura:number;
 /** PH propios de la manifestación (no pagan sus técnicas si paga el portador). */
 ph:number;
 /** Vida de la manifestación: al llegar a 0 vuelve al portador (el objeto nunca se destruye). */
 vida:number;
 /** Casillas desde el portador donde puede aparecer al separarse. */
 alcance_separar:number;
 /** Cuándo vuelve sola al portador. */
 retorno:'al_ser_atacado'|'al_ser_impactado'|'nunca';
 /** Quién paga los PH de las técnicas que usa la manifestación. */
 paga:'portador'|'manifestacion';
 /** Las manos del objeto siguen ocupadas mientras está separado (no se puede equipar otra arma en ellas). */
 reservar_manos?:boolean;
 /** Daño al atravesar criaturas con su movimiento (como máximo una vez por objetivo en cada turno suyo). */
 /** Al separarse sale disparado en línea recta hasta la casilla elegida: daña a quienes atraviesa (salvación a la
  * mitad) y aparece al final. Este daño no cuenta como «atravesar» para su primer turno. */
 lanzamiento?:DanoSimple&{afecta:AfectaRemoto;salvacion?:{cd:number;atributo:string}};
 atravesar?:DanoSimple&{afecta:AfectaRemoto;
  /** Si el recorrido termina en una casilla ocupada: avanzar a la siguiente libre en la dirección del avance o impedirlo. */
  al_terminar_ocupada:'avanzar'|'impedir'};
 descripcion?:string;
};
/** Cómo una acción se relaciona con la manifestación. */
export type AccionRemota={
 /** Quién la usa: el portador (por defecto) o la manifestación en su propio turno. */
 emisor?:'portador'|'manifestacion';
 /** Solo disponible con el objeto unido o separado. */
 requiere?:'unido'|'separado';
 /** El portador se teletransporta a la manifestación y se unen: antes de resolver el área (llega y golpea) o después (golpea y llega). */
 reunir?:'antes'|'despues';
 /** Intercambia las posiciones del portador y la manifestación sin unirlos. */
 intercambiar?:boolean;
};
export type DefinicionCadena={
 /** Casillas máximas entre un objetivo y el siguiente. */
 alcance_rebote:number;
 /** Impactos máximos sobre una misma criatura (nunca dos seguidos). */
 max_por_objetivo:number;
 afecta:AfectaRemoto;
 /** La manifestación del lanzador puede servir de conductor (no recibe daño). */
 conductor_manifestacion?:boolean;
 /** Veces que el conductor puede usarse en un mismo lanzamiento. */
 usos_conductor?:number;
 /** Tope opcional: sin él, se agota al consumir los impactos que permiten los combatientes. */
 max_saltos?:number;
};
export type CableConexion=DanoSimple&{
 mantenimiento_ph:number;
 afecta:AfectaRemoto;
 /** Una misma criatura recibe daño del cable como mucho una vez por turno. */
 una_vez_por_turno?:boolean;
};
export type DefinicionConexion={
 /** Clave que comparten la acción que conecta y la descarga que la usa. */
 clave:string;
 nombre:string;
 /** El objetivo que falla queda conectado. */
 salvacion:{cd:number;atributo:string};
 /** Conexiones simultáneas de un mismo lanzador (sin él: sin límite). */
 max_conexiones?:number;
 /** Si se dirige a la propia manifestación, tiende un cable de daño persistente entre ambos. */
 cable?:CableConexion;
};
/** Acción que solo puede dirigirse a un objetivo conectado; tras cada descarga, el objetivo puede romper la conexión. */
export type DescargaConexion={clave:string;salvacion_romper?:{cd:number;atributo:string}};
export type VidaObjeto={maxima:number;nombre?:string};
/** Coste en vida del objeto equipado (Castigo del amo). */
export type CosteVidaObjeto={cantidad:number;caras:number;modificador?:number;
 /** Si la tirada supera la vida que le queda: impedir la acción o vaciarla hasta 0. */
 insuficiente:'impedir'|'hasta_cero'};
export type ConexionActiva={uid:string;clave:string;nombre:string;tipo:'objetivo'|'cable';origen:string;destino:string;turno_creacion:number;
 cable?:CableConexion;golpes?:{turno:string;ids:string[]}};

const entero=(v:unknown,min:number,max:number)=>Number.isInteger(v)&&(v as number)>=min&&(v as number)<=max;
const CLAVE=/^[a-z_][a-z0-9_]{0,40}$/;
const AFECTA=['enemigos','aliados','todos'];
function validarDano(d:DanoSimple|undefined,quien:string):string|null{
 if(!d)return null;
 if(!entero(d.cantidad,0,50)||!entero(d.caras,2,100))return `${quien}: dados inválidos.`;
 if(d.modificador!==undefined&&!entero(d.modificador,-999,999))return `${quien}: modificador inválido.`;
 if(d.animacion!==undefined&&(typeof d.animacion!=='string'||!/^[a-z0-9_-]{1,100}$/.test(d.animacion)))return `${quien}: animación inválida.`;
 if(d.tipo_dano!==undefined&&(typeof d.tipo_dano!=='string'||d.tipo_dano.length>40))return `${quien}: tipo de daño inválido.`;
 return null;
}
export function validarManifestacion(m:DefinicionManifestacion|undefined):string|null{
 if(!m||typeof m!=='object')return 'Manifestación sin definir.';
 if(m.nombre!==undefined&&(typeof m.nombre!=='string'||m.nombre.length>60))return 'Nombre de la manifestación demasiado largo.';
 if(!entero(m.movimiento,0,30))return 'Movimiento de la manifestación: de 0 a 30 casillas.';
 if(!entero(m.armadura,0,40))return 'ARM de la manifestación: de 0 a 40.';
 if(!entero(m.ph,0,50))return 'PH propios: de 0 a 50.';
 if(!entero(m.vida,1,999))return 'Vida de la manifestación: de 1 a 999.';
 if(!entero(m.alcance_separar,1,30))return 'Distancia al separarse: de 1 a 30 casillas.';
 if(!['al_ser_atacado','al_ser_impactado','nunca'].includes(m.retorno))return 'Elige cuándo vuelve al portador.';
 if(!['portador','manifestacion'].includes(m.paga))return 'Elige quién paga sus técnicas.';
 if(m.lanzamiento){
  const f=validarDano(m.lanzamiento,'Lanzamiento');if(f)return f;
  if(!AFECTA.includes(m.lanzamiento.afecta))return 'Lanzamiento: elige a quién daña.';
  const s=m.lanzamiento.salvacion;if(s&&(!entero(s.cd,1,40)||typeof s.atributo!=='string'||!s.atributo))return 'Lanzamiento: salvación inválida.';
 }
 if(m.atravesar){
  const f=validarDano(m.atravesar,'Daño al atravesar');if(f)return f;
  if(!AFECTA.includes(m.atravesar.afecta))return 'Daño al atravesar: elige a quién afecta.';
  if(!['avanzar','impedir'].includes(m.atravesar.al_terminar_ocupada))return 'Daño al atravesar: elige qué pasa al terminar en una casilla ocupada.';
 }
 if(m.descripcion!==undefined&&(typeof m.descripcion!=='string'||m.descripcion.length>300))return 'Descripción demasiado larga.';
 return null;
}
export function validarAccionRemota(r:AccionRemota|undefined):string|null{
 if(!r||typeof r!=='object')return 'Configuración remota inválida.';
 if(r.emisor!==undefined&&!['portador','manifestacion'].includes(r.emisor))return 'Emisor inválido.';
 if(r.requiere!==undefined&&!['unido','separado'].includes(r.requiere))return 'Requisito de vínculo inválido.';
 if(r.reunir!==undefined&&!['antes','despues'].includes(r.reunir))return 'Momento de la reunión inválido.';
 if(r.intercambiar!==undefined&&typeof r.intercambiar!=='boolean')return 'Intercambio inválido.';
 if(r.reunir&&r.intercambiar)return 'Una acción no puede reunir e intercambiar a la vez.';
 if((r.reunir||r.intercambiar)&&r.emisor==='manifestacion')return 'Reunir o intercambiar lo hace el portador.';
 if((r.reunir||r.intercambiar)&&r.requiere==='unido')return 'Reunir o intercambiar exige el objeto separado.';
 return null;
}
export function validarCadena(c:DefinicionCadena|undefined):string|null{
 if(!c||typeof c!=='object')return 'Cadena sin definir.';
 if(!entero(c.alcance_rebote,1,20))return 'Rebote: de 1 a 20 casillas.';
 if(!entero(c.max_por_objetivo,1,5))return 'Impactos por objetivo: de 1 a 5.';
 if(!AFECTA.includes(c.afecta))return 'Cadena: elige a quién afecta.';
 if(c.usos_conductor!==undefined&&!entero(c.usos_conductor,1,10))return 'Usos del conductor: de 1 a 10.';
 if(c.max_saltos!==undefined&&!entero(c.max_saltos,1,60))return 'Saltos máximos: de 1 a 60.';
 return null;
}
export function validarConexion(c:DefinicionConexion|undefined):string|null{
 if(!c||typeof c!=='object')return 'Conexión sin definir.';
 if(!CLAVE.test(c.clave||''))return 'La conexión necesita una clave (minúsculas y guiones bajos).';
 if(typeof c.nombre!=='string'||!c.nombre.trim()||c.nombre.length>60)return 'La conexión necesita un nombre.';
 if(!c.salvacion||!entero(c.salvacion.cd,1,40)||typeof c.salvacion.atributo!=='string'||!c.salvacion.atributo)return 'Conexión: salvación inválida.';
 if(c.max_conexiones!==undefined&&!entero(c.max_conexiones,1,10))return 'Conexiones simultáneas: de 1 a 10.';
 if(c.cable){
  const f=validarDano(c.cable,'Cable');if(f)return f;
  if(!entero(c.cable.mantenimiento_ph,0,20))return 'Cable: mantenimiento de 0 a 20 PH.';
  if(!AFECTA.includes(c.cable.afecta))return 'Cable: elige a quién afecta.';
 }
 return null;
}
export function validarDescarga(d:DescargaConexion|undefined):string|null{
 if(!d||!CLAVE.test(d.clave||''))return 'La descarga necesita la clave de su conexión.';
 if(d.salvacion_romper&&(!entero(d.salvacion_romper.cd,1,40)||!d.salvacion_romper.atributo))return 'Descarga: salvación para romper inválida.';
 return null;
}
export function validarVidaObjeto(v:VidaObjeto|undefined):string|null{
 if(!v||!entero(v.maxima,1,9999))return 'Vida del objeto: de 1 a 9999.';
 if(v.nombre!==undefined&&(typeof v.nombre!=='string'||v.nombre.length>60))return 'Nombre de la vida del objeto demasiado largo.';
 return null;
}
export function validarCosteVidaObjeto(c:CosteVidaObjeto|undefined):string|null{
 if(!c||!entero(c.cantidad,0,50)||!entero(c.caras,1,100))return 'Coste en vida del objeto: dados inválidos.';
 if(c.modificador!==undefined&&!entero(c.modificador,-999,999))return 'Coste en vida del objeto: modificador inválido.';
 if(!['impedir','hasta_cero'].includes(c.insuficiente))return 'Coste en vida del objeto: elige qué pasa si no alcanza.';
 return null;
}

const formula=(d:DanoSimple)=>`${d.cantidad}d${d.caras}${d.modificador?` ${d.modificador>0?'+':'−'} ${Math.abs(d.modificador)}`:''}`;
const quien=(a:AfectaRemoto)=>a==='enemigos'?'enemigos':a==='aliados'?'aliados':'cualquier criatura';
export function describirManifestacion(m:DefinicionManifestacion):string{
 const p=[`Se separa hasta ${m.alcance_separar} casillas y actúa con iniciativa propia (mueve ${m.movimiento}, ARM ${m.armadura})`,
  'el portador conserva los bonos y habilidades del objeto',
  m.paga==='portador'?'sus técnicas las paga el portador':'paga sus técnicas con sus propios PH',
  m.retorno==='al_ser_atacado'?'vuelve al portador si la atacan':m.retorno==='al_ser_impactado'?'vuelve al portador si la impactan':'solo vuelve por contacto o habilidad',
  'se une al entrar en la casilla del portador (o al revés)'];
 if(m.lanzamiento)p.push(`al separarse sale disparado en línea recta: ${formula(m.lanzamiento)} a ${quien(m.lanzamiento.afecta)} a su paso${m.lanzamiento.salvacion?` (salvación CD ${m.lanzamiento.salvacion.cd} para la mitad)`:''} y aparece al final`);
 if(m.atravesar)p.push(`atraviesa criaturas: ${formula(m.atravesar)} a ${quien(m.atravesar.afecta)} (una vez por objetivo y turno)`);
 if(m.reservar_manos)p.push('sus manos siguen reservadas');
 return p.join('; ')+'.';
}
export function describirAccionRemota(r:AccionRemota):string{
 const p:string[]=[];
 if(r.emisor==='manifestacion')p.push('La usa la manifestación en su turno');
 if(r.requiere)p.push(r.requiere==='unido'?'solo con el objeto unido':'solo con el objeto separado');
 if(r.reunir)p.push(r.reunir==='antes'?'el portador se teletransporta a la manifestación y después se resuelve':'se resuelve y el portador se teletransporta a la manifestación');
 if(r.intercambiar)p.push('portador y manifestación intercambian posiciones sin unirse');
 return p.length?p.join('; ')+'.':'La usa el portador.';
}
export function describirCadena(c:DefinicionCadena):string{
 return `Rebota hasta ${c.alcance_rebote} casillas entre ${quien(c.afecta)}; hasta ${c.max_por_objetivo} ${c.max_por_objetivo===1?'impacto':'impactos'} por objetivo, nunca dos seguidos${c.conductor_manifestacion?'; la manifestación puede conducirlo sin recibir daño':''}.`;
}
export function describirConexion(c:DefinicionConexion):string{
 const p=[`Quien falle una salvación CD ${c.salvacion.cd} queda conectado («${c.nombre}»)`];
 if(c.max_conexiones)p.push(`máximo ${c.max_conexiones} a la vez`);
 if(c.cable)p.push(`dirigida a la propia manifestación tiende un cable: ${formula(c.cable)} a ${quien(c.cable.afecta)} que lo toquen, ${c.cable.mantenimiento_ph} PH por turno`);
 return p.join('; ')+'.';
}

// ── Geometría ──
export type Punto={x:number;y:number};
export const claveCasilla=(p:Punto)=>`${p.x},${p.y}`;
/** Casillas que toca el segmento entre dos centros de casilla (muestreo denso, sin los extremos). */
export function casillasSegmento(a:Punto,b:Punto):Punto[]{
 const dx=b.x-a.x,dy=b.y-a.y,n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*4));
 const vistas=new Map<string,Punto>();
 for(let i=0;i<=n;i++){
  const t=i/n,x=a.x+dx*t,y=a.y+dy*t;
  // Se toman las casillas cuyos bordes cruza el segmento (supercubierta aproximada).
  for(const p of [{x:Math.round(x),y:Math.round(y)}]){const k=claveCasilla(p);if(!vistas.has(k))vistas.set(k,p);}
 }
 vistas.delete(claveCasilla(a));vistas.delete(claveCasilla(b));
 return [...vistas.values()];
}
/** Corredor entre dos emisores: las casillas a `ancho` o menos (Chebyshev) del segmento que los une, extremos incluidos. */
export function casillasCorredor(a:Punto,b:Punto,ancho:number,dim:{columnas:number;filas:number}):Punto[]{
 const linea=[a,...casillasSegmento(a,b),b];
 const vistas=new Map<string,Punto>();
 for(const p of linea)for(let dx=-ancho;dx<=ancho;dx++)for(let dy=-ancho;dy<=ancho;dy++){
  const q={x:p.x+dx,y:p.y+dy};
  if(q.x<0||q.y<0||q.x>=dim.columnas||q.y>=dim.filas)continue;
  vistas.set(claveCasilla(q),q);
 }
 return [...vistas.values()];
}
/** Paridad «blanca» (x+y par) o «negra» (impar), anclada al tablero o al emisor. */
export type Paridad='blancas'|'negras';
export const opuesta=(p:Paridad):Paridad=>p==='blancas'?'negras':'blancas';
export function filtrarParidad(casillas:Punto[],paridad:Paridad,referencia:'tablero'|'emisor',emisor:Punto):Punto[]{
 const base=referencia==='emisor'?(emisor.x+emisor.y)%2:0;
 return casillas.filter(p=>((p.x+p.y-base)%2+2)%2===(paridad==='blancas'?0:1));
}
/** Avanza desde `desde` en la dirección `paso` hasta la primera casilla libre (o null si se sale del tablero o choca con un muro). */
export function siguienteLibre(desde:Punto,paso:Punto,libre:(p:Punto)=>boolean,valida:(p:Punto)=>boolean,limite=60):Punto|null{
 if(!paso.x&&!paso.y)return null;
 let p={...desde};
 for(let i=0;i<limite;i++){p={x:p.x+paso.x,y:p.y+paso.y};if(!valida(p))return null;if(libre(p))return p;}
 return null;
}
/**
 * Siguiente salto de una cadena: dentro del alcance, distinto del último dañado y con impactos disponibles.
 * Prefiere a quien menos impactos lleva (así la cadena alcanza a todos antes de repetir) y luego al más cercano;
 * desempate estable por identidad.
 */
export function siguienteSalto(desde:Punto,candidatos:{id:string;pos:Punto;distancia?:number}[],alcance:number,ultimo:string|undefined,impactos:Record<string,number>,maximo:number):string|undefined{
 return candidatos.filter(c=>c.id!==ultimo&&(impactos[c.id]||0)<maximo)
  .map(c=>({...c,d:c.distancia??Math.abs(c.pos.x-desde.x)+Math.abs(c.pos.y-desde.y)}))
  .filter(c=>c.d<=alcance).sort((a,b)=>(impactos[a.id]||0)-(impactos[b.id]||0)||a.d-b.d||a.id.localeCompare(b.id))[0]?.id;
}

export const nuevaManifestacion=():DefinicionManifestacion=>({movimiento:6,armadura:0,ph:0,vida:1,alcance_separar:3,retorno:'al_ser_atacado',paga:'portador'});
export const nuevaCadena=():DefinicionCadena=>({alcance_rebote:4,max_por_objetivo:2,afecta:'enemigos'});
export const nuevaConexion=():DefinicionConexion=>({clave:'conexion',nombre:'Conexión',salvacion:{cd:12,atributo:'salvacion'}});
export const nuevaVidaObjeto=():VidaObjeto=>({maxima:20});
