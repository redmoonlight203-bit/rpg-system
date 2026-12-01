'use client';
/**
 * Capa de iluminación del tablero (docs/iluminacion.md): halos de las fuentes de luz, antorchas en el suelo,
 * ondas de ruido y siluetas de lo que se distingue solo en penumbra. Puramente visual: no recibe clics.
 */
import './luz-combate.css';
type Pos={x:number;y:number};
export type VistaLuz={
 hora?:string;
 /** Figuras en penumbra: sin identidad, solo dónde están y cuánto ocupan. */
 sombras?:{id:string;posicion:Pos;huella?:{ancho:number;alto:number};capa?:string}[];
 ondas?:{id:string;celdas:string[];tamano:'pequena'|'mediana'|'grande'}[];
 focos?:(Pos&{radio:number;penumbra:number})[];
 antorchas?:{id:string;posicion:Pos}[];
};
function caja(celdas:string[]){
 const ps=celdas.map(k=>k.split(',').map(Number));
 const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);
 return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs)+1,h:Math.max(...ys)-Math.min(...ys)+1};
}
export function CapaLuz({luz,columnas,filas}:{luz?:VistaLuz|null;columnas:number;filas:number}){
 if(!luz)return null;
 const pct=(v:number,total:number)=>`${v/total*100}%`;
 return <div className="capa-luz" aria-hidden="true">
  {luz.focos?.map((f,i)=>{const r=f.radio+f.penumbra+.5;return <span key={'f'+i} className="luz-halo" style={{left:pct(f.x+.5-r,columnas),top:pct(f.y+.5-r,filas),width:pct(2*r,columnas),height:pct(2*r,filas),'--nucleo':`${Math.max(.08,(f.radio+.5)/r)*50}%`} as React.CSSProperties}/>;})}
  {luz.antorchas?.map(a=><span key={a.id} className="luz-antorcha-suelo" style={{left:pct(a.posicion.x,columnas),top:pct(a.posicion.y,filas),width:pct(1,columnas),height:pct(1,filas)}}><i/></span>)}
  {luz.ondas?.map(o=>{const b=caja(o.celdas);return <span key={o.id} className={`luz-onda onda-${o.tamano}`} style={{left:pct(b.x,columnas),top:pct(b.y,filas),width:pct(b.w,columnas),height:pct(b.h,filas)}}><i/><i/><i/></span>;})}
  {luz.sombras?.map(s=><span key={s.id} className="luz-silueta" style={{left:pct(s.posicion.x,columnas),top:pct(s.posicion.y,filas),width:pct(s.huella?.ancho??1,columnas),height:pct(s.huella?.alto??1,filas)}}><svg viewBox="0 0 40 48"><circle cx="20" cy="12" r="8"/><path d="M6 46c0-12 6-22 14-22s14 10 14 22z"/></svg></span>)}
 </div>;
}
/** Antorcha del personaje: encender junto a un fuego, soltarla en el suelo o recoger una cercana. */
export function PanelAntorcha({antorcha,puede,ocupado,onAccion,quien}:{quien?:string;antorcha?:{nombre:string;restantes:number|null}|null;puede:boolean;ocupado:boolean;onAccion:(accion:'encender'|'soltar'|'recoger')=>void}){
 return <div className="panel-antorcha" role="group" aria-label="Antorcha">
  <strong>{quien?`${quien}: `:''}{antorcha?`🔥 ${antorcha.nombre}`:'sin antorcha'}</strong>
  {antorcha&&<small>{antorcha.restantes==null?'No se consume':`Se apaga en ${antorcha.restantes} ${antorcha.restantes===1?'ronda':'rondas'}`}</small>}
  {antorcha
   ?<button type="button" disabled={!puede||ocupado} onClick={()=>onAccion('soltar')} title="Déjala encendida en tu casilla. No gasta acción.">Soltar</button>
   :<><button type="button" disabled={!puede||ocupado} onClick={()=>onAccion('encender')} title="Junto a una fogata, antorcha o farol. Cuesta 2 casillas de movimiento.">Encender (2 mov.)</button>
    <button type="button" disabled={!puede||ocupado} onClick={()=>onAccion('recoger')} title="Una antorcha en el suelo a tu lado. Cuesta 1 casilla de movimiento.">Recoger (1 mov.)</button></>}
 </div>;
}
