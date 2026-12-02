'use client';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Eraser, FolderOpen, Grid2X2, Layers, PaintBucket, Paintbrush, Redo2, Shield, Undo2, WandSparkles } from 'lucide-react';
import type { MapaCombate, Terreno } from '../lib/combate';
import { ARQUITECTURA_V4, esArquitecturaV4, esInteriorArquitectura } from '../lib/mapas-arquitectura';
import { validarMapa } from '../lib/mapas-topologia';
import { leerArchivoMapa } from '../lib/mapas-archivo';
import { BIOMAS_V4, NOMBRE_BIOMA, PIEZAS_LISTA, PIEZAS_V4, SUELO_INFO, SUELOS_V4, VERSION_V4, conPisosAlDia, editarV4, generarMapaV4, generarPisosV4, rellenarV4, type BiomaV4, type PincelV4, type PiezaV4, type SueloV4 } from '../lib/mapas-v4';
import { dibujarMuestraPieza, dibujarMuestraSuelo, dibujarPisoV4 } from '../lib/mapas-pintura';
import { NOMBRE_PISO, type CapaTablero } from '../lib/pisos';
import { mensajeError } from '../lib/errores';
import './taller-mapas.css';

const TACTICO: Record<Terreno | 'suelo', string> = { suelo: 'Forzar libre', muro: 'Bloquea', dificil: 'Difícil', cobertura: 'Cobertura', peligro: 'Peligro' };
const COLOR_TACTICO: Record<Terreno, string> = { muro: '#e5e7eb', dificil: '#84cc16', cobertura: '#f59e0b', peligro: '#ef4444' };
/** Piezas que tienen variantes de color o forma. */
const VARIANTES: Partial<Record<PiezaV4, number>> = {
    arbol: 3, arbusto: 3, roca: 3, flores: 3, caja: 3, puesto: 3, cristal: 3, tejado: 3, penasco: 2,
    pino_nevado: 3, palmera: 3, cactus: 3, coral: 3, noray: 2,
    torre: 3, futon: 3, cama: 3, mesa_baja: 3, mesa_larga: 3, mostrador: 3, estandarte: 3, trono: 3, estanteria: 3,
};
const CIUDADES = new Set<BiomaV4>(['ciudad', 'ciudad_nevada', 'ciudad_desertica', 'puerto', 'ciudad_subterranea', 'ciudad_infernal']);
function grupoLugar(bioma: BiomaV4) {
    if (esArquitecturaV4(bioma)) return ARQUITECTURA_V4[bioma].grupo;
    return CIUDADES.has(bioma) ? 'Ciudades' : 'Regiones';
}

const Muestra = memo(function Muestra({ etiqueta, suelo, pieza, variante, bioma }: { etiqueta: string; suelo?: SueloV4; pieza?: PiezaV4; variante?: number; bioma?: BiomaV4 }) {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const c = ref.current?.getContext('2d');
        if (!c) return;
        c.clearRect(0, 0, 48, 48);
        if (suelo) dibujarMuestraSuelo(c, suelo, 48);
        if (pieza) dibujarMuestraPieza(c, pieza, 48, variante, bioma);
    }, [suelo, pieza, variante, bioma]);
    return <canvas ref={ref} width={48} height={48} aria-hidden="true" title={etiqueta} style={{ width: 48, height: 48, borderRadius: 6, background: '#1b1f1a' }} />;
});

/** Base vacía para un mapa nuevo. */
export function mapaVacio(nombre = 'Campo de batalla', columnas = 16, filas = 12): MapaCombate { return { id: '', version: 1, nombre, columnas, filas, celdas: {} }; }

/**
 * Forja de escenarios v4: genera por bioma, decora con suelos y piezas pintadas y aplica.
 * Sirve para encuentros y para dimensiones de bolsillo (`biomas` limita la lista).
 */
export default function ForjaEscenarios({ mapa, ocupado, onAplicar, titulo = 'Forja de escenarios', textoAplicar = 'Aplicar al encuentro', biomas = BIOMAS_V4, onEditorClasico, conPisos = true, tamanoFijo = false }: {
    mapa: MapaCombate; ocupado: boolean; onAplicar: (m: MapaCombate) => Promise<void>; titulo?: string; textoAplicar?: string; biomas?: BiomaV4[]; onEditorClasico?: () => void;
    /** Ofrece generar cielo, subsuelo y agua (las dimensiones de bolsillo no los usan). */
    conPisos?: boolean;
    /** El tamaño lo decide otro (p. ej. el GM en una dimensión): no se ofrece cambiarlo. */
    tamanoFijo?: boolean;
}) {
    const inicial = useMemo(() => {
        if (mapa.procedural?.generatorVersion === VERSION_V4) return mapa;
        const m = generarMapaV4({ ...mapa, celdas: {}, procedural: undefined, pisos: undefined }, { semilla: `yugen-${String(mapa.id || 'nuevo').slice(0, 8)}`, bioma: biomas[0], densidad: .5 });
        return conPisos ? { ...m, pisos: generarPisosV4(m) } : m;
    }, [mapa, biomas, conPisos]);
    const [piso, setPiso] = useState<CapaTablero>('suelo');
    const [borrador, setBorrador] = useState(inicial);
    const [pasado, setPasado] = useState<MapaCombate[]>([]), [futuro, setFuturo] = useState<MapaCombate[]>([]);
    const [bioma, setBioma] = useState<BiomaV4>(inicial.procedural?.escena?.bioma || biomas[0]);
    const [semilla, setSemilla] = useState(inicial.procedural?.semilla || 'yugen'), [densidad, setDensidad] = useState(inicial.procedural?.densidad ?? .5);
    const [pincel, setPincel] = useState<PincelV4>({ tipo: 'suelo', suelo: 'camino' }), [relleno, setRelleno] = useState(false);
    const [tab, setTab] = useState<'suelos' | 'piezas' | 'tactico'>('piezas'), [variante, setVariante] = useState(0);
    const [zoom, setZoom] = useState(40), [techos, setTechos] = useState(() => !esInteriorArquitectura(bioma)), [rejilla, setRejilla] = useState(true), [verTactico, setVerTactico] = useState(false);
    const [error, setError] = useState(''), [aviso, setAviso] = useState(''), [cursor, setCursor] = useState({ x: 0, y: 0 });
    const canvas = useRef<HTMLCanvasElement>(null), trazo = useRef<{ antes: MapaCombate; ultimo: string } | null>(null);
    const fondo = useRef<{ canvas: HTMLCanvasElement; mapa: MapaCombate; zoom: number; piso: CapaTablero; techos: boolean } | null>(null);
    const problemas = useMemo(() => validarMapa(borrador), [borrador]);

    useEffect(() => {
        const ctx = canvas.current?.getContext('2d');
        if (!ctx) return;
        const id = requestAnimationFrame(() => {
            const anterior = fondo.current;
            if (!anterior || anterior.mapa !== borrador || anterior.zoom !== zoom || anterior.piso !== piso || anterior.techos !== techos) {
                const capa = anterior?.canvas || document.createElement('canvas');
                capa.width = borrador.columnas * zoom;
                capa.height = borrador.filas * zoom;
                const pintura = capa.getContext('2d');
                if (!pintura) return;
                dibujarPisoV4(pintura, piso === 'agua' ? conPisosAlDia(borrador) : borrador, piso, zoom, techos);
                fondo.current = { canvas: capa, mapa: borrador, zoom, piso, techos };
            }
            ctx.clearRect(0, 0, borrador.columnas * zoom, borrador.filas * zoom);
            ctx.drawImage(fondo.current!.canvas, 0, 0);
            for (let y = 0; y < borrador.filas; y++) for (let x = 0; x < borrador.columnas; x++) {
                const k = `${x},${y}`, t = borrador.celdas[k];
                if (verTactico && t) { ctx.fillStyle = COLOR_TACTICO[t] + '55'; ctx.fillRect(x * zoom, y * zoom, zoom, zoom); }
                if (rejilla) { ctx.strokeStyle = '#ffffff1f'; ctx.lineWidth = 1; ctx.strokeRect(x * zoom + .5, y * zoom + .5, zoom, zoom); }
                if (borrador.procedural?.protegidas.includes(k)) { ctx.strokeStyle = '#f3ca70'; ctx.lineWidth = 2; ctx.strokeRect(x * zoom + 2, y * zoom + 2, zoom - 4, zoom - 4); }
            }
            ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2; ctx.strokeRect(cursor.x * zoom + 1, cursor.y * zoom + 1, zoom - 2, zoom - 2);
        });
        return () => cancelAnimationFrame(id);
    }, [borrador, zoom, techos, rejilla, verTactico, cursor, piso]);

    function cambiar(m: MapaCombate) { setPasado(p => [...p.slice(-29), borrador]); setFuturo([]); setBorrador(m); setAviso(''); }
    function generar(nueva = false, cambios: { columnas?: number; filas?: number } = {}) {
        setError('');
        try {
            const s = nueva ? crypto.randomUUID().slice(0, 10) : semilla, base = { ...borrador, ...cambios };
            const protegidas = cambios.columnas || cambios.filas ? [] : borrador.procedural?.protegidas || [];
            if (!protegidas.length) delete base.procedural;
            const nuevo = generarMapaV4(base, { semilla: s, bioma, densidad, protegidas });
            cambiar(borrador.pisos ? { ...nuevo, pisos: generarPisosV4(nuevo, densidad) } : { ...nuevo, pisos: undefined });
            if (bioma !== borrador.procedural?.escena?.bioma) setTechos(!esInteriorArquitectura(bioma));
            setSemilla(s);
        } catch (e) { setError(mensajeError(e)); }
    }
    function aplicarEn(m: MapaCombate, x: number, y: number) { return relleno && pincel.tipo === 'suelo' ? rellenarV4(m, x, y, pincel.suelo) : editarV4(m, x, y, pincel); }
    function casilla(e: React.PointerEvent<HTMLCanvasElement>) { const r = e.currentTarget.getBoundingClientRect(); return { x: Math.floor((e.clientX - r.left) * borrador.columnas / r.width), y: Math.floor((e.clientY - r.top) * borrador.filas / r.height) }; }
    function pintar(e: React.PointerEvent<HTMLCanvasElement>) {
        const { x, y } = casilla(e), k = `${x},${y}`;
        setCursor({ x, y });
        if (!trazo.current || trazo.current.ultimo === k) return;
        trazo.current.ultimo = k;
        setBorrador(m => aplicarEn(m, x, y));
    }
    function finTrazo() { const t = trazo.current; if (t && t.antes !== borrador) { setPasado(p => [...p.slice(-29), t.antes]); setFuturo([]); } trazo.current = null; }
    function descargar() { const url = URL.createObjectURL(new Blob([JSON.stringify(conPisosAlDia(borrador))], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = `${borrador.nombre.replace(/[^a-z0-9áéíóúñ_-]/gi, '-') || 'mapa'}.yugen.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    async function abrir(file?: File) {
        if (!file) return;
        try {
            const m = leerArchivoMapa(await file.text());
            if (m.procedural?.generatorVersion !== VERSION_V4) throw Error('Este mapa es del editor clásico. Ábrelo desde «Editor clásico».');
            const lugar = m.procedural.escena?.bioma || 'pradera';
            cambiar(m); setBioma(lugar); setSemilla(m.procedural.semilla); setDensidad(m.procedural.densidad);
            setTechos(!esInteriorArquitectura(lugar)); setPiso('suelo'); setError('');
        }
        catch (e) { setError(mensajeError(e)); }
    }
    const elegirPieza = (p: PiezaV4) => { setPincel({ tipo: 'pieza', pieza: p, variante: Math.min(variante, (VARIANTES[p] || 1) - 1) }); };
    const nombrePincel = pincel.tipo === 'suelo' ? SUELO_INFO[pincel.suelo].nombre + (relleno ? ' · relleno' : '') : pincel.tipo === 'pieza' ? PIEZAS_V4[pincel.pieza].nombre : pincel.tipo === 'tactico' ? TACTICO[pincel.terreno] : pincel.tipo === 'borrar' ? 'Borrar pieza' : 'Proteger / liberar';
    const conteo = borrador.procedural?.escena?.piezas.length || 0;
    const biomaEnMapa = borrador.procedural?.escena?.bioma || bioma;
    const lugares = biomas.includes(bioma) ? biomas : [...biomas, bioma];
    const grupos = (['Regiones', 'Ciudades', 'Castillos', 'Interiores'] as const).map(nombre => ({
        nombre,
        opciones: lugares.filter(b => grupoLugar(b) === nombre),
    }));

    return <section className="map-workshop" aria-label={titulo}>
        <header className="map-title"><div><small>EL ATLAS DE YUGEN</small><h3>{titulo}</h3><p>Elige un lugar, genera el plano y decóralo.</p></div><span className="map-pack-badge">{NOMBRE_BIOMA[biomaEnMapa]} · {borrador.columnas}×{borrador.filas}</span></header>
        <fieldset disabled={ocupado} className="map-fieldset">
            <div className="map-generator">
                <label>Nombre<input maxLength={120} value={borrador.nombre} onChange={e => setBorrador({ ...borrador, nombre: e.target.value })} /></label>
                <label>Lugar<select value={bioma} onChange={e => setBioma(e.target.value as BiomaV4)}>
                    {grupos.filter(g => g.opciones.length).map(g => <optgroup key={g.nombre} label={g.nombre}>
                        {g.opciones.map(b => <option key={b} value={b}>{NOMBRE_BIOMA[b]}</option>)}
                    </optgroup>)}
                </select></label>
                <label>Semilla<input maxLength={120} value={semilla} onChange={e => setSemilla(e.target.value)} /></label>
                {!tamanoFijo && (['columnas', 'filas'] as const).map(k => <label key={k}>{k === 'columnas' ? 'Ancho' : 'Alto'}<select value={borrador[k]} onChange={e => generar(false, { [k]: Number(e.target.value) })}>{[8, 10, 12, 14, 16, 18, 20, 22, 24].map(n => <option key={n} value={n}>{n}</option>)}</select></label>)}
                <label>Densidad · {Math.round(densidad * 100)}%<input type="range" min="0" max="1" step=".05" value={densidad} onChange={e => setDensidad(Number(e.target.value))} /></label>
                <div className="map-generate-actions"><button type="button" className="map-primary" onClick={() => generar()}><WandSparkles size={17} />Generar</button><button type="button" onClick={() => generar(true)}>Otra variante</button>{onEditorClasico && <button type="button" onClick={onEditorClasico}>Editor clásico</button>}</div>
            </div>
            <div className="map-studio">
                <aside className="map-sidebar">
                    <div className="map-tabs">{(['piezas', 'suelos', 'tactico'] as const).map(t => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t === 'piezas' ? 'Piezas' : t === 'suelos' ? 'Suelos' : 'Táctico'}</button>)}</div>
                    {tab === 'piezas' && <>
                        <label>Variante<select value={variante} onChange={e => { const v = Number(e.target.value); setVariante(v); if (pincel.tipo === 'pieza') setPincel({ ...pincel, variante: Math.min(v, (VARIANTES[pincel.pieza] || 1) - 1) }); }}>{[0, 1, 2].map(v => <option key={v} value={v}>Variante {v + 1}</option>)}</select></label>
                        <div className="map-palette" role="group" aria-label="Piezas">{PIEZAS_LISTA.map(p => <button type="button" key={p} aria-pressed={pincel.tipo === 'pieza' && pincel.pieza === p} onClick={() => elegirPieza(p)} title={`${PIEZAS_V4[p].nombre}${PIEZAS_V4[p].rol ? ' · ' + TACTICO[PIEZAS_V4[p].rol!] : ' · decoración'}`}><Muestra etiqueta={PIEZAS_V4[p].nombre} pieza={p} variante={Math.min(variante, (VARIANTES[p] || 1) - 1)} bioma={biomaEnMapa} /><small>{PIEZAS_V4[p].nombre}</small></button>)}</div>
                    </>}
                    {tab === 'suelos' && <>
                        <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={relleno} onChange={e => setRelleno(e.target.checked)} />Relleno conectado</label>
                        <div className="map-palette" role="group" aria-label="Suelos">{SUELOS_V4.map(s => <button type="button" key={s} aria-pressed={pincel.tipo === 'suelo' && pincel.suelo === s} onClick={() => setPincel({ tipo: 'suelo', suelo: s })} title={SUELO_INFO[s].nombre + (SUELO_INFO[s].rol ? ' · ' + TACTICO[SUELO_INFO[s].rol!] : '')}><Muestra etiqueta={SUELO_INFO[s].nombre} suelo={s} /><small>{SUELO_INFO[s].nombre}</small></button>)}</div>
                    </>}
                    {tab === 'tactico' && <><p style={{ fontSize: 13, color: '#a3a3a3' }}>Cambia solo el efecto en combate de una casilla, sin tocar el dibujo.</p>
                        <div className="map-brushes" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{(Object.keys(TACTICO) as (Terreno | 'suelo')[]).map(t => <button type="button" key={t} aria-pressed={pincel.tipo === 'tactico' && pincel.terreno === t} onClick={() => { setPincel({ tipo: 'tactico', terreno: t }); setVerTactico(true); }}>{TACTICO[t]}</button>)}</div></>}
                </aside>
                <div className="map-stage">
                    <div className="map-toolbar">
                        <button type="button" title="Deshacer" aria-label="Deshacer" disabled={!pasado.length} onClick={() => { setFuturo(f => [borrador, ...f]); setBorrador(pasado[pasado.length - 1]); setPasado(p => p.slice(0, -1)); }}><Undo2 size={17} /></button>
                        <button type="button" title="Rehacer" aria-label="Rehacer" disabled={!futuro.length} onClick={() => { setPasado(p => [...p, borrador]); setBorrador(futuro[0]); setFuturo(f => f.slice(1)); }}><Redo2 size={17} /></button>
                        <button type="button" aria-pressed={pincel.tipo === 'borrar'} onClick={() => setPincel({ tipo: 'borrar' })}><Eraser size={16} />Borrar pieza</button>
                        <button type="button" aria-pressed={pincel.tipo === 'proteger'} onClick={() => setPincel({ tipo: 'proteger' })}><Shield size={16} />Proteger</button>
                        <button type="button" aria-pressed={!techos} onClick={() => setTechos(v => !v)}><Layers size={16} />{techos ? 'Ver interior' : 'Ver tejados'}</button>
                        <button type="button" aria-pressed={verTactico} onClick={() => setVerTactico(v => !v)}><PaintBucket size={16} />Efectos</button>
                        <button type="button" aria-pressed={rejilla} aria-label="Mostrar cuadrícula" onClick={() => setRejilla(v => !v)}><Grid2X2 size={16} /></button>
                        {borrador.pisos && <select aria-label="Piso que ves" value={piso} onChange={e => setPiso(e.target.value as CapaTablero)}>{(['suelo', 'aire', 'subsuelo', 'agua'] as CapaTablero[]).map(p => <option key={p} value={p}>Ver {NOMBRE_PISO[p].toLowerCase()}</option>)}</select>}
                        {conPisos && <button type="button" aria-pressed={!!borrador.pisos} title="Cielo con nubes, subsuelo con túneles y agua bajo las casillas de agua" onClick={() => { cambiar(borrador.pisos ? { ...borrador, pisos: undefined } : { ...borrador, pisos: generarPisosV4(borrador, densidad) }); setPiso('suelo'); }}>{borrador.pisos ? 'Pisos: sí' : 'Pisos: no'}</button>}
                        <label>Zoom<input type="range" min="24" max="72" value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
                    </div>
                    <div className="map-canvas-scroll"><canvas ref={canvas} width={borrador.columnas * zoom} height={borrador.filas * zoom} tabIndex={0} style={{ touchAction: 'none' }}
                        aria-label={`Mapa editable. ${nombrePincel}. Flechas para mover el cursor; espacio para pintar.`}
                        onKeyDown={e => {
                            if (ocupado) return;
                            const pasos: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
                            if (pasos[e.key]) { e.preventDefault(); const [dx, dy] = pasos[e.key]; setCursor(p => ({ x: Math.max(0, Math.min(borrador.columnas - 1, p.x + dx)), y: Math.max(0, Math.min(borrador.filas - 1, p.y + dy)) })); }
                            else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); cambiar(aplicarEn(borrador, cursor.x, cursor.y)); }
                        }}
                        onPointerDown={e => { if (ocupado) return; if (piso !== 'suelo') setPiso('suelo'); e.currentTarget.setPointerCapture(e.pointerId); trazo.current = { antes: borrador, ultimo: '' }; pintar(e); }}
                        onPointerMove={e => { if (!ocupado) pintar(e); }} onPointerUp={finTrazo} onPointerCancel={finTrazo} /></div>
                    <div className="map-canvas-caption"><span><Paintbrush size={14} /> {nombrePincel} · casilla {cursor.x + 1}, {cursor.y + 1}{borrador.celdas[`${cursor.x},${cursor.y}`] ? ` · ${TACTICO[borrador.celdas[`${cursor.x},${cursor.y}`]]}` : ''}</span><span>{conteo} piezas</span></div>
                </div>
            </div>
            <footer className="map-footer">
                <div role="status">{problemas.length ? problemas.map(p => <p className="map-warning" key={p}>{p}</p>) : <p className="map-success">✓ Todas las zonas transitables están conectadas.</p>}<small>Las casillas doradas conservan su contenido al regenerar.</small>{aviso && <p className="map-success">{aviso}</p>}</div>
                <div className="map-file-actions">
                    <button type="button" onClick={descargar}><Download size={16} />Descargar</button>
                    <label className="map-file-button"><FolderOpen size={16} />Abrir<input aria-label="Abrir mapa YUGEN" type="file" accept=".json,application/json" onChange={e => void abrir(e.target.files?.[0])} /></label>
                    <button type="button" onClick={() => cambiar(inicial)}>Recuperar guardado</button>
                    <button type="button" className="map-primary" disabled={!!problemas.length || ocupado} onClick={async () => {
                        try { setError(''); if (!borrador.nombre.trim()) throw Error('Ponle un nombre al mapa.'); const m = conPisosAlDia({ ...borrador, id: borrador.id || crypto.randomUUID() }); leerArchivoMapa(JSON.stringify(m)); await onAplicar(m); setAviso('Mapa aplicado y guardado.'); }
                        catch (e) { setError(mensajeError(e)); }
                    }}>{textoAplicar}</button>
                </div>
            </footer>
            {error && <p role="alert" className="map-error">{error}</p>}
        </fieldset>
    </section>;
}
