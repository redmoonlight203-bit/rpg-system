'use client';

import {Plus} from 'lucide-react';
import PortadaYunque from '../../PortadaYunque';
import SelectorCreacionVisual from '../../SelectorCreacionVisual';
import {SLOTS} from '../../../lib/creacion';
import ProbabilidadEquipo from './ProbabilidadEquipo';
import {probabilidadEquipo,type VarianteMonstruo,type EquipoMonstruo} from '../../../lib/monstruos';
import type {Creacion} from '../../../lib/yunque-borrador';
import IconoYugen from '../../IconoYugen';
import type {AtributoForja} from '../contexto';

const BONOS_ACCIONES = [
  {clave:'acciones_principal',etiqueta:'Acciones principales extra'},
  {clave:'acciones_adicional',etiqueta:'Acciones adicionales'},
  {clave:'acciones_legendaria',etiqueta:'Acciones legendarias'},
];
const ESPACIOS = SLOTS.filter(s=>s.clave!=='titulo');
const FIGURA = [['casco','capa'],['mano_der','pechera','mano_izq'],['pantalones'],['zapatos']];
type PropsBase = {v: VarianteMonstruo; patch: (p: Partial<VarianteMonstruo>) => void};

export function IdentidadVariante({v,patch,pesoTotal,onQuitar,onProcesando}:PropsBase&{
  pesoTotal:number;onQuitar:()=>void;onProcesando?:(v:boolean)=>void;
}) {
  return <div className="yq-editor yq-variante-identidad">
    <div className="yq-ficha-campos">
      <label className="yq-campo"><span>Nombre</span><input maxLength={100} value={v.nombre} onChange={e=>patch({nombre:e.target.value})}/></label>
      <label className="yq-campo"><span>Peso de aparición</span><input type="number" min={1} max={1000} value={v.peso} onChange={e=>patch({peso:Number(e.target.value)})}/></label>
    </div>
    <p className="yq-nota">{pesoTotal>0?`${Math.round(1000*v.peso/pesoTotal)/10} % de probabilidad al sortear la variante.`:'Asigna un peso para incluirla en el sorteo.'}</p>
    <details className="yq-variante-retrato">
      <summary>Editar retrato</summary>
      <PortadaYunque nombre={v.nombre} imagen={v.imagen_url||''} icono="bestia" titulo="Retrato en combate"
        emblema={false} onChange={p=>patch({imagen_url:p.imagen||undefined})} onProcesando={onProcesando}/>
    </details>
    <button className="yq-boton is-peligro" type="button" onClick={onQuitar}>Eliminar variante</button>
  </div>;
}

export function AtributosVariante({v,patch,atributos,base}:PropsBase&{atributos:AtributoForja[];base:Record<string,number>}) {
  const lista=[...atributos.filter(a=>!['nivel','experiencia','exp_total'].includes(a.clave)),
    ...BONOS_ACCIONES.filter(a=>!atributos.some(x=>x.clave===a.clave))];
  const claves=new Set(lista.map(a=>a.clave));
  const guardar=(clave:string,n:number)=>{
    const bonos={...v.bonos};
    if(n)bonos[clave]=n;else delete bonos[clave];
    patch({bonos});
  };
  return <div className="yq-editor">
    <p className="yq-nota">Estos ajustes se suman a los atributos que la especie recibe por su nivel.</p>
    <div className="yq-variante-atributos">
      {[...lista,...Object.keys(v.bonos).filter(k=>!claves.has(k)).map(clave=>({clave,etiqueta:clave}))].map(a=>
        <label key={a.clave} className="yq-variante-atributo">
          <span>{a.etiqueta}</span><small>Base media {base[a.clave]||0}</small>
          <input type="number" step="any" min={-1000000} max={1000000} value={v.bonos[a.clave]??''} placeholder="0"
            onChange={e=>guardar(a.clave,Number(e.target.value))}/>
        </label>)}
    </div>
  </div>;
}

export function PoderesVariante({v,patch,catalogo,crear}:PropsBase&{catalogo:Creacion[];crear?:(tipo:'habilidad'|'pasiva')=>void}) {
  return <div className="yq-editor yq-ficha-campos">
    {(['habilidades','pasivas'] as const).map(grupo=><SelectorCreacionVisual key={grupo}
      nombre={grupo==='habilidades'?'Habilidades adicionales':'Pasivas adicionales'} value={v[grupo]}
      items={catalogo.filter(c=>c.tipo_creacion===(grupo==='habilidades'?'habilidad':'pasiva'))}
      maximo={20} onCrear={crear?()=>crear(grupo==='habilidades'?'habilidad':'pasiva'):undefined}
      textoCrear={grupo==='habilidades'?'Crear habilidad':'Crear pasiva'} onChange={ids=>patch({[grupo]:ids})}/>)}
  </div>;
}

const piezaInicial = (modo:EquipoMonstruo['modo'],slot:string):EquipoMonstruo => ({
  modo, opciones:[], ...(modo==='generado'?{
    nombre:slot.startsWith('mano')?'Arma improvisada':'Equipo improvisado',
    rangos:{[slot.startsWith('mano')?'dano':'armadura']:{min:0,max:2}},dados:1,caras:6,
  }:{}),
});

export function cambiarPiezaVariante(v:VarianteMonstruo,slot:string,pieza:EquipoMonstruo|null) {
  const equipamiento={...v.equipamiento};
  if(pieza)equipamiento[slot]=pieza;else delete equipamiento[slot];
  return {equipamiento};
}

export function FiguraVariante({v,catalogo,onAbrir}: {v:VarianteMonstruo;catalogo:Creacion[];onAbrir:(slot:string)=>void}) {
  function espacio(clave:string) {
    const slot=ESPACIOS.find(s=>s.clave===clave)!;
    const pieza=v.equipamiento[clave];
    const subtitulo=pieza?.modo==='generado'?pieza.nombre:pieza?.opciones.length===1
      ?catalogo.find(c=>c.id===pieza.opciones[0])?.nombre:pieza?.opciones.length?`Sortear entre ${pieza.opciones.length}`:undefined;
    return <button type="button" className="yq-variante-hueco" key={clave}
      data-lleno={!!pieza} data-salida={`hueco:${clave}`} onClick={()=>onAbrir(clave)}>
      {pieza?<IconoYugen id={clave.startsWith('mano')?'espada':'escudo'} size={17}/>:<Plus size={14}/>}
      <span>{slot.nombre}<small>{subtitulo||'Vacío'}{pieza?` · ${probabilidadEquipo(pieza.probabilidad)} %`:''}</small></span>
    </button>;
  }
  return <div className="yq-editor yq-variante-equipo">
    <div className="yq-variante-silueta">
      {FIGURA.map((fila,i)=><div key={i}>{fila.map(espacio)}</div>)}
    </div>
    <details className="yq-variante-accesorios"><summary>Accesorios</summary>
      <div>{ESPACIOS.filter(s=>s.clave.startsWith('acc_')).map(s=>espacio(s.clave))}</div>
    </details>
  </div>;
}

export function PiezaVariante({v,patch,slot,catalogo}:PropsBase&{slot:string;catalogo:Creacion[]}) {
  const s=ESPACIOS.find(e=>e.clave===slot);
  if(!s)return null;
  const e=v.equipamiento[slot];
  const poner=(pieza:EquipoMonstruo|null)=>patch(cambiarPiezaVariante(v,slot,pieza));
  const mano=slot.startsWith('mano');
  const modos:{id:EquipoMonstruo['modo'];nombre:string;icono:string}[]=[
    {id:'catalogo',nombre:'De La Creación',icono:'libro'}, {id:'generado',nombre:'Generar al aparecer',icono:'rayo'},
  ];
  return <div className="yq-editor">
    <h4 className="yq-titulo-editor">{s.nombre}</h4>
    <div className="yq-ficha-cartas" role="group" aria-label="Origen de la pieza">
      {modos.map(m=><button key={m.id} type="button" aria-pressed={e?.modo===m.id} onClick={()=>{if(e?.modo!==m.id)poner({...piezaInicial(m.id,slot),probabilidad:e?.probabilidad});}}>
        <IconoYugen id={m.icono} size={22}/><span>{m.nombre}</span>
      </button>)}
    </div>
    {e&&<ProbabilidadEquipo valor={e.probabilidad} onChange={probabilidad=>poner({...e,probabilidad})}/>}
    {e?.modo==='catalogo'&&<SelectorCreacionVisual nombre={`Opciones de ${s.nombre}`}
      items={catalogo.filter(c=>c.tipo_creacion==='objeto'&&s.tipos.includes(c.slot_tipo))}
      value={e.opciones} maximo={100} onChange={opciones=>poner({...e,opciones})}/>}
    {e?.modo==='generado'&&<>
      <label className="yq-campo"><span>Nombre de la pieza</span><input value={e.nombre||''} onChange={x=>poner({...e,nombre:x.target.value})}/></label>
      {mano&&<>
        <label className="yq-ficha-checkbox"><input type="checkbox" checked={!!e.dos_manos} onChange={x=>poner({...e,dos_manos:x.target.checked})}/> Ocupa ambas manos</label>
        <div className="yq-ficha-campos">
          <label className="yq-campo"><span>Dados</span><input type="number" min={1} max={100} value={e.dados??1} onChange={x=>poner({...e,dados:Number(x.target.value)})}/></label>
          <label className="yq-campo"><span>Caras</span><input type="number" min={2} max={1000} value={e.caras??6} onChange={x=>poner({...e,caras:Number(x.target.value)})}/></label>
        </div>
      </>}
      <div className="yq-variante-rangos">{[...new Set(['armadura','dano','bono_impacto','ph',...Object.keys(e.rangos||{})])].map(k=>{
        const r=e.rangos?.[k];
        return <div key={k}>
          <label className="yq-ficha-checkbox"><input type="checkbox" checked={!!r} onChange={x=>{
            const rangos={...e.rangos};
            if(x.target.checked)rangos[k]={min:0,max:1};else delete rangos[k];
            poner({...e,rangos});
          }}/> {k.replaceAll('_',' ')}</label>
          {r&&<div className="yq-ficha-campos">{(['min','max'] as const).map(l=><label className="yq-campo" key={l}>
            <span>{l==='min'?'Mínimo':'Máximo'}</span><input aria-label={`${k} ${l}`} type="number" min={0} step="0.01" value={r[l]}
              onChange={x=>poner({...e,rangos:{...e.rangos,[k]:{...r,[l]:Number(x.target.value)}}})}/>
          </label>)}</div>}
        </div>;
      })}</div>
    </>}
    {e&&<button type="button" className="yq-boton is-peligro" onClick={()=>poner(null)}>Vaciar espacio</button>}
  </div>;
}
