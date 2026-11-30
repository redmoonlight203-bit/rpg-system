import {validarPortada} from './imagenes-creacion';
import {SLOTS,type Efecto} from './creacion';
import {faltantesRequisitos,type Fuente,type Config} from './combate';
import {huellaValida,type Huella} from './huellas-combate';
import type {Rango} from './forja';
import {resolverNiveles,type NivelesCreacion} from './niveles-creaciones';
import {validarLadosOculares,type LadosOculares} from './vision';
export type EquipoMonstruo={modo:'catalogo'|'generado';probabilidad?:number;opciones:string[];nombre?:string;dos_manos?:boolean;rangos?:Record<string,Rango>;dados?:number;caras?:number};
export type VarianteMonstruo={id:string;nombre:string;peso:number;imagen_url?:string;huella?:Huella;lados_oculares?:LadosOculares;bonos:Record<string,number>;habilidades:string[];pasivas:string[];equipamiento:Record<string,EquipoMonstruo>};
export type ConfiguracionMonstruo={variantes:VarianteMonstruo[];probabilidades_equipo?:Record<string,number>};
export type EquipoForzado = Record<string,string>;
export const EQUIPO_BASE = 'base';
export const SIN_EQUIPO = 'sin_equipo';
export const EQUIPO_GENERADO = 'equipo_generado';
export const PROBABILIDAD_EQUIPO = 50;
const probabilidadValida=(n:number)=>Number.isInteger(n)&&n>=0&&n<=100;
export const probabilidadEquipo=(n?:number)=>n!==undefined&&probabilidadValida(n)?n:PROBABILIDAD_EQUIPO;

export function prepararConfiguracionMonstruo(config:ConfiguracionMonstruo|null, equipo:Record<string,string>){
 if(!config)return null;
 return {...config,probabilidades_equipo:Object.fromEntries(Object.entries(config.probabilidades_equipo||{}).filter(([slot])=>!!equipo[slot]))};
}
export type FuenteMonstruo=Fuente & {id:string;tipo_creacion:string;estado?:string;es_grupo?:boolean;stats_rango?:Record<string,Rango>;configuracion_dados?:Efecto[]};
export function validarMonstruo(config:ConfiguracionMonstruo|null|undefined,catalogo:FuenteMonstruo[]):string|null{
 if(config==null)return null;
 if(!Array.isArray(config.variantes)||config.variantes.length>30)return 'Define un máximo de 30 variantes.';
 if(Object.entries(config.probabilidades_equipo||{}).some(([slot,p])=>!SLOTS.some(s=>s.clave===slot)||!probabilidadValida(p)))
  return 'La probabilidad de aparición del equipo debe ser un entero entre 0 y 100.';
 const ids=new Set<string>();
 for(const v of config.variantes){
  if(!v.id||ids.has(v.id)||!v.nombre.trim()||v.nombre.length>100)return 'Cada variante necesita nombre e identificador únicos.';ids.add(v.id);
  if(v.imagen_url){const error=validarPortada(v.imagen_url);if(error)return `${v.nombre}: ${error}`;}
  if(v.huella!==undefined&&!huellaValida(v.huella))return 'La huella de variante debe usar dimensiones enteras válidas.';
  const falloOcular=validarLadosOculares(v.lados_oculares);if(falloOcular)return falloOcular;
  if(!Number.isFinite(v.peso)||v.peso<=0||v.peso>1000)return 'El peso de aparición debe estar entre 1 y 1000.';
  if(Object.entries(v.bonos).some(([k,n])=>['nivel','exp_total','experiencia'].includes(k)||!Number.isFinite(n)||Math.abs(n)>1000000))return 'Ajustes de estadísticas inválidos.';
  for(const [tipo,lista] of [['habilidad',v.habilidades],['pasiva',v.pasivas]] as const){if(lista.length>20||new Set(lista).size!==lista.length||lista.some(id=>!catalogo.some(c=>c.id===id&&c.tipo_creacion===tipo)))return 'Hay poderes repetidos o no disponibles en una variante.';}
  for(const [slot,e] of Object.entries(v.equipamiento)){
   const s=SLOTS.find(s=>s.clave===slot);if(!s)return 'Espacio de equipo desconocido.';
   if(e.probabilidad!==undefined&&!probabilidadValida(e.probabilidad))return 'La probabilidad de aparición debe estar entre 0 y 100.';
   if(e.modo==='catalogo'){
    if(!e.opciones.length||e.opciones.some(id=>!catalogo.some(c=>c.id===id&&c.tipo_creacion==='objeto'&&s.tipos.includes(c.slot_tipo||''))))return 'Selecciona objetos compatibles de La Creación en cada espacio configurado.';
   }else if(e.modo==='generado'){
    if(!e.nombre?.trim()||!Object.keys(e.rangos||{}).length)return 'El equipo generado necesita nombre y rangos.';
    for(const r of Object.values(e.rangos||{}))if(!Number.isFinite(r.min)||!Number.isFinite(r.max)||r.min<0||r.min>r.max||r.max>1000000)return 'Rango de equipo generado inválido.';
    if(slot.startsWith('mano')&&(!Number.isInteger(e.dados)||!Number.isInteger(e.caras)||(e.dados||0)<1||(e.dados||0)>100||(e.caras||0)<2||(e.caras||0)>1000))return 'El arma generada necesita dados válidos.';
   }else return 'Modo de equipo desconocido.';
  }
 }
 return null;
}
function sortear(r:Record<string,Rango>,rng:()=>number){return Object.fromEntries(Object.entries(r).map(([k,v])=>{const t=Math.min(.999999999,Math.max(0,rng()));return [k,Number.isInteger(v.min)&&Number.isInteger(v.max)?Math.floor(v.min+t*(v.max-v.min+1)):Math.min(v.max,Math.max(v.min,Math.round((v.min+(v.max-v.min)*t)*100)/100))];}));}
export function elegirVariante(config:ConfiguracionMonstruo,id:string,rng:()=>number=Math.random):VarianteMonstruo{
 if(id&&id!=='aleatorio'){const v=config.variantes.find(v=>v.id===id);if(!v)throw Error('La variante seleccionada ya no existe.');return v;}
 const total=config.variantes.reduce((n,v)=>n+v.peso,0);let tirada=rng()*total;
 for(const v of config.variantes){tirada-=v.peso;if(tirada<0)return v;}
 if(!config.variantes.length)throw Error('Esta especie no tiene variantes.');return config.variantes[config.variantes.length-1];
}
type PreparadoMonstruo={nombre:string;stats:Record<string,number>;configuracion:Config};
const entra=(probabilidad:number|undefined,forzado:string|undefined,rng:()=>number)=>{
 if(forzado)return forzado!==SIN_EQUIPO;
 const p=probabilidadEquipo(probabilidad);
 return p===100||p>0&&rng()*100<p;
};
const baseSinEquipo=(f:PreparadoMonstruo)=>f.configuracion.stats_base||Object.fromEntries(
 Object.entries(f.stats).map(([k,v])=>[k,v-(f.configuracion.bonos_equipamiento?.[k]||0)]),
);
function conEquipo<T extends PreparadoMonstruo>(f:T,base:Record<string,number>,equipamiento:Record<string,Fuente>):T{
 const bonos:Record<string,number>={};
 for(const pieza of Object.values(equipamiento))for(const [k,v] of Object.entries(pieza.stats)){
  if(!['peso','durabilidad','dados_dano','caras_dano','dano','nivel'].includes(k))bonos[k]=(bonos[k]||0)+v;
 }
 const stats={...base};
 for(const [k,v] of Object.entries(bonos))stats[k]=(stats[k]||0)+v;
 return {...f,stats,configuracion:{...f.configuracion,stats_base:base,equipamiento,bonos_equipamiento:bonos,reserva:Object.values(equipamiento)}};
}
const cumpleEquipo=(pieza:Fuente,config:Config,base:Record<string,number>,conocidas:string[])=>
 !faltantesRequisitos(pieza.requisitos_uso,[config.raza||'',...config.linaje_raza||[]],base,conocidas).length;
const habilidadId=(h:Fuente)=>h.forja_id||h.id||'';

export function prepararEquipoOriginal<T extends PreparadoMonstruo>(
 f:T,probabilidades:Record<string,number>={},forzado:EquipoForzado={},rng:()=>number=Math.random,
):T {
 const base=baseSinEquipo(f);
 const equipo:Record<string,Fuente>={};
 for(const [slot,pieza] of Object.entries(f.configuracion.equipamiento||{})){
  const elegido=forzado[slot];
  if(elegido&&elegido!==SIN_EQUIPO&&elegido!==pieza.id&&elegido!==pieza.forja_id)throw Error(`La pieza elegida para ${slot} ya no está disponible.`);
  if(!entra(probabilidades[slot],elegido,rng))continue;
  if(!cumpleEquipo(pieza,f.configuracion,base,(f.configuracion.habilidades||[]).map(habilidadId))){
   if(elegido)throw Error(`${f.nombre} no cumple los requisitos de ${pieza.nombre}.`);
   continue;
  }
  equipo[slot]=pieza;
 }
 return conEquipo(f,base,equipo);
}

/** Copias efímeras: cada espacio sortea su aparición y después una opción compatible. */
export function prepararVariante<T extends PreparadoMonstruo>(
 f:T,variante:VarianteMonstruo,catalogo:FuenteMonstruo[],rng:()=>number=Math.random,forzado:EquipoForzado={},
):T {
 const error=validarMonstruo({variantes:[variante]},catalogo);if(error)throw Error(error);
 const base={...baseSinEquipo(f)};
 for(const [k,v] of Object.entries(variante.bonos))base[k]=Math.max(0,(base[k]||0)+v);
 const conocidas=[...(f.configuracion.habilidades||[]).map(habilidadId),...variante.habilidades];
 const fuente=(id:string):Fuente=>{
  const c=catalogo.find(c=>c.id===id);
  if(!c)throw Error('Creación no disponible.');
  return {...c,stats:c.es_grupo?sortear(c.stats_rango||{},rng):{...c.stats},efectos:c.configuracion_dados||c.efectos||[]};
 };
 const equipo:Record<string,Fuente>={};
 const forzada=(slot:string)=>!!forzado[slot]&&forzado[slot]!==SIN_EQUIPO;
 const espacios=Object.entries(variante.equipamiento).sort(([a],[b])=>Number(forzada(b))-Number(forzada(a)));
 for(const [slot,e] of espacios){
  const elegido=forzado[slot];
  if(!entra(e.probabilidad,elegido,rng))continue;
  const mano=slot==='mano_der'||slot==='mano_izq';
  const opuesta=slot==='mano_izq'?'mano_der':'mano_izq';
  const conflicto=(dosManos:boolean)=>mano&&!!equipo[opuesta]&&(dosManos||equipo[opuesta].slot_tipo==='dos_manos');
  let pieza:Fuente;
  if(e.modo==='catalogo'){
   const elegibles=e.opciones.filter(id=>{
    const c=catalogo.find(c=>c.id===id)!;
    return (!elegido||elegido===id)&&!conflicto(c.slot_tipo==='dos_manos')&&cumpleEquipo(c,f.configuracion,base,conocidas);
   });
   if(!elegibles.length){
    if(elegido)throw Error(`${variante.nombre}: revisa los requisitos y las manos del equipo elegido para ${slot}.`);
    continue;
   }
   pieza=fuente(elegibles.length===1?elegibles[0]:elegibles[Math.min(elegibles.length-1,Math.floor(rng()*elegibles.length))]);
  }else{
   if(elegido&&elegido!==EQUIPO_GENERADO)throw Error(`La pieza elegida para ${slot} ya no está disponible.`);
   if(conflicto(!!e.dos_manos)){
    if(elegido)throw Error(`${variante.nombre}: el arma seleccionada requiere ambas manos.`);
    continue;
   }
   const stats=sortear(e.rangos||{},rng);
   pieza={id:crypto.randomUUID(),nombre:e.nombre!,tipo_creacion:'objeto',slot_tipo:mano?(e.dos_manos?'dos_manos':'mano'):SLOTS.find(s=>s.clave===slot)!.tipos[0],stats,descripcion:'Equipo generado para esta aparición.',efectos:mano?[{id:'ataque',nombre:`Ataca con ${e.nombre}`,efecto:'dano',cantidad:e.dados!,caras:e.caras!,modificador:stats.dano||0,tipo_dano:'físico',estado:'',duracion:0,coste_ph:0}]:[]};
  }
  equipo[slot]=pieza;
 }
 const habilidades=[...new Map([...(f.configuracion.habilidades||[]),...variante.habilidades.map(fuente)].map(h=>[habilidadId(h),h])).values()];
 const pasivas=[...(f.configuracion.pasivas||[]),...variante.pasivas.filter(id=>!f.configuracion.pasivas?.some(p=>(p.forja_id||p.id)===id)).map(id=>{
  const c=fuente(id);
  return {id,nombre:c.nombre,requisitos_uso:c.requisitos_uso,reglas:c.reglas_pasivas||[],reglas_motor:c.reglas||[],efectos:c.efectos};
 })];
 const copia=conEquipo(f,base,equipo);
 return {...copia,nombre:`${f.nombre} · ${variante.nombre}`,configuracion:{
  ...copia.configuracion,...(variante.imagen_url?{imagen_variante:variante.imagen_url,imagen_url:variante.imagen_url}:{}),
  ...(variante.huella?{huella:{...variante.huella}}:{}),habilidades,pasivas,
  ...(variante.lados_oculares?{lados_oculares:{...copia.configuracion.lados_oculares,...variante.lados_oculares}}:{}),
 }};
}

/** La malla fija el nivel del ejemplar. Los desbloqueos se acumulan hasta ese nivel. */
export function prepararNivelMonstruo<T extends {stats:Record<string,number>;configuracion:Config}>(
 f:T, config:NivelesCreacion, nivel:number, catalogo:FuenteMonstruo[],
):T {
 const avance=resolverNiveles(config,undefined,nivel);
 const base={...f.configuracion.stats_base};
 const stats={...f.stats};
 for(const [k,v] of Object.entries(avance.stats)){
  base[k]=(base[k]||0)+v;
  stats[k]=(stats[k]||0)+v;
 }
 const fuente=(id:string,tipo:string)=>{
  const c=catalogo.find(f=>f.id===id&&f.tipo_creacion===tipo);
  if(!c)throw Error('Hay un desbloqueo por nivel que ya no está disponible en La Creación.');
  return {...c,efectos:c.configuracion_dados||c.efectos||[]};
 };
 const habilidades=[...(f.configuracion.habilidades||[])];
 for(const id of avance.habilidades)if(!habilidades.some(h=>(h.forja_id||h.id)===id))habilidades.push(fuente(id,'habilidad'));
 const pasivas=[...(f.configuracion.pasivas||[])];
 for(const id of avance.pasivas)if(!pasivas.some(p=>p.id===id)){
  const p=fuente(id,'pasiva');
  pasivas.push({id,nombre:p.nombre,requisitos_uso:p.requisitos_uso,reglas:p.reglas_pasivas||[],reglas_motor:p.reglas||[],efectos:p.efectos});
 }
 return {...f,stats,configuracion:{...f.configuracion,stats_base:base,habilidades,pasivas,
  acciones_personaje:f.configuracion.acciones_personaje?.filter(e=>!avance.accionesConfiguradas.has(e.id)||avance.acciones.has(e.id))}};
}
