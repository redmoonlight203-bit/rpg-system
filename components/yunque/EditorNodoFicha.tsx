'use client';

import {useState} from 'react';
import {ArrowUpRight, Plus, Trash2} from 'lucide-react';
import IconoYugen from '../IconoYugen';
import FotoEncuadrada from '../FotoEncuadrada';
import EvolucionLegado, {type OpcionCatalogo} from '../EvolucionLegado';
import ClaseEtapa from './ClaseEtapa';
import EditorNiveles from './EditorNiveles';
import TableroTamano from './editores/TableroTamano';
import {AtributosVariante,FiguraVariante,IdentidadVariante,PiezaVariante,PoderesVariante} from './editores/EditorVariante';
import {activas,atributosVisibles,esMonstruoB,valoresBorrador,type ContextoTaller} from './contexto';
import {ICONO_TIPO} from './NodoYunque';
import type {Nodo} from '../../lib/yunque-grafo';
import type {Borrador} from '../../lib/yunque-borrador';
import type {VarianteMonstruo} from '../../lib/monstruos';
import {useDialogo} from '../Dialogo';
import {idNodoVariante,varianteDeNodo,varianteVacia,type DestinoPoder} from '../../lib/yunque-ficha';
import {LADOS_OCULARES,type LadoOcular,type LadosOculares} from '../../lib/vision';
import {Fichas} from './Controles';

function OjosDeFicha({catalogo,habilidades,pasivas,heredadas=[],lados={},onChange}:{
  catalogo:ReturnType<typeof activas>;habilidades:string[];pasivas:string[];heredadas?:string[];lados?:LadosOculares;
  onChange:(lados:LadosOculares,vinculo?:{id:string;tipo:'habilidad'|'pasiva'})=>void;
}){
  const poderes=catalogo.filter(c=>(c.tipo_creacion==='habilidad'||c.tipo_creacion==='pasiva')&&c.configuracion_dados?.some(e=>e.vision||e.transformacion?.etapas.some(f=>f.vision)));
  const vinculados=new Set([...habilidades,...pasivas,...heredadas]);
  const disponibles=poderes.filter(c=>!vinculados.has(c.id));
  return <section className="yq-editor yq-ojos-ficha" aria-label="Poderes oculares de la ficha">
    <h3><IconoYugen id="ojo" size={19}/> Ojos de la ficha</h3>
    {!!disponibles.length&&<label className="yq-campo"><span>Vincular un poder ocular</span><select value="" onChange={e=>{
      const poder=disponibles.find(c=>c.id===e.target.value);
      if(poder)onChange(lados,{id:poder.id,tipo:poder.tipo_creacion==='pasiva'?'pasiva':'habilidad'});
    }}><option value="">Elige una creación</option>{disponibles.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>}
    {poderes.filter(c=>vinculados.has(c.id)).map(c=><Fichas key={c.id} etiqueta={c.nombre} tono="arcano"
      opciones={[{valor:'creacion',nombre:heredadas.includes(c.id)?'Heredado':'Según la creación'},...LADOS_OCULARES]} valor={lados[c.id]||'creacion'} onChange={lado=>{
        const siguientes={...lados};
        if(lado==='creacion')delete siguientes[c.id];else siguientes[c.id]=lado as LadoOcular;
        onChange(siguientes);
      }}/>)}
    {!poderes.length&&<p className="yq-nota">Crea una habilidad o pasiva con el módulo Visión para vincularla aquí.</p>}
  </section>;
}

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

type Gestion={b:Borrador;patch:(p:Partial<Borrador>)=>void;abrir:(id:string)=>void};
function quitarVariante(b:Borrador,id:string,patch:Gestion['patch']){
  const textosPoderes=Object.fromEntries(Object.entries(b.textosPoderes||{}).filter(([k])=>!k.startsWith(`variante:${id}:`)));
  patch({monstruo:{...b.monstruo,variantes:(b.monstruo?.variantes||[]).filter(v=>v.id!==id)},textosPoderes});
}

export function GestionVariantes({b,patch,abrir}:Gestion){
  const {confirmar}=useDialogo();
  const variantes=b.monstruo?.variantes||[];
  const peso=variantes.reduce((n,v)=>n+v.peso,0);
  return <div className="yq-gestionar-variantes">
    <button type="button" className="yq-boton is-primario" disabled={variantes.length>=30} onClick={()=>{
      const v=varianteVacia();
      patch({monstruo:{...b.monstruo,variantes:[...variantes,v]}});
      abrir(idNodoVariante(v.id));
    }}><Plus size={15}/> Añadir variante</button>
    {variantes.length>0&&<ul className="yq-desplazable" aria-label="Variantes de la especie">
      {variantes.map(v=><li key={v.id}>
        <button type="button" className="yq-editar-variante" onClick={()=>abrir(idNodoVariante(v.id))}>
          <b>{v.nombre||'Sin nombre'}</b><small>{peso>0?`${Math.round(v.peso/peso*1000)/10} % · Editar`:'Editar'}</small>
        </button>
        <button type="button" className="yq-boton is-peligro" aria-label={`Quitar variante ${v.nombre}`} onClick={async()=>{
          if(await confirmar({titulo:'Quitar variante',mensaje:`Quitar «${v.nombre}» de la especie.`,aceptar:'Quitar',peligro:true}))
            quitarVariante(b,v.id,patch);
        }}><Trash2 size={14}/></button>
      </li>)}
    </ul>}
  </div>;
}

type Props={b:Borrador;nodo:Nodo;hijos:Nodo[];ctx:ContextoTaller;patch:(p:Partial<Borrador>)=>void;
  abrir:(id:string)=>void;editarCreacion:(id:string)=>void;editarVariante:(id:string,cambios:Partial<VarianteMonstruo>)=>void;
  regreso?:DestinoPoder|null;crearPoder?:(tipo:'habilidad'|'pasiva',destino:DestinoPoder)=>void};

export default function EditorNodoFicha({b,nodo,hijos,ctx,patch,abrir,editarCreacion,editarVariante,regreso,crearPoder}:Props) {
  const v=varianteDeNodo(b,nodo.id);
  const catalogo=activas(ctx);
  const catalogoOcular=catalogo.filter(c=>!c.personal_de||c.personal_de===b.id);
  const vPatch=(cambios:Partial<VarianteMonstruo>)=>{
    if(v)editarVariante(v.id,cambios);
  };
  const variantes=b.monstruo?.variantes||[];
  const rutas=<RutasFicha nodos={hijos} abrir={abrir}/>;
  if(nodo.tipo==='ficha')return <>{rutas}{b.tipo==='personaje'&&<OjosDeFicha catalogo={catalogoOcular} habilidades={b.habilidades} pasivas={b.pasivas}
    lados={b.naturalezaVinculo.lados_oculares} onChange={(lados_oculares,vinculo)=>{
      const campo=vinculo?.tipo==='pasiva'?'pasivas':'habilidades';
      patch({naturalezaVinculo:{...b.naturalezaVinculo,lados_oculares},...(vinculo?{[campo]:[...b[campo],vinculo.id]}:{})});
    }}/>}</>;
  if(nodo.tipo==='legado')return <EvolucionLegado linea={b.linea??null} nombre={b.nombre} formasAntiguas={b.formas}
    onChange={linea=>patch({linea})} catalogo={catalogo as OpcionCatalogo[]} atributos={atributosVisibles(b,ctx)}
    etapaSeleccionada={regreso?.tipo==='etapa'?regreso.id:undefined}
    onCrearPoder={crearPoder?(id,campo)=>crearPoder(campo==='pasivas'?'pasiva':'habilidad',{tipo:'etapa',id,campo}):undefined}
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
    atributos={atributosVisibles(b,ctx)} onChange={niveles=>patch({niveles})}
    regreso={regreso?.tipo==='nivel'?regreso:undefined}
    crearPoder={crearPoder?(nivel,campo,rama)=>crearPoder(campo==='pasivas'?'pasiva':'habilidad',{tipo:'nivel',nivel,campo,rama}):undefined}/>;
  if(!v)return null;
  if(nodo.tipo==='variante')return <>
    {rutas}
    <OjosDeFicha catalogo={catalogoOcular} habilidades={v.habilidades} pasivas={v.pasivas} heredadas={[...b.habilidades,...b.pasivas]}
      lados={v.lados_oculares} onChange={(lados_oculares,vinculo)=>{
        const campo=vinculo?.tipo==='pasiva'?'pasivas':'habilidades';
        vPatch({lados_oculares,...(vinculo?{[campo]:[...v[campo],vinculo.id]}:{})});
      }}/>
    <IdentidadVariante v={v} patch={vPatch} pesoTotal={variantes.reduce((p,x)=>p+x.peso,0)}
      onProcesando={ctx.onProcesandoImagen} onQuitar={()=>{
        quitarVariante(b,v.id,patch);
        abrir('ficha:variantes');
      }}/>
  </>;
  if(nodo.tipo==='atributos_variante')return <AtributosVariante v={v} patch={vPatch} atributos={atributosVisibles(b,ctx)} base={valoresBorrador(b,ctx)}/>;
  if(nodo.tipo==='equipo_variante')return <EquipoVariante key={v.id} v={v} ctx={ctx} patch={vPatch} abrir={abrir}/>;
  if(nodo.tipo==='pieza_variante')return <PiezaVariante v={v} patch={vPatch} slot={String(nodo.ruta[4])} catalogo={catalogo}/>;
  if(nodo.tipo==='poderes_variante')return <PoderesVariante v={v} patch={vPatch} catalogo={catalogo} crear={crearPoder?tipo=>crearPoder(tipo,{tipo:'variante',id:v.id}):undefined}/>;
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
