'use client';

import {useState} from 'react';
import {Plus} from 'lucide-react';
import IconoYugen from '../IconoYugen';
import type {DestinoPoder} from '../../lib/yunque-ficha';
import type {Borrador, Creacion} from '../../lib/yunque-borrador';
import {CAMPOS_VINCULOS, EVENTOS_NIVEL, type DesbloqueosNivel, type EventoNivel, type NivelCreacion, type NivelesCreacion} from '../../lib/niveles-creaciones';

const TITULOS = {habilidades: 'Concede habilidades', pasivas: 'Concede pasivas', ensena: 'Enseña habilidades permanentemente'};
type Props = {
  b: Borrador;
  monstruo: boolean;
  catalogo: Creacion[];
  atributos: {clave: string; etiqueta: string}[];
  onChange: (niveles: NivelesCreacion | null) => void;
  regreso?:Extract<DestinoPoder,{tipo:'nivel'}>;
  crearPoder?:(nivel:number,campo:typeof CAMPOS_VINCULOS[number],rama?:string)=>void;
};

export default function EditorNiveles({b, monstruo, catalogo, atributos, onChange,regreso,crearPoder}: Props) {
  const config = b.niveles;
  const [elegido,setElegido]=useState(()=>Math.max(0,config?.niveles.findIndex(n=>n.nivel===regreso?.nivel)??0));
  const seleccion=Math.min(elegido,(config?.niveles.length||1)-1);
  const maximo = monstruo ? b.nivelMaximo : 100;
  const inicial: NivelCreacion = {nivel: 1, ...(monstruo ? {} : {meta: 0})};
  const opciones = catalogo.filter(c => c.id !== b.id && !c.ligado_al_alma && !c.personal_de);
  const stats = [...new Map([...atributos, {clave: 'dano', etiqueta: 'Daño adicional'}].map(a => [a.clave, a])).values()]
    .filter(a => !['nivel', 'exp_total', 'experiencia'].includes(a.clave));
  const actualizar = (i: number, fila: NivelCreacion) => config && onChange({...config, niveles: config.niveles.map((n, j) => i === j ? fila : n)});
  function recompensas(valor: DesbloqueosNivel, cambiar: (v: DesbloqueosNivel) => void,nivel:number,rama?:string) {
    const eliminadas=(valor.acciones||[]).filter(id=>!b.efectos.some(e=>e.id===id));
    return <div className="space-y-3">
      {(b.efectos.length > 0 || eliminadas.length > 0) && <details>
        <summary>Acciones y reacciones {valor.acciones?.length ? `· ${valor.acciones.length}` : ''}</summary>
        {eliminadas.map(id=><button type="button" className="yq-boton" key={id}
          onClick={()=>cambiar({...valor,acciones:valor.acciones?.filter(a=>a!==id)})}>Quitar acción eliminada</button>)}
        {b.efectos.map(e => <label key={e.id} className="flex items-center gap-2">
          <input type="checkbox" checked={!!valor.acciones?.includes(e.id)} onChange={ev => cambiar({...valor, acciones: ev.target.checked ? [...valor.acciones || [], e.id] : valor.acciones?.filter(id => id !== e.id)})}/>
          {e.reaccion || e.defensa ? 'Reacción · ' : ''}{e.nombre || 'Acción sin nombre'}
        </label>)}
      </details>}
      {CAMPOS_VINCULOS.filter(campo => campo !== 'ensena' || b.tipo === 'habilidad').map(campo => {
        const lista = valor[campo] || [];
        const tipo = campo === 'pasivas' ? 'pasiva' : 'habilidad';
        return <div key={campo}>
          <div className="yq-selector-cab">
            <p className="text-sm">{TITULOS[campo]}</p>
            {crearPoder&&<button type="button" className="yq-boton" disabled={lista.length>=20}
              onClick={()=>crearPoder(nivel,campo,rama)}><Plus size={14}/>Crear {tipo}</button>}
          </div>
          {lista.map(id => <div key={id} className="flex items-center justify-between gap-2">
            <span>{opciones.find(c => c.id === id)?.nombre || 'Creación no disponible'}</span>
            <button type="button" className="yq-boton" onClick={() => cambiar({...valor, [campo]: lista.filter(x => x !== id)})}>Quitar</button>
          </div>)}
          <select aria-label={TITULOS[campo]} value="" disabled={lista.length >= 20}
            onChange={e => e.target.value && cambiar({...valor, [campo]: [...lista, e.target.value]})}>
            <option value="">Añadir {tipo}</option>
            {opciones.filter(c => c.tipo_creacion === tipo && !lista.includes(c.id)).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>;
      })}
      {(b.tipo === 'objeto' || monstruo) && <details>
        <summary>Bonos de estadísticas</summary>
        <div className="grid grid-cols-2 gap-2">{stats.map(a => <label className="yq-campo" key={a.clave}>
          <span>{a.etiqueta}</span>
          <input type="number" min={-1000} max={1000} step="any" placeholder="0" value={valor.stats?.[a.clave] ?? ''}
            onChange={e => {
              const cambios = {...valor.stats};
              if (e.target.value && Number(e.target.value)) cambios[a.clave] = Number(e.target.value);
              else delete cambios[a.clave];
              cambiar({...valor, stats: cambios});
            }}/>
        </label>)}</div>
      </details>}
    </div>;
  }
  return <section className="yq-editor yq-niveles-editor" aria-label="Configurar progresión por nivel">
    <label className="yq-ficha-checkbox"><input type="checkbox" checked={!!config}
      onChange={e => onChange(e.target.checked ? {niveles: [inicial], ...(monstruo ? {} : {evento: b.tipo === 'pasiva' ? 'activar_regla' : 'uso'})} : null)}/>
      {monstruo ? 'Configurar desbloqueos por nivel' : 'Activar progreso por copia'}</label>
    {config && <>
      {!monstruo && <label className="yq-campo"><span>Evento que otorga un punto</span>
        <select value={config.evento} onChange={e => onChange({...config, evento: e.target.value as EventoNivel})}>
          {Object.entries(EVENTOS_NIVEL).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
        </select>
      </label>}
      {!monstruo&&<div className="grid grid-cols-2 gap-2">
        <label className="yq-campo"><span>Nivel inicial</span><select value={config.inicial??1} onChange={e=>{
          const inicial=Number(e.target.value) as 0|1;
          const niveles=config.niveles.filter((n,i)=>!i||n.nivel>inicial).map((n,i)=>i?n:{...n,nivel:inicial});
          onChange({...config,inicial,niveles});
        }}><option value={1}>1</option><option value={0}>0</option></select></label>
        <label className="yq-campo"><span>Revelar desde nivel</span><input type="number" min={config.inicial??1} max={100}
         value={config.visible_desde??''} onChange={e=>onChange({...config,visible_desde:e.target.value?Number(e.target.value):undefined})}/></label>
      </div>}
      {!!config.eventos?.length&&<fieldset className="space-y-2">
        <legend>Premios por evento</legend>
        <label className="yq-campo"><span>Tope por encuentro</span><input type="number" min={1} max={1000} value={config.tope_encuentro??''}
         onChange={e=>onChange({...config,tope_encuentro:e.target.value?Number(e.target.value):undefined})}/></label>
        {config.eventos.map((premio,i)=><div key={premio.evento} className="grid grid-cols-3 gap-2">
          <span>{EVENTOS_NIVEL[premio.evento]}</span>
          {(['puntos','maximo'] as const).map(k=><label className="yq-campo" key={k}><span>{k==='puntos'?'Puntos':'Máximo de usos'}</span>
            <input type="number" min={1} max={k==='puntos'?100:1000} value={premio[k]} onChange={e=>onChange({...config,
              eventos:config.eventos?.map((p,j)=>i===j?{...p,[k]:Number(e.target.value)}:p)})}/></label>)}
        </div>)}
      </fieldset>}
      <p className="yq-nota">Las acciones sin desbloqueo se incluyen desde el nivel {config.inicial??1}.</p>
      <div className="yq-ruta-niveles" aria-label="Niveles configurados" role="group">
        {config.niveles.map((fila,i)=>{
          const premios=CAMPOS_VINCULOS.reduce((n,c)=>n+(fila[c]?.length||0),fila.acciones?.length||0)+Object.keys(fila.stats||{}).length;
          return <button type="button" aria-pressed={i===seleccion} key={i} onClick={()=>setElegido(i)}>
            <span className="yq-nivel-medalla"><IconoYugen id={fila.evoluciones?.length?'alma':i===0?'libro':'rayo'} size={18}/>{fila.nivel}</span>
            <span>{i===0?'Inicial':monstruo?`Nivel ${fila.nivel}`:`${fila.meta} puntos`}</span>
            {(premios>0||!!fila.evoluciones?.length)&&<small>{premios>0?`${premios} desbloqueos`:''}{fila.evoluciones?.length?` ${fila.evoluciones.length} evoluciones`:''}</small>}
          </button>;
        })}
        {config.niveles.length<30&&(config.niveles.at(-1)?.nivel||1)<maximo&&<button type="button" className="yq-nivel-nuevo" onClick={()=>{
          const ultimo=config.niveles[config.niveles.length-1];
          setElegido(config.niveles.length);
          onChange({...config,niveles:[...config.niveles,{nivel:ultimo.nivel+1,...(monstruo?{}:{meta:(ultimo.meta||0)+5})}]});
        }}><span className="yq-nivel-medalla"><Plus size={20}/></span><span>Añadir nivel</span></button>}
      </div>
      {config.niveles.map((fila,i)=>i===seleccion&&<div key={i} className="yq-nivel-detalle">
        <h4>Nivel {fila.nivel}</h4>
        <div className="space-y-3">
          {i > 0 && <div className="grid grid-cols-2 gap-2">
            <label className="yq-campo"><span>Nivel</span><input type="number" min={(config.inicial??1)+1} max={maximo} value={fila.nivel}
              onChange={e => actualizar(i, {...fila, nivel: Number(e.target.value)})}/></label>
            {!monstruo && <label className="yq-campo"><span>Meta acumulada</span><input type="number" min={1} max={100000}
              value={fila.meta ?? ''} onChange={e => actualizar(i, {...fila, meta: Number(e.target.value)})}/></label>}
          </div>}
          {recompensas(fila, d => actualizar(i, {...fila, ...d}),fila.nivel)}
          {(fila.evoluciones || []).map(rama => <fieldset key={rama.id} className="space-y-2 rounded border border-neutral-700 p-2">
            <legend>Evolución</legend>
            <label className="yq-campo"><span>Nombre</span><input maxLength={100} value={rama.nombre}
              onChange={e => actualizar(i, {...fila, evoluciones: fila.evoluciones?.map(r => r.id === rama.id ? {...r, nombre: e.target.value} : r)})}/></label>
            {recompensas(rama, d => actualizar(i, {...fila, evoluciones: fila.evoluciones?.map(r => r.id === rama.id ? {...r, ...d} : r)}),fila.nivel,rama.id)}
            <button type="button" className="yq-boton" onClick={() => actualizar(i, {...fila, evoluciones: fila.evoluciones?.filter(r => r.id !== rama.id)})}>Quitar evolución</button>
          </fieldset>)}
          {!monstruo && (fila.evoluciones?.length || 0) < 6 && <button type="button" className="yq-boton"
            onClick={() => actualizar(i, {...fila, evoluciones: [...fila.evoluciones || [], {id: crypto.randomUUID(), nombre: ''}]})}>Añadir evolución</button>}
          {i > 0 && <button type="button" className="yq-boton is-peligro" onClick={()=>{
            setElegido(i-1);
            onChange({...config,niveles:config.niveles.filter((_,j)=>j!==i)});
          }}>Quitar nivel</button>}
        </div>
      </div>)}
    </>}
  </section>;
}
