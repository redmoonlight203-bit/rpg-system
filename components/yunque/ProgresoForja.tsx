'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {supabase} from '../../lib/supabase';
import {useTiempoReal} from '../../lib/useTiempoReal';
import {mensajeError} from '../../lib/errores';

type Ficha = {
 id: number;
 nombre: string;
 nivel: number;
 exp_total: number;
 puntos_habilidad: number;
 atributos: Record<string, number>;
};
type Poder = {
 id: string;
 nombre: string;
 tipo_poder: string | null;
 motivo_entrega: string | null;
 slot_equipado: string | null;
};
type Nodo = {id: string; nombre: string; atributo: string | null; incremento: number | null};
type Progreso = {ficha: Ficha; inventario: Poder[]; aprendidos: Nodo[]};

const poderesIniciales = new Set(['Equipo inicial del personaje','Acciones propias de la Forja','Pasivas propias de la Forja']);

export default function ProgresoForja({id, etiquetas}: {id: string; etiquetas: Record<string, string>}) {
 const [progreso, setProgreso] = useState<Progreso | null>(null);
 const [error, setError] = useState('');
 const dialogo = useRef<HTMLDialogElement>(null);
 const boton = useRef<HTMLButtonElement>(null);

 const cargar = useCallback(async () => {
  try {
   const {data: ficha, error: fallo} = await supabase.from('personajes')
    .select('id,nombre,nivel,exp_total,puntos_habilidad,atributos')
    .eq('forja_origen_id', id).eq('forja_principal', true)
    .eq('estado_vida','vivo').eq('estado_aprobacion','aprobado').maybeSingle<Ficha>();
   if (fallo && !(fallo.code === '42703' && fallo.message.includes('forja_principal'))) throw fallo;
   if (!ficha) {
    dialogo.current?.close();
    setProgreso(null);
    setError('');
    return;
   }
   const [inventario, arbol] = await Promise.all([
    supabase.from('inventario_jugador').select('id,nombre,tipo_poder:configuracion->>tipo_creacion,motivo_entrega,slot_equipado')
     .eq('personaje_id',ficha.id).order('nombre').returns<Poder[]>(),
    supabase.from('arbol_nodos').select('id,nombre,atributo,incremento')
     .eq('personaje_id',ficha.id).not('aprendido_at','is',null).order('aprendido_at').returns<Nodo[]>(),
   ]);
   if (inventario.error || arbol.error) throw inventario.error || arbol.error;
   setProgreso({ficha,inventario:inventario.data || [],aprendidos:arbol.data || []});
   setError('');
  } catch (e) {
   setError(mensajeError(e,'No se pudo cargar el progreso del jugador.'));
  }
 }, [id]);
 useTiempoReal(cargar);
 useEffect(() => {
  const primeraLectura = setTimeout(cargar, 0);
  return () => clearTimeout(primeraLectura);
 }, [cargar]);

 if (!progreso && !error) return null;
 const {ficha,inventario,aprendidos} = progreso || {ficha:null,inventario:[],aprendidos:[]};
 const poderes = inventario.filter(p => (p.tipo_poder === 'habilidad' || p.tipo_poder === 'pasiva')
  && !poderesIniciales.has(p.motivo_entrega || ''));
 const equipo = inventario.filter(p => p.slot_equipado);
 const mochila = inventario.filter(p => !p.slot_equipado && p.tipo_poder !== 'habilidad' && p.tipo_poder !== 'pasiva');

 return <>
  <button ref={boton} type="button" className="yq-boton" onClick={() => dialogo.current?.showModal()}>
   Progreso del jugador
  </button>
  <dialog ref={dialogo} aria-labelledby="progreso-forja-titulo" onClose={() => boton.current?.focus()}
   className="m-auto max-h-[85vh] w-[min(94vw,36rem)] overflow-auto rounded-xl border border-neutral-700 bg-neutral-950 p-5 text-neutral-100 backdrop:bg-black/75">
   <div className="flex items-center justify-between gap-3">
    <h2 id="progreso-forja-titulo" className="text-xl">{ficha?.nombre || 'Progreso del jugador'}</h2>
    <button type="button" className="yq-boton" onClick={() => dialogo.current?.close()}>Cerrar</button>
   </div>
   {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
   {ficha && <div className="mt-4 space-y-4">
    <p>Nivel {ficha.nivel} · {ficha.exp_total.toLocaleString('es')} XP · {ficha.puntos_habilidad} puntos de árbol disponibles</p>
    <section>
     <h3 className="font-semibold">Atributos actuales</h3>
     <dl className="mt-1 grid gap-x-4 sm:grid-cols-2">
      {Object.entries(ficha.atributos).map(([clave,valor]) =>
       <div className="flex justify-between gap-2" key={clave}><dt>{etiquetas[clave] || clave}</dt><dd>{valor}</dd></div>
      )}
     </dl>
    </section>
    {aprendidos.length > 0 && <section>
     <h3 className="font-semibold">Desbloqueos del árbol</h3>
     <ul>{aprendidos.map(n => <li key={n.id}>{n.nombre}{n.atributo && n.incremento != null
      ? ` · +${n.incremento} ${etiquetas[n.atributo] || n.atributo}` : ''}</li>)}</ul>
    </section>}
    {poderes.length > 0 && <section>
     <h3 className="font-semibold">Habilidades y pasivas adquiridas</h3>
     <ul>{poderes.map(p => <li key={p.id}>{p.nombre}{p.motivo_entrega ? ` · ${p.motivo_entrega}` : ''}</li>)}</ul>
    </section>}
    {equipo.length > 0 && <section>
     <h3 className="font-semibold">Equipo actual</h3>
     <ul>{equipo.map(p => <li key={p.id}>{p.nombre}</li>)}</ul>
    </section>}
    {mochila.length > 0 && <section>
     <h3 className="font-semibold">Mochila</h3>
     <ul>{mochila.map(p => <li key={p.id}>{p.nombre}</li>)}</ul>
    </section>}
   </div>}
  </dialog>
 </>;
}
