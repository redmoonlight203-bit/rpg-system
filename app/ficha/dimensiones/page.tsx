'use client';
// Dimensiones de bolsillo del jugador: las que el GM asignó a sus personajes. Si el GM lo permite, se decoran
// con la Forja de escenarios y se ajustan curación/oxígeno, siempre fuera de combate (lo comprueba el servidor).
import { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { mensajeError } from '../../../lib/errores';
import { Cabecera } from '../../../components/layout/Cabecera';
import ForjaEscenarios from '../../../components/ForjaEscenarios';
import FormReglasDimension from '../../../components/dimensiones/FormReglasDimension';
import ListaObjetos, { type FilaDimension } from '../../../components/dimensiones/ListaObjetos';
import { describirReglas, validarCambioJugador } from '../../../lib/dimensiones';
import { BIOMAS_DIMENSION_V4 } from '../../../lib/mapas-v4';
import { FondoEscena } from '../../../components/dimensiones/FondoEscena';
import '../../../components/dimensiones/dimensiones.css';

export default function MisDimensiones() {
    const [filas, setFilas] = useState<FilaDimension[]>([]), [elegida, setElegida] = useState<FilaDimension | null>(null), [original, setOriginal] = useState<FilaDimension | null>(null);
    const [ocupado, setOcupado] = useState(false), [error, setError] = useState(''), [aviso, setAviso] = useState(''), [cargado, setCargado] = useState(false);
    const cargar = useCallback(async () => {
        const r = await supabase.from('dimensiones_bolsillo').select('id,nombre,descripcion,personaje_id,mapa,reglas,permisos,contenido').order('nombre');
        if (r.error) setError(mensajeError(r.error, 'No se pudieron leer tus dimensiones.')); else setFilas((r.data || []) as FilaDimension[]);
        setCargado(true);
    }, []);
    useEffect(() => { void (async () => { await cargar(); })(); }, [cargar]);
    const abrir = (d: FilaDimension) => { setError(''); setAviso(''); setElegida(structuredClone(d)); setOriginal(d); };
    const fallo = elegida && original ? validarCambioJugador(original, elegida, elegida.permisos) : undefined;

    async function guardar(d: FilaDimension) {
        if (!original) return;
        const motivo = validarCambioJugador(original, d, d.permisos);
        if (motivo) { setError(motivo); return; }
        setOcupado(true); setError(''); setAviso('');
        try {
            const r = await supabase.rpc('dimension_guardar_jugador', { p_id: d.id, p_mapa: d.mapa, p_reglas: d.reglas });
            if (r.error) throw r.error;
            setOriginal(d); setElegida(d); setAviso('Guardado.'); await cargar();
        } catch (e) { setError(mensajeError(e, 'No se pudo guardar.')); } finally { setOcupado(false); }
    }
    async function guardarObjetos(objetos: FilaDimension['contenido']['objetos']) {
        if (!elegida) return;
        setOcupado(true); setError('');
        try {
            const r = await supabase.rpc('dimension_objetos_jugador', { p_id: elegida.id, p_objetos: objetos });
            if (r.error) throw r.error;
            const d = { ...elegida, contenido: { ...elegida.contenido, objetos } };
            setElegida(d); setOriginal(o => o && { ...o, contenido: d.contenido }); await cargar();
        } catch (e) { setError(mensajeError(e, 'No se pudo actualizar el almacén.')); } finally { setOcupado(false); }
    }

    return <main className="dim-pagina">
        <Cabecera kanji="界" migas="Tu personaje · Dimensiones" titulo="Dimensiones de bolsillo" subtitulo="Tus espacios propios. Decóralos fuera de combate si el GM te lo permite: lo que cambies se usa en el siguiente encuentro." />
        {error && <p role="alert" className="dim-alerta">{error}</p>}
        {!elegida && <div className="dim-rejilla">
            {filas.map(d => <button type="button" key={d.id} className="dim-carta" onClick={() => abrir(d)}>
                <FondoEscena mapa={d.mapa} />
                <strong>{d.nombre}</strong>
                <small>{d.permisos.mapa ? 'Puedes decorarla' : 'Solo lectura'}{d.permisos.reglas ? ' · ajustes de curación/oxígeno' : ''}</small>
                <span>{describirReglas(d.reglas)}</span>
            </button>)}
            {cargado && !filas.length && !error && <p className="dim-pista">Ninguno de tus personajes tiene una dimensión. El GM puede asignarte una.</p>}
        </div>}
        {elegida && <section className="dim-editor" aria-label={elegida.nombre}>
            <header className="dim-editor-cab"><h2>{elegida.nombre}</h2><button type="button" className="dim-boton" onClick={() => setElegida(null)}>Volver</button></header>
            {elegida.descripcion && <p>{elegida.descripcion}</p>}
            <p className="dim-pista">{describirReglas(elegida.reglas)}</p>
            <div className="dim-columnas">
                <div>
                    {elegida.permisos.reglas && <><h3>Ajustes</h3><FormReglasDimension modo="jugador" permisos={elegida.permisos} reglas={elegida.reglas} onChange={reglas => setElegida({ ...elegida, reglas })} />
                        <div className="dim-pie">{fallo ? <p className="dim-alerta">{fallo}</p> : aviso && <p className="dim-ok">{aviso}</p>}<button type="button" className="dim-boton is-principal" disabled={ocupado || !!fallo} onClick={() => void guardar(elegida)}><Save size={16} />Guardar ajustes</button></div></>}
                    <h3>Dentro</h3>
                    <fieldset className="dim-caja">
                        {elegida.contenido.prisioneros.length ? <ul className="dim-lista">{elegida.contenido.prisioneros.map(p => <li key={p.id}>{p.nombre}</li>)}</ul> : <small>Nadie atrapado.</small>}
                        {elegida.reglas.almacen && <ListaObjetos objetos={elegida.contenido.objetos} capacidad={elegida.reglas.almacen.capacidad} ocupado={ocupado} onChange={o => void guardarObjetos(o)} />}
                    </fieldset>
                </div>
                <div>
                    {elegida.permisos.mapa
                        ? <ForjaEscenarios key={elegida.id} mapa={elegida.mapa} ocupado={ocupado} conPisos={false} tamanoFijo biomas={BIOMAS_DIMENSION_V4} titulo="Decorar tu dimensión" textoAplicar="Guardar decoración"
                            onAplicar={async m => { const d = { ...elegida, mapa: { ...m, pisos: undefined } }; await guardar(d); }} />
                        : <FondoEscena mapa={elegida.mapa} grande />}
                </div>
            </div>
        </section>}
    </main>;
}
