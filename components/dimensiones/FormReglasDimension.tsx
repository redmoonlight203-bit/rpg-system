'use client';
import { NOMBRE_QUIEN, NOMBRE_SALIDA, type PermisosJugador, type QuienEntra, type ReglasDimension, type SalidaDimension } from '../../lib/dimensiones';

const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(v) || min)));
const fila: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'end' };
const caja: React.CSSProperties = { border: '1px solid #3f3f46', borderRadius: 10, padding: 12, display: 'grid', gap: 10 };

/**
 * Reglas de una dimensión. `modo="gm"` lo edita todo; `modo="jugador"` solo curación y oxígeno,
 * dentro de los límites que fijó el GM (el servidor vuelve a comprobarlos).
 */
export default function FormReglasDimension({ reglas, onChange, modo = 'gm', permisos, monstruos }: {
    reglas: ReglasDimension; onChange: (r: ReglasDimension) => void; modo?: 'gm' | 'jugador'; permisos?: PermisosJugador;
    /** Selector de monstruos (solo GM): lo pone la página porque necesita la Forja. */
    monstruos?: React.ReactNode;
}) {
    const gm = modo === 'gm', lim = permisos?.limites || {};
    const set = (p: Partial<ReglasDimension>) => { const r = { ...reglas, ...p }; for (const k of Object.keys(p) as (keyof ReglasDimension)[]) if (p[k] === undefined) delete r[k]; onChange(r); };
    const curaMax = gm ? 200 : lim.curacion_max ?? reglas.curacion?.cantidad ?? 0;
    return <div style={{ display: 'grid', gap: 12 }}>
        {gm && <fieldset style={caja}><legend>Cómo se sale</legend>
            <select aria-label="Tipo de salida" value={reglas.salida.tipo} onChange={e => { const tipo = e.target.value as SalidaDimension; set({ salida: tipo === 'tiempo' ? { tipo, turnos: reglas.salida.turnos || 3 } : tipo === 'esfera' ? { tipo, vida_esfera: reglas.salida.vida_esfera || 20, armadura_esfera: reglas.salida.armadura_esfera || 0 } : { tipo } }); }}>
                {(Object.keys(NOMBRE_SALIDA) as SalidaDimension[]).map(t => <option key={t} value={t}>{NOMBRE_SALIDA[t]}</option>)}
            </select>
            {reglas.salida.tipo === 'tiempo' && <label>Turnos del dueño que dura<input type="number" min={1} max={30} value={reglas.salida.turnos || 3} onChange={e => set({ salida: { ...reglas.salida, turnos: num(e.target.value, 1, 30) } })} /></label>}
            {reglas.salida.tipo === 'esfera' && <div style={fila}>
                <label>Vida de la esfera<input type="number" min={1} max={1000} value={reglas.salida.vida_esfera || 20} onChange={e => set({ salida: { ...reglas.salida, vida_esfera: num(e.target.value, 1, 1000) } })} /></label>
                <label>Armadura<input type="number" min={0} max={100} value={reglas.salida.armadura_esfera || 0} onChange={e => set({ salida: { ...reglas.salida, armadura_esfera: num(e.target.value, 0, 100) } })} /></label>
            </div>}
            <small>Sin tiempo ni oxígeno, quien quede dentro al acabar el combate sigue ahí en el siguiente. Si el dueño cae, todos vuelven.</small>
        </fieldset>}
        {gm && <fieldset style={caja}><legend>Quién entra</legend>
            <div style={fila}>
                <label>Puede entrar<select value={reglas.entrada.quien} onChange={e => set({ entrada: { ...reglas.entrada, quien: e.target.value as QuienEntra } })}>{(Object.keys(NOMBRE_QUIEN) as QuienEntra[]).map(q => <option key={q} value={q}>{NOMBRE_QUIEN[q]}</option>)}</select></label>
                <label>Capacidad<input type="number" min={1} max={40} value={reglas.entrada.capacidad} onChange={e => set({ entrada: { ...reglas.entrada, capacidad: num(e.target.value, 1, 40) } })} /></label>
                <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={reglas.entrada.arrastrar} onChange={e => set({ entrada: { ...reglas.entrada, arrastrar: e.target.checked } })} />Puede absorber a otros</label>
            </div>
            <div style={fila}>
                <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={!!reglas.entrada.salvacion} onChange={e => set({ entrada: { ...reglas.entrada, salvacion: e.target.checked ? { cd: 13, atributo: 'salvacion' } : undefined } })} />Los enemigos pueden resistirse</label>
                {reglas.entrada.salvacion && <><label>CD<input type="number" min={1} max={40} value={reglas.entrada.salvacion.cd} onChange={e => set({ entrada: { ...reglas.entrada, salvacion: { ...reglas.entrada.salvacion!, cd: num(e.target.value, 1, 40) } } })} /></label>
                    <label>Atributo<input maxLength={40} value={reglas.entrada.salvacion.atributo} onChange={e => set({ entrada: { ...reglas.entrada, salvacion: { ...reglas.entrada.salvacion!, atributo: e.target.value } } })} /></label></>}
            </div>
        </fieldset>}
        <fieldset style={caja}><legend>Curación</legend>
            {(gm || reglas.curacion) && <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" disabled={!gm && !reglas.curacion} checked={!!reglas.curacion} onChange={e => set({ curacion: e.target.checked ? { cantidad: Math.min(5, curaMax) || 1, a: reglas.curacion?.a || 'aliados' } : undefined })} />Cura al final del turno de quien está dentro</label>}
            {!gm && !reglas.curacion && <small>Esta dimensión no cura.</small>}
            {reglas.curacion && <div style={fila}>
                <label>Cantidad{!gm && ` (máx. ${curaMax})`}<input type="number" min={1} max={curaMax} value={reglas.curacion.cantidad} onChange={e => set({ curacion: { ...reglas.curacion!, cantidad: num(e.target.value, 1, curaMax) } })} /></label>
                <label>A quién<select disabled={!gm} value={reglas.curacion.a} onChange={e => set({ curacion: { ...reglas.curacion!, a: e.target.value as 'dueno' } })}><option value="dueno">Solo al dueño</option><option value="aliados">A los aliados del dueño</option><option value="todos">A todos</option></select></label>
            </div>}
        </fieldset>
        <fieldset style={caja}><legend>Oxígeno</legend>
            {gm && <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={!!reglas.oxigeno} onChange={e => set({ oxigeno: e.target.checked ? { turnos: 3, dano: 5, afecta: 'no_dueno' } : undefined })} />Hay un límite de oxígeno</label>}
            {!gm && !reglas.oxigeno && <small>Se respira con normalidad.</small>}
            {reglas.oxigeno && <div style={fila}>
                <label>Turnos de aire{!gm && lim.oxigeno_min !== undefined && ` (mín. ${lim.oxigeno_min})`}<input type="number" min={gm ? 1 : lim.oxigeno_min ?? 1} max={30} value={reglas.oxigeno.turnos} onChange={e => set({ oxigeno: { ...reglas.oxigeno!, turnos: num(e.target.value, gm ? 1 : lim.oxigeno_min ?? 1, 30) } })} /></label>
                <label>Daño al agotarse<input type="number" disabled={!gm} min={1} max={200} value={reglas.oxigeno.dano} onChange={e => set({ oxigeno: { ...reglas.oxigeno!, dano: num(e.target.value, 1, 200) } })} /></label>
                <label>Afecta a<select disabled={!gm} value={reglas.oxigeno.afecta} onChange={e => set({ oxigeno: { ...reglas.oxigeno!, afecta: e.target.value as 'todos' } })}><option value="no_dueno">Todos menos el dueño</option><option value="todos">Todos</option></select></label>
            </div>}
            {reglas.oxigeno && <small>Con oxígeno, nadie se queda dentro al acabar el combate.</small>}
        </fieldset>
        {gm && <fieldset style={caja}><legend>Monstruos</legend>
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={!!reglas.monstruos} onChange={e => set({ monstruos: e.target.checked ? { fichas: reglas.monstruos?.fichas || [], cada_rondas: 2, maximo: 3, desaparecen: true, bando: 'contrario' } : undefined })} />Aparecen monstruos dentro mientras haya alguien</label>
            {reglas.monstruos && <><div style={fila}>
                <label>Cada (rondas)<input type="number" min={1} max={20} value={reglas.monstruos.cada_rondas} onChange={e => set({ monstruos: { ...reglas.monstruos!, cada_rondas: num(e.target.value, 1, 20) } })} /></label>
                <label>Máximo a la vez<input type="number" min={1} max={20} value={reglas.monstruos.maximo} onChange={e => set({ monstruos: { ...reglas.monstruos!, maximo: num(e.target.value, 1, 20) } })} /></label>
                <label>Luchan<select value={reglas.monstruos.bando || 'contrario'} onChange={e => set({ monstruos: { ...reglas.monstruos!, bando: e.target.value as 'dueno' } })}><option value="contrario">Contra el dueño</option><option value="dueno">Del lado del dueño</option></select></label>
                <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={reglas.monstruos.desaparecen} onChange={e => set({ monstruos: { ...reglas.monstruos!, desaparecen: e.target.checked } })} />Desaparecen al vaciarse</label>
            </div>{monstruos}</>}
        </fieldset>}
        {gm && <fieldset style={caja}><legend>Almacén</legend>
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={!!reglas.almacen} onChange={e => set({ almacen: e.target.checked ? { capacidad: 20 } : undefined })} />Guarda objetos</label>
            {reglas.almacen && <label>Capacidad<input type="number" min={1} max={200} value={reglas.almacen.capacidad} onChange={e => set({ almacen: { capacidad: num(e.target.value, 1, 200) } })} /></label>}
        </fieldset>}
    </div>;
}
