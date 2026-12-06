"use client";
import {EFECTOS_NOMBRE,efectosDe,formula,type Efecto} from "../../lib/creacion";
import {EVENTOS,EFECTOS_REGLA,DESTINOS,type CondicionRegla,type EfectoRegla,type ValorRegla} from "../../lib/reglas";
import {describirEfecto,describirRegla} from "../../lib/descripciones";
import {cadenaPasiva} from "../../lib/codices";
import {buscarVFX,clipsDeConfiguracion} from "../../lib/vfx";
import ContenidoAyuda from "../ContenidoAyuda";
import FotoEncuadrada from "../FotoEncuadrada";
import MiniaturaVFX from "../MiniaturaVFX";
import type {PiezaGaleria} from "../GaleriaCreacion";
import type {ContextoCodice} from "./tipos";

export function resumenValor(v?:ValorRegla):string{
  if(v===undefined)return "";
  if(typeof v==="number")return String(v);
  return [v.dados?`${v.dados}d${v.caras}`:"",v.atributo?`${v.atributo}${v.escala?` × ${v.escala}`:""}`:"",v.evento?"valor del evento":"",v.bono?`${v.bono>0?"+":""}${v.bono}`:""].filter(Boolean).join(" ")||"0";
}

export function resumenCondicion(c:CondicionRegla):string{
  switch(c.tipo){
    case "siempre":return "Siempre";
    case "estado_terminado":return `Al terminar ${c.clave}`;
    case "todas":return c.condiciones.map(resumenCondicion).join(" y ");
    case "alguna":return c.condiciones.map(resumenCondicion).join(" o ");
    case "no":return `No (${resumenCondicion(c.condicion)})`;
    case "estado":return `${DESTINOS[c.sujeto]} tiene ${c.estado}`;
    case "comparar":return `${DESTINOS[c.sujeto]}: ${c.atributo} ${c.operador} ${c.valor}${c.porcentaje?"%":""}`;
    case "elemento":return `Elemento ${c.elemento}`;
    case "probabilidad":return `Probabilidad ${c.porcentaje}%`;
    case "distancia":return `${c.sujeto==="actor"?"Autor":"Objetivo"} a ${c.operador} ${c.valor} casillas`;
  }
}

export function ResumenEfecto({efecto:e,depth=0}:{efecto:EfectoRegla;depth?:number}){
  if(depth>8)return null;
  return <div className="cg-effect-summary"><span>{EFECTOS_REGLA[e.tipo]} · {DESTINOS[e.destino]}{e.atributo?` · ${e.atributo}`:""}{e.operacion?` · ${{sumar:"sumar",fijar:"fijar",multiplicar:"multiplicar"}[e.operacion]}`:""}{e.valor!==undefined?` ${resumenValor(e.valor)}`:""}{e.nombre||e.clave?` · ${e.nombre||e.clave}`:""}{e.cd?` · CD ${e.cd}`:""}{e.permanente?" · Permanente":e.duracion?` · ${e.duracion} turnos`:""}{e.acumular?" · Acumulable":""}</span>
    {e.condicion&&<p>Si: {resumenCondicion(e.condicion)}</p>}
    {e.cambios?.map((c,i)=><p key={i}>{c.atributo}: {c.operacion} {resumenValor(c.valor)}</p>)}
    {e.accion&&<p>{e.accion.nombre} · {formula(e.accion)}</p>}
    {([["Éxito",e.exito],["Fallo",e.fallo]] as const).map(([label,efectos])=>efectos?.length?<div className="cg-effect-branch" key={label}><b>{label}</b>{efectos.map((efecto,i)=><ResumenEfecto key={i} efecto={efecto} depth={depth+1}/>)}</div>:null)}
  </div>;
}

function animacionesDeAccion(e: Efecto) {
  const desarmado = e.concepto?.id === 'desarmado' ? e.concepto.vfx : undefined;
  return [
    ...clipsDeConfiguracion(e.vfx ?? desarmado).map(paso => paso.recurso),
    e.reaccion?.principal?.animacion,
    e.estado_def?.animacion?.id,
    e.manifestacion?.atravesar?.animacion,
    ...(e.transformacion?.etapas ?? []).flatMap(etapa => [etapa.vfx?.entrada, etapa.vfx?.aura]),
  ];
}

function VistaAnimaciones({ids}: {ids: (string | undefined)[]}) {
  const animaciones = [...new Set(ids)].flatMap(id => {
    const recurso = buscarVFX(id);
    return id && recurso ? [{id, nombre: recurso.nombre}] : [];
  });
  if (!animaciones.length) return null;
  return <details className="cx-vista-animaciones">
    <summary>{animaciones.length === 1 ? "Ver animación" : "Ver animaciones"}</summary>
    <ul>{animaciones.map(({id, nombre}) => <li key={id}><MiniaturaVFX clip={id}/><span>{nombre}</span></li>)}</ul>
  </details>;
}

/** Acciones con dados, costes y su ayuda emergente. */
export function ListaAcciones<T extends PiezaGaleria>({ctx,soloIlustradas=false}:{ctx:ContextoCodice<T>;soloIlustradas?:boolean}){
  const acciones=efectosDe(ctx.item).map(efecto=>({efecto,animaciones:animacionesDeAccion(efecto)}));
  const visibles=soloIlustradas?acciones.filter(({efecto,animaciones})=>efecto.imagen||animaciones.some(id=>buscarVFX(id))):acciones;
  if (!visibles.length) return null;
  const lista=visibles.map(({efecto:e,animaciones})=><div className="cg-rule cg-action-help cx-accion" key={e.id} tabIndex={0} aria-describedby={`efecto-ayuda-${e.id}`}>
    <div className="cx-accion-cabecera">
      {e.imagen && <span className="cx-accion-imagen"><FotoEncuadrada src={e.imagen} fallback={null}/></span>}
      <strong>{e.nombre||EFECTOS_NOMBRE[e.efecto]}</strong>
      {e.cantidad>0&&<span className="cx-formula">{formula(e)}</span>}
    </div>
    <p>{describirEfecto(e).resumen}</p>
    <VistaAnimaciones ids={animaciones}/>
    <span className="cg-effect-tooltip" role="tooltip" id={`efecto-ayuda-${e.id}`}><ContenidoAyuda ayuda={describirEfecto(e)}/></span>
  </div>);
  return soloIlustradas?<section className="cx-seccion"><h3>Arte de las técnicas</h3>{lista}</section>:<>{lista}</>;
}

/** Pasivas propias en texto. */
export function ListaPasivas<T extends PiezaGaleria>({ctx}:{ctx:ContextoCodice<T>}){
  const etiqueta=(k:string)=>ctx.props.etiqueta(ctx.item,k);
  return <>{(ctx.item.reglas_pasivas||[]).map(r=>{
    const [evento,condicion,...efectos]=cadenaPasiva(r,etiqueta);
    return <div className="cg-rule" key={r.id}><strong>{r.nombre}</strong>{r.descripcion&&<p>{r.descripcion}</p>}<p>{evento.texto} · {condicion.texto}</p>{efectos.length>0&&<p>{efectos.map(x=>x.texto).join(" · ")}</p>}</div>;
  })}</>;
}

/** Pasivas propias como cadena ritual: evento → condición → efectos. */
export function Ritual<T extends PiezaGaleria>({ctx}:{ctx:ContextoCodice<T>}){
  const etiqueta=(k:string)=>ctx.props.etiqueta(ctx.item,k);
  return <>{(ctx.item.reglas_pasivas||[]).map(r=><div className="cx-ritual-bloque" key={r.id}>
    <strong className="cx-ritual-nombre">{r.nombre}</strong>
    {r.descripcion&&<p>{r.descripcion}</p>}
    <ol className="cx-ritual">{cadenaPasiva(r,etiqueta).map((paso,i)=><li key={i} data-paso={paso.tipo}><span className="cx-ritual-tipo">{{evento:"Cuando",condicion:"Si",efecto:"Entonces"}[paso.tipo]}</span>{paso.texto}</li>)}</ol>
  </div>)}</>;
}

/** Reglas del motor de la creación. */
export function ListaReglas<T extends PiezaGaleria>({ctx}:{ctx:ContextoCodice<T>}){
  return <>{(ctx.item.reglas||[]).map((r,i)=><div className="cg-rule" key={r.id||i}>
    <strong>{r.nombre||`Regla ${i+1}`}</strong>
    <p>{describirRegla(r).resumen}</p>
    <p>{EVENTOS[r.evento]}</p>
    <p>Si: {resumenCondicion(r.condicion)}</p>
    <ul>{r.efectos.map((efecto,j)=><li key={j}><ResumenEfecto efecto={efecto}/></li>)}</ul>
    <p>{r.coste_ph||0} PH · {r.coste_fatiga||0} Fatiga{r.enfriamiento?` · Enfriamiento: ${r.enfriamiento} turnos`:""}{r.usos?` · ${r.usos} usos`:""}</p>
    <VistaAnimaciones ids={[r.animacion?.id]}/>
  </div>)}</>;
}
