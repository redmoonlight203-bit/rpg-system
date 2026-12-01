'use client';
// Dimensiones de bolsillo: el GM las crea, decora, configura y asigna a un personaje. Si las marca como
// editables, el dueño puede decorarlas (y ajustar curación/oxígeno) desde su ficha, fuera de combate.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { mensajeError } from '../../../lib/errores';
import { Cabecera } from '../../../components/layout/Cabecera';
import { useDialogo } from '../../../components/Dialogo';
import ForjaEscenarios from '../../../components/ForjaEscenarios';
import FormReglasDimension from '../../../components/dimensiones/FormReglasDimension';
import ListaObjetos, { type FilaDimension } from '../../../components/dimensiones/ListaObjetos';
import { generarMapaV4 } from '../../../lib/mapas-v4';
import { REGLAS_BASE, describirReglas, validarDimension, type FichaParticipante } from '../../../lib/dimensiones';
import type { MapaCombate } from '../../../lib/combate';
import '../../../components/dimensiones/dimensiones.css';

type Personaje = { id: number | string; nombre: string };
type Plantilla = { id: string; nombre: string };

function nueva(): FilaDimension {
    const base: MapaCombate = { id: '', version: 1, nombre: 'Dimensión', columnas: 16, filas: 16, celdas: {} };
    return { id: '', nombre: 'Nueva dimensión', descripcion: '', personaje_id: null, mapa: generarMapaV4(base, { semilla: crypto.randomUUID().slice(0, 8), bioma: 'vacio', densidad: .4 }), reglas: structuredClone(REGLAS_BASE), permisos: { mapa: true, reglas: false }, contenido: { prisioneros: [], objetos: [] } };
}

export default function Dimensiones() {
    const { confirmar } = useDialogo();
    const [filas, setFilas] = useState<FilaDimension[]>([]), [personajes, setPersonajes] = useState<Personaje[]>([]), [plantillas, setPlantillas] = useState<Plantilla[]>([]);
    const [borrador, setBorrador] = useState<FilaDimension | null>(null), [ocupado, setOcupado] = useState(false), [error, setError] = useState(''), [aviso, setAviso] = useState('');
    const cargar = useCallback(async () => {
        const [d, p, f] = await Promise.all([
            supabase.from('dimensiones_bolsillo').select('id,nombre,descripcion,personaje_id,mapa,reglas,permisos,contenido').order('nombre'),
            supabase.from('personajes').select('id,nombre').eq('estado_aprobacion', 'aprobado').eq('estado_vida', 'vivo').order('nombre'),
            supabase.from('forja_maestra').select('id,nombre').eq('estado', 'aprobado').eq('tipo_creacion', 'personaje').order('nombre'),
        ]);
        if (d.error) { setError(`No se pudieron leer las dimensiones (${d.error.message}). ¿Falta aplicar la migración «dimensiones_bolsillo»?`); return; }
        setFilas((d.data || []) as FilaDimension[]); setPersonajes((p.data || []) as Personaje[]); setPlantillas((f.data || []) as Plantilla[]);
    }, []);
    useEffect(() => { void (async () => { await cargar(); })(); }, [cargar]);
    const nombrePj = useMemo(() => new Map(personajes.map(p => [String(p.id), p.nombre])), [personajes]);
    const fallo = borrador ? validarDimension({ id: borrador.id || 'nueva', nombre: borrador.nombre, mapa: borrador.mapa, reglas: borrador.reglas }) : undefined;

    async function guardar() {
        if (!borrador || fallo) return;
        setOcupado(true); setError(''); setAviso('');
        try {
            const fila = { nombre: borrador.nombre.trim(), descripcion: borrador.descripcion || null, personaje_id: borrador.personaje_id == null || borrador.personaje_id === '' ? null : Number(borrador.personaje_id), mapa: borrador.mapa, reglas: borrador.reglas, permisos: borrador.permisos, contenido: borrador.contenido };
            const r = borrador.id ? await supabase.from('dimensiones_bolsillo').update(fila).eq('id', borrador.id).select('id').single() : await supabase.from('dimensiones_bolsillo').insert(fila).select('id').single();
            if (r.error) throw r.error;
            setBorrador({ ...borrador, id: r.data.id }); setAviso('Dimensión guardada.'); await cargar();
        } catch (e) { setError(mensajeError(e, 'No se pudo guardar la dimensión.')); } finally { setOcupado(false); }
    }
    async function borrar() {
        if (!borrador?.id || !await confirmar({ titulo: 'Cerrar dimensión', mensaje: `¿Borrar «${borrador.nombre}»? Lo que quede dentro se pierde.`, aceptar: 'Borrar', peligro: true })) return;
        setOcupado(true);
        try { const r = await supabase.from('dimensiones_bolsillo').delete().eq('id', borrador.id); if (r.error) throw r.error; setBorrador(null); await cargar(); }
        catch (e) { setError(mensajeError(e, 'No se pudo borrar.')); } finally { setOcupado(false); }
    }
    async function anadirMonstruo(id: string) {
        if (!borrador?.reglas.monstruos || !id) return;
        try {
            const r = await supabase.rpc('combate_preparar_personaje', { p_forja: id });
            if (r.error) throw r.error;
            const ficha = r.data as FichaParticipante;
            setBorrador({ ...borrador, reglas: { ...borrador.reglas, monstruos: { ...borrador.reglas.monstruos, fichas: [...borrador.reglas.monstruos.fichas, ficha].slice(0, 10) } } });
        } catch (e) { setError(mensajeError(e, 'No se pudo preparar el monstruo.')); }
    }

    return <main className="dim-pagina">
        <Cabecera kanji="界" migas="Kuroi · Dimensiones" titulo="Dimensiones de bolsillo" subtitulo="Espacios propios de un personaje (como un Kamui): un tablero aparte con sus reglas. Asígnalas y decide si el jugador puede decorarlas."
            acciones={<button type="button" className="dim-boton is-principal" onClick={() => { setError(''); setAviso(''); setBorrador(nueva()); }}><Plus size={16} aria-hidden="true" />Nueva dimensión</button>} />
        {error && <p role="alert" className="dim-alerta">{error}</p>}
        {!borrador && <div className="dim-rejilla">
            {filas.map(d => <button type="button" key={d.id} className="dim-carta" onClick={() => { setError(''); setAviso(''); setBorrador(structuredClone(d)); }}>
                <strong>{d.nombre}</strong>
                <small>{d.personaje_id ? `De ${nombrePj.get(String(d.personaje_id)) || 'un personaje'}` : 'Sin dueño'} · {d.mapa.columnas}×{d.mapa.filas}{d.permisos.mapa ? ' · decorable' : ''}</small>
                <span>{describirReglas(d.reglas)}</span>
                {(d.contenido.prisioneros.length > 0 || d.contenido.objetos.length > 0) && <em>Dentro: {[d.contenido.prisioneros.length && `${d.contenido.prisioneros.length} cautivo(s)`, d.contenido.objetos.length && `${d.contenido.objetos.length} objeto(s)`].filter(Boolean).join(' · ')}</em>}
            </button>)}
            {!filas.length && !error && <p className="dim-pista">Aún no hay dimensiones. Crea la primera y asígnala a un personaje.</p>}
        </div>}
        {borrador && <section className="dim-editor" aria-label="Editar dimensión">
            <header className="dim-editor-cab"><h2>{borrador.id ? 'Editar dimensión' : 'Nueva dimensión'}</h2><button type="button" className="dim-boton" onClick={() => setBorrador(null)} aria-label="Cerrar"><X size={18} /></button></header>
            <div className="dim-datos">
                <label>Nombre<input maxLength={120} value={borrador.nombre} onChange={e => setBorrador({ ...borrador, nombre: e.target.value })} /></label>
                <label>Dueño<select value={borrador.personaje_id == null ? '' : String(borrador.personaje_id)} onChange={e => setBorrador({ ...borrador, personaje_id: e.target.value || null })}><option value="">Sin asignar</option>{personajes.map(p => <option key={String(p.id)} value={String(p.id)}>{p.nombre}</option>)}</select></label>
                <label className="dim-ancho">Descripción<textarea maxLength={2000} rows={2} value={borrador.descripcion || ''} onChange={e => setBorrador({ ...borrador, descripcion: e.target.value })} /></label>
            </div>
            <div className="dim-columnas">
                <div>
                    <h3>Reglas</h3>
                    <FormReglasDimension reglas={borrador.reglas} onChange={reglas => setBorrador({ ...borrador, reglas })} monstruos={borrador.reglas.monstruos && <div className="dim-monstruos">
                        <ul>{borrador.reglas.monstruos.fichas.map((f, i) => <li key={i}>{f.nombre}<button type="button" aria-label={`Quitar ${f.nombre}`} onClick={() => setBorrador({ ...borrador, reglas: { ...borrador.reglas, monstruos: { ...borrador.reglas.monstruos!, fichas: borrador.reglas.monstruos!.fichas.filter((_, j) => j !== i) } } })}><X size={14} /></button></li>)}</ul>
                        <select aria-label="Añadir monstruo" value="" onChange={e => void anadirMonstruo(e.target.value)}><option value="">Añadir monstruo de la Forja…</option>{plantillas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
                        {!borrador.reglas.monstruos.fichas.length && <small>Añade al menos un monstruo.</small>}
                    </div>} />
                    <h3>Lo que puede hacer el dueño</h3>
                    <fieldset className="dim-caja">
                        <label className="dim-check"><input type="checkbox" checked={borrador.permisos.mapa} onChange={e => setBorrador({ ...borrador, permisos: { ...borrador.permisos, mapa: e.target.checked } })} />Decorar el mapa fuera de combate</label>
                        <label className="dim-check"><input type="checkbox" checked={borrador.permisos.reglas} onChange={e => setBorrador({ ...borrador, permisos: { ...borrador.permisos, reglas: e.target.checked } })} />Ajustar curación y oxígeno</label>
                        {borrador.permisos.reglas && <div className="dim-fila">
                            <label>Curación máxima<input type="number" min={0} max={200} value={borrador.permisos.limites?.curacion_max ?? ''} placeholder="la actual" onChange={e => setBorrador({ ...borrador, permisos: { ...borrador.permisos, limites: { ...borrador.permisos.limites, curacion_max: e.target.value === '' ? undefined : Math.max(0, Math.min(200, Number(e.target.value))) } } })} /></label>
                            <label>Oxígeno mínimo<input type="number" min={1} max={30} value={borrador.permisos.limites?.oxigeno_min ?? ''} placeholder="el actual" onChange={e => setBorrador({ ...borrador, permisos: { ...borrador.permisos, limites: { ...borrador.permisos.limites, oxigeno_min: e.target.value === '' ? undefined : Math.max(1, Math.min(30, Number(e.target.value))) } } })} /></label>
                        </div>}
                    </fieldset>
                    <h3>Dentro ahora</h3>
                    <fieldset className="dim-caja">
                        {borrador.contenido.prisioneros.length ? <ul className="dim-lista">{borrador.contenido.prisioneros.map(p => <li key={p.id}>{p.nombre}{p.vida_actual !== undefined && ` · ${p.vida_actual} de vida`}<button type="button" onClick={() => setBorrador({ ...borrador, contenido: { ...borrador.contenido, prisioneros: borrador.contenido.prisioneros.filter(x => x.id !== p.id) } })}>Liberar</button></li>)}</ul> : <small>Nadie atrapado.</small>}
                        {borrador.reglas.almacen && <ListaObjetos objetos={borrador.contenido.objetos} capacidad={borrador.reglas.almacen.capacidad} onChange={objetos => setBorrador({ ...borrador, contenido: { ...borrador.contenido, objetos } })} />}
                    </fieldset>
                </div>
                <div>
                    <h3>Escenario</h3>
                    <ForjaEscenarios key={borrador.id || 'nueva'} mapa={borrador.mapa} ocupado={ocupado} conPisos={false} biomas={['vacio', 'pradera', 'mazmorra', 'ciudad']} titulo="Decorar la dimensión" textoAplicar="Usar este escenario" onAplicar={async m => { setBorrador(b => b && { ...b, mapa: { ...m, pisos: undefined } }); setAviso('Escenario listo: guarda la dimensión para conservarlo.'); }} />
                </div>
            </div>
            <footer className="dim-pie">
                {fallo ? <p className="dim-alerta">{fallo}</p> : aviso && <p className="dim-ok">{aviso}</p>}
                {borrador.id && <button type="button" className="dim-boton is-peligro" disabled={ocupado} onClick={() => void borrar()}><Trash2 size={16} />Borrar</button>}
                <button type="button" className="dim-boton is-principal" disabled={ocupado || !!fallo} onClick={() => void guardar()}><Save size={16} />Guardar dimensión</button>
            </footer>
        </section>}
    </main>;
}
