'use client';

import {useState} from 'react';
import {ArrowUpRight, Plus} from 'lucide-react';
import IconoYugen from '../IconoYugen';
import FotoEncuadrada from '../FotoEncuadrada';
import EvolucionLegado, {type OpcionCatalogo} from '../EvolucionLegado';
import ClaseEtapa from './ClaseEtapa';
import EditorNiveles from './EditorNiveles';
import TableroTamano from './editores/TableroTamano';
import {AtributosVariante,CartaVariante,FiguraVariante,IdentidadVariante,PiezaVariante,PoderesVariante} from './editores/EditorVariante';
import {activas,atributosVisibles,esMonstruoB,valoresBorrador,type ContextoTaller} from './contexto';
import {ICONO_TIPO} from './NodoYunque';
import type {Nodo} from '../../lib/yunque-grafo';
import type {Borrador} from '../../lib/yunque-borrador';
import type {VarianteMonstruo} from '../../lib/monstruos';
import {idNodoVariante,varianteDeNodo,varianteVacia} from '../../lib/yunque-ficha';

export function RutasFicha({nodos,abrir}: {nodos:Nodo[];abrir:(id:string)=>void}) {
  return <nav className="yq-ficha-cartas" aria-label="Nodos conectados">
    {nodos.map(n=><button type="button" key={n.id} onClick={()=>abrir(n.id)}>
      <IconoYugen id={ICONO_TIPO[n.tipo]} size={25}/>
      <span><b>{n.titulo}</b><small>{n.frase}</small></span>
      <ArrowUpRight size={14}/>
    </button>)}
  </nav>;
}

function EquipoVariante({v,ctx,patch,abrir}:{
  v:VarianteMonstruo;ctx:ContextoTaller;patch:(p:Partial<VarianteMonstruo>)=>void;abrir:(id:string)=>void;
}) {
  const [vacio,setVacio]=useState<string|null>(null);
  const catalogo=activas(ctx);
  return <>
    <FiguraVariante v={v} catalogo={catalogo} onAbrir={slot=>{
      if(v.equipamiento[slot])abrir(idNodoVariante(v.id)+':pieza:'+slot);
      else setVacio(slot);
    }}/>
    {vacio&&<PiezaVariante v={v} catalogo={catalogo} patch={patch} slot={vacio}/>}
  </>;
}

type Props={b:Borrador;nodo:Nodo;hijos:Nodo[];ctx:ContextoTaller;patch:(p:Partial<Borrador>)=>void;
  abrir:(id:string)=>void;editarCreacion:(id:string)=>void;editarVariante:(id:string,cambios:Partial<VarianteMonstruo>)=>void};

export default function EditorNodoFicha({b,nodo,hijos,ctx,patch,abrir,editarCreacion,editarVariante}:Props) {
  const v=varianteDeNodo(b,nodo.id);
  const catalogo=activas(ctx);
  const vPatch=(cambios:Partial<VarianteMonstruo>)=>{
    if(v)editarVariante(v.id,cambios);
  };
  const variantes=b.monstruo?.variantes||[];
  const rutas=<RutasFicha nodos={hijos} abrir={abrir}/>;
  if(nodo.tipo==='ficha')return rutas;
  if(nodo.tipo==='legado')return <EvolucionLegado linea={b.linea??null} nombre={b.nombre} formasAntiguas={b.formas}
    onChange={linea=>patch({linea})} catalogo={catalogo as OpcionCatalogo[]} atributos={atributosVisibles(b,ctx)}
    statsBase={valoresBorrador(b,ctx)} claseEtapa={(etapa,registrar)=><ClaseEtapa b={b} ctx={ctx} etapa={etapa} registrar={registrar}/>}/>;
  if(nodo.tipo==='tamano')return <TableroTamano valor={v?v.huella:b.huella} heredada={v?b.huella||{ancho:1,alto:1}:undefined}
    imagen={v?.imagen_url||b.imagen} onChange={huella=>v?vPatch({huella}):patch({huella})}/>;
  if(nodo.tipo==='naturaleza'){
    const seleccion=b.naturalezaVinculo.naturaleza_id;
    const actual=ctx.naturalezas?.find(n=>n.id===seleccion);
    return <div className="yq-editor">
      <div className="yq-ficha-cartas yq-ficha-naturalezas" role="group" aria-label="Elegir naturaleza adquirida">
        {[{id:'',nombre:'Ninguna',descripcion:''},...ctx.naturalezas||[]].map(n=><button key={n.id} type="button" aria-pressed={seleccion===n.id}
          onClick={()=>patch({naturalezaVinculo:{...b.naturalezaVinculo,naturaleza_id:n.id}})}>
          <IconoYugen id={n.id?'alma':'humano'} size={23}/><span><b>{n.nombre}</b></span>
        </button>)}
      </div>
      {actual?.descripcion&&<p className="yq-nota">{actual.descripcion}</p>}
      {actual&&<details open={actual.clave==='kemono'&&!b.naturalezaVinculo.bestia||undefined}>
        <summary>Detalles del vínculo</summary>
        <div className="yq-ficha-campos">
          {([['bestia','Bestia sellada'],['origen','Cómo la adquirió'],['sello','Sello o marca'],['notas','Notas']] as const).map(([clave,nombre])=>
            <label className="yq-campo" key={clave}><span>{nombre}{clave==='bestia'&&actual.clave==='kemono'?' · Requerida':''}</span>
              <input value={b.naturalezaVinculo[clave]} onChange={e=>patch({naturalezaVinculo:{...b.naturalezaVinculo,[clave]:e.target.value}})}/>
            </label>)}
        </div>
      </details>}
      {seleccion&&!actual&&<p className="yq-nota is-aviso">La naturaleza guardada ya no está disponible.</p>}
    </div>;
  }
  if(nodo.tipo==='niveles')return <EditorNiveles b={b} monstruo={esMonstruoB(b,ctx)} catalogo={catalogo}
    atributos={atributosVisibles(b,ctx)} onChange={niveles=>patch({niveles})}/>;
  if(nodo.tipo==='variantes'){
    const total=variantes.reduce((p,x)=>p+x.peso,0);
    return <div className="yq-editor">
      <button type="button" className="yq-boton is-primario" disabled={variantes.length>=30} onClick={()=>{
        const nueva=varianteVacia();
        patch({monstruo:{variantes:[...variantes,nueva]}});
        abrir(idNodoVariante(nueva.id));
      }}><Plus size={16}/> Añadir variante</button>
      {variantes.length>0&&<nav className="yq-ficha-cartas" aria-label="Variantes de la especie">
        {variantes.map(x=><CartaVariante key={x.id} v={x} onClick={abrir}>{total>0?`${Math.round(x.peso/total*1000)/10} % de aparición`:''}</CartaVariante>)}
      </nav>}
    </div>;
  }
  if(!v)return null;
  if(nodo.tipo==='variante')return <>
    {rutas}
    <IdentidadVariante v={v} patch={vPatch} pesoTotal={variantes.reduce((p,x)=>p+x.peso,0)}
      onProcesando={ctx.onProcesandoImagen} onQuitar={()=>{
        const textosPoderes=Object.fromEntries(Object.entries(b.textosPoderes||{}).filter(([id])=>!id.startsWith(`variante:${v.id}:`)));
        patch({monstruo:{variantes:variantes.filter(x=>x.id!==v.id)},textosPoderes});
        abrir('ficha:variantes');
      }}/>
  </>;
  if(nodo.tipo==='atributos_variante')return <AtributosVariante v={v} patch={vPatch} atributos={atributosVisibles(b,ctx)} base={valoresBorrador(b,ctx)}/>;
  if(nodo.tipo==='equipo_variante')return <EquipoVariante key={v.id} v={v} ctx={ctx} patch={vPatch} abrir={abrir}/>;
  if(nodo.tipo==='pieza_variante')return <PiezaVariante v={v} patch={vPatch} slot={String(nodo.ruta[4])} catalogo={catalogo}/>;
  if(nodo.tipo==='poderes_variante')return <PoderesVariante v={v} patch={vPatch} catalogo={catalogo}/>;
  if(nodo.tipo==='poder_variante'){
    const grupo=nodo.ruta[3]==='habilidades'?'habilidades':'pasivas',id=v[grupo][Number(nodo.ruta[4])];
    const c=catalogo.find(x=>x.id===id);
    return <div className="yq-editor">
      {c&&<div className="yq-variante-poder"><FotoEncuadrada src={c.imagen_url||undefined} fallback={<IconoYugen id={grupo==='pasivas'?'escudo':'fuego'} size={24}/>}/>
        <p className="yq-nota">{b.textosPoderes?.[`variante:${v.id}:${id}`]||c.descripcion}</p>
        <button type="button" className="yq-boton" onClick={()=>editarCreacion(id)}>Abrir creación</button>
      </div>}
      <button type="button" className="yq-boton is-peligro" onClick={()=>{
        vPatch({[grupo]:v[grupo].filter(x=>x!==id)});
        abrir(idNodoVariante(v.id)+':poderes');
      }}>Quitar de la variante</button>
    </div>;
  }
  return null;
}
