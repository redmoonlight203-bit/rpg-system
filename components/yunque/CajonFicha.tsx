'use client';
// Cajón «Ficha»: lo que no es lógica de combate (descripción, historia, formas, naturaleza adquirida, requisitos
// narrativos, defectos, tienda, ligado al alma) y la clase calculada con «Cómo se calcula». Cada cambio llega por `patch`,
// que el taller convierte en operaciones `fijar`.
import {useEffect,useRef,useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import IconoYugen from '../IconoYugen';
import {Interruptor} from './Controles';
import PruebaBalance, {type useBalanceBorrador} from './PruebaBalance';
import {textosVinculados} from '../../lib/yunque-ficha';
import {describirEfecto,describirRegla} from '../../lib/descripciones';
import type {ContextoTaller} from './contexto';
import type {Borrador} from '../../lib/yunque-borrador';

type Props={balance:ReturnType<typeof useBalanceBorrador>;b:Borrador;patch:(p:Partial<Borrador>)=>void;ctx:ContextoTaller;abierto:boolean;onCerrar:()=>void};

export default function CajonFicha({b,patch,ctx,abierto,onCerrar,balance}:Props){
 const cerrar=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!abierto)return;
  const foco=requestAnimationFrame(()=>cerrar.current?.focus());
  return ()=>cancelAnimationFrame(foco);
 },[abierto]);
 // Escape lo cierra esté donde esté el foco (también en el lienzo), salvo que otro control ya lo haya usado.
 const cerrarRef=useRef(onCerrar);
 useEffect(()=>{cerrarRef.current=onCerrar;},[onCerrar]);
 useEffect(()=>{
  if(!abierto)return;
  const tecla=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();cerrarRef.current();}};
  window.addEventListener('keydown',tecla);return ()=>window.removeEventListener('keydown',tecla);
 },[abierto]);

 // En el cuerpo del documento: la página del taller lleva un `transform` (entrada de escena) que anclaría `position:fixed` a ella.
 const cliente=useSyncExternalStore(sinCambios,()=>true,()=>false);
 if(!cliente)return null;
 return createPortal(<aside id="yq-ficha" className={`yq-cajon${abierto?' is-abierto':''}`} aria-label="Textos de la creación" inert={!abierto} aria-hidden={!abierto}>
  <header className="yq-cajon-cab">
   <IconoYugen id="libro" size={20}/>
   <div><small>Textos de la ficha</small><h2>{b.nombre.trim()||'Nueva creación'}</h2></div>
   <button ref={cerrar} type="button" aria-label="Cerrar textos de la ficha" onClick={onCerrar}><X size={18}/></button>
  </header>
  <div className="yq-cajon-cuerpo yq-desplazable">
   <section className="yq-ficha-clase" aria-label="Clase calculada">
    <b>{balance.informe?.clase??(balance.error?'—':'…')}</b>
    <div>
     <strong>{balance.informe?.clase?'Clase del borrador':balance.error?'Simulación no disponible':'Calculando clase del borrador'}</strong>
    </div>
    <details className="yq-ficha-como">
     <summary>Cómo se calcula</summary>
     {abierto&&<PruebaBalance balance={balance}/>}
    </details>
   </section>
   <label className="yq-campo"><span>Descripción</span><textarea rows={3} maxLength={5000} value={b.descripcion} onChange={e=>patch({descripcion:e.target.value})} placeholder="Qué es, a simple vista."/></label>
   <label className="yq-campo"><span>Historia</span><textarea rows={5} value={b.historia} onChange={e=>patch({historia:e.target.value})} placeholder="Su origen, sus hazañas y su lugar en Yugen…"/></label>
   {abierto&&<TextosPoderes b={b} ctx={ctx} patch={patch}/>}
   <section className="yq-ficha-seccion">
    <h3 className="yq-ficha-titulo">Tienda</h3>
    <Interruptor etiqueta="Disponible para venta" valor={b.venta} onChange={venta=>patch({venta})}/>
    {b.venta&&<label className="yq-campo"><span>Precio sugerido</span><input value={b.precio} onChange={e=>patch({precio:e.target.value})} placeholder="120 monedas"/></label>}
    <p className="yq-nota">Las ofertas se publican desde la tienda usando una creación guardada.</p>
   </section>
   <section className={`yq-ficha-alma${b.alma?' is-ligado':''}`}>
    <IconoYugen id="alma" size={34}/>
    <div><Interruptor etiqueta={<strong>Ligado al alma</strong>} valor={b.alma} onChange={alma=>patch({alma})}/>
     <p>{b.alma?'Una sola pertenencia para todo Yugen. Se entrega a una cuenta; el jugador decide a qué personaje prestarla.':'Puede generar copias independientes.'}</p></div>
   </section>
  </div>
 </aside>,document.body);
}
const sinCambios=()=>()=>{};


function TextosPoderes({b,ctx,patch}: Pick<Props,'b'|'ctx'|'patch'>){
 const vinculados=textosVinculados(b,ctx.creaciones);
 const efectos=b.efectos.map((e,i)=>({
  id:e.id,nombre:e.nombre||'Acción sin nombre',tipo:e.solo_pasivo?'Pasiva':e.reaccion||e.defensa?'Reacción':'Acción',
  descripcion:e.descripcion,porDefecto:describirEfecto({...e,descripcion:undefined}).resumen,
  editar:(descripcion:string)=>patch({efectos:b.efectos.map((x,j)=>i===j?{...x,descripcion}:x)}),
 }));
 const pasivas=b.reglas_pasivas.map((r,i)=>({
  id:r.id,nombre:r.nombre||'Pasiva sin nombre',tipo:'Pasiva',descripcion:r.descripcion,porDefecto:'',
  editar:(descripcion:string)=>patch({reglas_pasivas:b.reglas_pasivas.map((x,j)=>i===j?{...x,descripcion}:x)}),
 }));
 const reglas=b.reglas.map((r,i)=>({
  id:r.id,nombre:r.nombre||'Regla sin nombre',tipo:b.tipo==='pasiva'?'Pasiva':'Regla',descripcion:r.descripcion,
  porDefecto:describirRegla({...r,descripcion:undefined}).resumen,
  editar:(descripcion:string)=>patch({reglas:b.reglas.map((x,j)=>i===j?{...x,descripcion}:x)}),
 }));
 const propios=[...efectos,...pasivas,...reglas];
 if(!propios.length&&!vinculados.length)return null;
 return <section className="yq-ficha-seccion">
  <h3 className="yq-ficha-titulo">Habilidades y pasivas</h3>
  {propios.length>0&&<details className="yq-textos-grupo" open><summary>Poderes propios <small>{propios.length}</small></summary>
   {propios.map((p,i)=><label className="yq-texto-poder" key={p.id+':'+i}><span><b>{p.nombre}</b><small>{p.tipo}</small></span>
    <textarea rows={2} maxLength={2000} value={p.descripcion||''} placeholder={p.porDefecto||'Escribe una descripción.'} onChange={e=>p.editar(e.target.value)}/>
   </label>)}
  </details>}
  {vinculados.map((g,i)=><details className="yq-textos-grupo" key={g.nombre+i} open={i===0||undefined}><summary>{g.nombre} <small>{g.entradas.length}</small></summary>
   {g.entradas.map(p=><label className="yq-texto-poder" key={p.clave}><span><b>{p.nombre}</b><small>{p.tipo}</small></span>
    <textarea rows={2} maxLength={2000} value={b.textosPoderes?.[p.clave]||''} placeholder={p.descripcion||'Descripción en esta ficha'}
      onChange={e=>{const textosPoderes={...b.textosPoderes};if(e.target.value)textosPoderes[p.clave]=e.target.value;else delete textosPoderes[p.clave];patch({textosPoderes});}}/>
   </label>)}
  </details>)}
 </section>;
}
