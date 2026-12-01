'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { mensajeError } from '../../lib/errores';
import { contenidoDimension, moverADimension, prepararDimension, quitarDimension, type Combate } from '../../lib/combate';
import { describirReglas, esPersistente } from '../../lib/dimensiones';
import type { FilaDimension } from './ListaObjetos';

/**
 * Dimensiones de bolsillo en el encuentro (GM): añadirlas en preparación (con sus cautivos), ver quién está
 * dentro, meter/sacar a mano y, al terminar, guardar lo que se queda dentro.
 */
export default function PanelDimensionesCombate({ combate: c, ocupado, onGuardar }: { combate: Combate; ocupado: boolean; onGuardar: (c: Combate) => Promise<void> }) {
    const [filas, setFilas] = useState<FilaDimension[]>([]), [error, setError] = useState(''), [aviso, setAviso] = useState(''), [duenos, setDuenos] = useState<Record<string, string>>({}), [mover, setMover] = useState<Record<string, string>>({});
    useEffect(() => {
        let vivo = true;
        void supabase.from('dimensiones_bolsillo').select('id,nombre,descripcion,personaje_id,mapa,reglas,permisos,contenido').order('nombre').then(r => { if (!vivo) return; if (r.error) setError('No se pudieron leer las dimensiones de bolsillo.'); else setFilas((r.data || []) as FilaDimension[]); });
        return () => { vivo = false; };
    }, []);
    const activas = c.dimensiones || [];
    if (!filas.length && !activas.length) return null;
    const duenoSugerido = (d: FilaDimension) => c.miembros.find(m => d.personaje_id != null && m.personaje_id != null && String(m.personaje_id) === String(d.personaje_id))?.id || '';
    const hacer = async (f: () => Combate | Promise<void>, ok?: string) => { setError(''); setAviso(''); try { const r = await f(); if (r) await onGuardar(r); if (ok) setAviso(ok); } catch (e) { setError(mensajeError(e)); } };

    return <details className="rounded-xl border border-violet-800 p-4 my-4" open={activas.length > 0}>
        <summary className="cursor-pointer font-semibold">Dimensiones de bolsillo{activas.length ? ` · ${activas.length} en el encuentro` : ''}</summary>
        {error && <p role="alert" className="text-red-300 text-sm my-2">{error}</p>}
        {aviso && <p className="text-emerald-300 text-sm my-2">{aviso}</p>}
        {activas.map(d => {
            const dentro = c.miembros.filter(m => m.en_dimension === d.id), dueno = c.miembros.find(m => m.id === d.dueno), fila = filas.find(f => f.id === d.id);
            return <div key={d.id} className="border border-neutral-700 rounded-lg p-3 my-2 text-sm grid gap-2">
                <div className="flex flex-wrap gap-2 items-center justify-between"><strong>{d.nombre}</strong><span className="text-neutral-400">Dueño: {dueno?.nombre || 'fuera del encuentro'}{d.turnos_restantes !== undefined ? ` · ${d.turnos_restantes} turnos` : ''}{d.esfera ? ' · esfera en el campo' : ''}</span></div>
                <small className="text-neutral-400">{describirReglas(d.reglas)}</small>
                <div>Dentro: {dentro.length ? dentro.map(m => <span key={m.id} className="inline-flex items-center gap-1 mr-2">{m.nombre}{d.oxigeno[m.id] !== undefined && ` (O₂ ${Math.max(0, d.oxigeno[m.id])})`}{c.fase === 'en_curso' && <button type="button" className="underline text-xs" disabled={ocupado} onClick={() => void hacer(() => moverADimension(c, m.id, null))}>sacar</button>}</span>) : 'nadie'}</div>
                {c.fase === 'en_curso' && <div className="flex gap-2 items-center"><select aria-label={`Meter en ${d.nombre}`} className="bg-neutral-900 p-1" value={mover[d.id] || ''} onChange={e => setMover({ ...mover, [d.id]: e.target.value })}><option value="">Meter a alguien…</option>{c.miembros.filter(m => m.en_dimension !== d.id && !m.esfera_de).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select><button type="button" className="underline" disabled={ocupado || !mover[d.id]} onClick={() => void hacer(() => moverADimension(c, mover[d.id], d.id))}>Meter</button></div>}
                {c.fase === 'preparacion' && <button type="button" className="underline justify-self-start" disabled={ocupado} onClick={() => void hacer(() => quitarDimension(c, d.id))}>Quitar del encuentro</button>}
                {c.fase === 'finalizado' && fila && <button type="button" className="underline justify-self-start" disabled={ocupado} onClick={() => void hacer(async () => {
                    const contenido = contenidoDimension(c, d.id);
                    const r = await supabase.from('dimensiones_bolsillo').update({ contenido }).eq('id', d.id);
                    if (r.error) throw r.error;
                }, esPersistente(d.reglas) ? `Guardado: ${contenidoDimension(c, d.id).prisioneros.length} cautivo(s) seguirán dentro.` : 'Guardado el almacén (esta dimensión no retiene a nadie).')}>Guardar lo que queda dentro</button>}
            </div>;
        })}
        {c.fase === 'preparacion' && <div className="grid gap-2 mt-3">
            {filas.filter(f => !activas.some(a => a.id === f.id)).map(f => <div key={f.id} className="flex flex-wrap gap-2 items-center text-sm">
                <strong>{f.nombre}</strong>
                <select aria-label={`Dueño de ${f.nombre} en este encuentro`} className="bg-neutral-900 p-1" value={duenos[f.id] ?? duenoSugerido(f)} onChange={e => setDuenos({ ...duenos, [f.id]: e.target.value })}>
                    <option value="">Elige al dueño…</option>{c.miembros.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                </select>
                <button type="button" className="underline" disabled={ocupado || !(duenos[f.id] ?? duenoSugerido(f))} onClick={() => void hacer(() => {
                    const dueno = c.miembros.find(m => m.id === (duenos[f.id] ?? duenoSugerido(f)))!;
                    return prepararDimension(c, { id: f.id, nombre: f.nombre, mapa: f.mapa, reglas: f.reglas }, { id: dueno.id, bando: dueno.bando, personaje_id: dueno.personaje_id }, f.contenido);
                }, `${f.nombre} se une al encuentro.`)}>Añadir al encuentro</button>
                {(f.contenido.prisioneros.length > 0) && <small className="text-amber-300">{f.contenido.prisioneros.length} cautivo(s) dentro</small>}
            </div>)}
            <small className="text-neutral-400">Para usarla en combate, el dueño necesita una habilidad con «Dimensión de bolsillo» (absorber, entrar, salir, expulsar) en el Yunque.</small>
        </div>}
    </details>;
}
