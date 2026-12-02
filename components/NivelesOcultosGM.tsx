"use client";
import {useCallback,useEffect,useState} from 'react';
import {mensajeError} from '../lib/errores';
import {supabase} from '../lib/supabase';

type CopiaConNivel={
  copia_id:string;forja_id:string;nombre:string;imagen_url?:string|null;origen?:string|null;
  heredada:boolean;suspendida:boolean;activa:boolean;puntos:number;nivel:number;visible_desde?:number|null;
  niveles:{nivel:number;meta:number}[];fases:{nombre:string;nivel:number}[];
};

const leerNiveles=(personajeId:number)=>supabase.rpc('gm_niveles_creaciones',{p_personaje:personajeId});

/** El GM decide a qué nivel tiene un personaje cada habilidad con niveles, incluidas las heredadas y ocultas. */
export default function NivelesOcultosGM({personajeId}:{personajeId:number}){
  const [copias,setCopias]=useState<CopiaConNivel[]>([]),[elegidos,setElegidos]=useState<Record<string,number>>({});
  const [error,setError]=useState(''),[aviso,setAviso]=useState(''),[ocupado,setOcupado]=useState(false);
  const aplicar=useCallback((r:Awaited<ReturnType<typeof leerNiveles>>)=>{
    if(r.error){setError(mensajeError(r.error,'No se pudieron cargar los niveles.'));return;}
    setError('');setCopias((r.data||[]) as CopiaConNivel[]);setElegidos({});
  },[]);
  const cargar=useCallback(async()=>aplicar(await leerNiveles(personajeId)),[aplicar,personajeId]);
  useEffect(()=>{
    let vigente=true;
    leerNiveles(personajeId).then(r=>{if(vigente)aplicar(r);});
    return()=>{vigente=false;};
  },[aplicar,personajeId]);
  async function fijar(c:CopiaConNivel){
    const nivel=elegidos[c.copia_id];
    if(nivel===undefined||nivel===c.nivel||ocupado)return;
    setOcupado(true);setAviso('');setError('');
    try{
      const r=await supabase.rpc('gm_fijar_nivel_creacion',{p_copia:c.copia_id,p_nivel:nivel});
      if(r.error)throw r.error;
      setAviso(`${c.nombre} queda en nivel ${nivel}. Se aplicará desde el próximo encuentro.`);
      await cargar();
    }catch(e){setError(mensajeError(e,'No se pudo fijar el nivel.'));}
    finally{setOcupado(false);}
  }
  return <details className="pj-section">
    <summary>Niveles de habilidades heredadas y ocultas</summary>
    <p className="text-sm text-neutral-400">Elige el nivel de cada copia de este personaje. Mientras esté por debajo de su nivel de revelación, el jugador no sabrá que la tiene. Las fases por encima de su nivel no aparecen en su ficha ni en combate.</p>
    {error&&<p className="pj-notice pj-error" role="alert">{error}</p>}
    {aviso&&<p className="pj-notice" role="status">{aviso}</p>}
    {!copias.length&&!error&&<p className="pj-empty">Este personaje no tiene habilidades con niveles.</p>}
    <div className="grid gap-3">
      {copias.map(c=>{
        const nivel=elegidos[c.copia_id]??c.nivel;
        const oculto=c.visible_desde!=null&&nivel<c.visible_desde;
        return <article key={c.copia_id} className="rounded-lg border border-neutral-800 p-3">
          <div className="flex flex-wrap items-center gap-3">
            {c.imagen_url&&<img src={c.imagen_url} alt="" width={36} height={36} className="rounded"/>}
            <div className="min-w-0 flex-1">
              <strong>{c.nombre}</strong>
              <p className="text-xs text-neutral-400">{c.origen||'Entrega directa'}{c.suspendida?' · Suspendida: el personaje ya no cumple su linaje o clan':!c.activa?' · Desactivada por el jugador':''}</p>
            </div>
            <label className="text-sm">Nivel
              <select aria-label={`Nivel de ${c.nombre}`} className="ml-2 rounded border border-neutral-700 bg-neutral-950 p-1" disabled={ocupado}
                value={nivel} onChange={e=>setElegidos({...elegidos,[c.copia_id]:Number(e.target.value)})}>
                {c.niveles.map(n=><option key={n.nivel} value={n.nivel}>{n.nivel}{c.visible_desde!=null&&n.nivel<c.visible_desde?' · oculto':''}</option>)}
              </select>
            </label>
            <button type="button" className="rounded border border-neutral-700 px-3 py-1 text-sm disabled:opacity-40" disabled={ocupado||nivel===c.nivel} onClick={()=>void fijar(c)}>Guardar</button>
          </div>
          <p className="mt-2 text-xs text-neutral-400">
            {oculto?`Oculta para el jugador hasta el nivel ${c.visible_desde}.`:'Visible para el jugador.'} Progreso actual: {c.puntos} puntos (nivel {c.nivel}).
          </p>
          {c.fases.length>0&&<ul className="mt-1 flex flex-wrap gap-2 text-xs">
            {c.fases.map(f=><li key={f.nombre} className={`rounded border px-2 py-0.5 ${nivel>=f.nivel?'border-emerald-700 text-emerald-300':'border-neutral-800 text-neutral-500'}`}>
              {nivel>=f.nivel?'◆':'◇'} {f.nombre} · nivel {f.nivel}
            </li>)}
          </ul>}
        </article>;
      })}
    </div>
  </details>;
}
