'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {supabase} from '../../lib/supabase';
import {mensajeError} from '../../lib/errores';

type Heredada = {
 habilidad_id: string; nombre: string; imagen_url?: string | null;
 nivel: number | null; por_defecto: number; visible_desde?: number | null;
 niveles: number[]; fases: {nombre: string; nivel: number}[];
};

const leer = (id: string) => supabase.rpc('gm_forja_niveles_heredados', {p_forja: id});

/** Nivel con el que esta ficha de la Forja lleva sus habilidades heredadas (Rei-Gan). */
export default function NivelesHeredadosForja({id}: {id: string}) {
 const [lista, setLista] = useState<Heredada[]>([]);
 const [error, setError] = useState(''), [aviso, setAviso] = useState(''), [ocupado, setOcupado] = useState(false);
 const dialogo = useRef<HTMLDialogElement>(null);
 const boton = useRef<HTMLButtonElement>(null);
 const aplicar = useCallback((r: Awaited<ReturnType<typeof leer>>) => {
  if (r.error) {setError(mensajeError(r.error, 'No se pudieron cargar los niveles heredados.')); return;}
  setError(''); setLista((r.data || []) as Heredada[]);
 }, []);
 useEffect(() => {
  let vigente = true;
  leer(id).then(r => {if (vigente) aplicar(r);});
  return () => {vigente = false;};
 }, [aplicar, id]);

 async function fijar(h: Heredada, valor: string) {
  if (ocupado) return;
  setOcupado(true); setAviso(''); setError('');
  try {
   const nivel = valor === '' ? null : Number(valor);
   const r = await supabase.rpc('gm_forja_fijar_nivel_heredado', {p_forja: id, p_habilidad: h.habilidad_id, p_nivel: nivel});
   if (r.error) throw r.error;
   setAviso(`${h.nombre}: ${nivel === null ? `nivel por defecto (${h.por_defecto})` : `nivel ${nivel}`}. Se aplica al añadir esta ficha a un encuentro.`);
   aplicar(await leer(id));
  } catch (e) {setError(mensajeError(e, 'No se pudo guardar el nivel.'));}
  finally {setOcupado(false);}
 }

 if (!lista.length && !error) return null;
 return <>
  <button ref={boton} type="button" className="yq-boton" onClick={() => dialogo.current?.showModal()}>
   Niveles heredados
  </button>
  <dialog ref={dialogo} aria-labelledby="niveles-heredados-titulo" onClose={() => boton.current?.focus()}
   className="m-auto max-h-[85vh] w-[min(94vw,36rem)] overflow-auto rounded-xl border border-neutral-700 bg-neutral-950 p-5 text-neutral-100 backdrop:bg-black/75">
   <div className="flex items-center justify-between gap-3">
    <h2 id="niveles-heredados-titulo" className="text-xl">Niveles heredados</h2>
    <button type="button" className="yq-boton" onClick={() => dialogo.current?.close()}>Cerrar</button>
   </div>
   <p className="mt-2 text-sm text-neutral-400">Nivel con el que esta ficha lleva sus habilidades de linaje al entrar en un encuentro. También se aplica al crear un cuerpo de campaña desde esta ficha; después, ese cuerpo progresa por su cuenta.</p>
   {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
   {aviso && <p role="status" className="mt-3 text-sm text-emerald-300">{aviso}</p>}
   <div className="mt-4 space-y-3">
    {lista.map(h => {
     const efectivo = h.nivel ?? h.por_defecto;
     return <article key={h.habilidad_id} className="rounded-lg border border-neutral-800 p-3">
      <div className="flex flex-wrap items-center gap-3">
       {h.imagen_url && <img src={h.imagen_url} alt="" width={36} height={36} className="rounded"/>}
       <strong className="flex-1">{h.nombre}</strong>
       <label className="text-sm">Nivel
        <select aria-label={`Nivel de ${h.nombre}`} className="ml-2 rounded border border-neutral-700 bg-neutral-950 p-1"
         disabled={ocupado} value={h.nivel ?? ''} onChange={e => void fijar(h, e.target.value)}>
         <option value="">Por defecto ({h.por_defecto})</option>
         {h.niveles.map(n => <option key={n} value={n}>{n}{h.visible_desde != null && n < h.visible_desde ? ' · oculto' : ''}</option>)}
        </select>
       </label>
      </div>
      {h.fases.length > 0 && <ul className="mt-2 flex flex-wrap gap-2 text-xs">
       {h.fases.map(f => <li key={f.nombre} className={`rounded border px-2 py-0.5 ${efectivo >= f.nivel ? 'border-emerald-700 text-emerald-300' : 'border-neutral-800 text-neutral-500'}`}>
        {efectivo >= f.nivel ? '◆' : '◇'} {f.nombre} · nivel {f.nivel}
       </li>)}
      </ul>}
     </article>;
    })}
   </div>
  </dialog>
 </>;
}
