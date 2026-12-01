'use client';
import { useState } from 'react';
import type { MapaCombate } from '../../lib/combate';
import type { ContenidoDimension, PermisosJugador, ReglasDimension } from '../../lib/dimensiones';

/** Fila de `dimensiones_bolsillo`. */
export type FilaDimension = { id: string; nombre: string; descripcion: string | null; personaje_id: number | string | null; mapa: MapaCombate; reglas: ReglasDimension; permisos: PermisosJugador; contenido: ContenidoDimension };

/** Almacén: lista de objetos guardados en la dimensión. */
export default function ListaObjetos({ objetos, capacidad, onChange, ocupado }: { objetos: ContenidoDimension['objetos']; capacidad: number; onChange: (o: ContenidoDimension['objetos']) => void; ocupado?: boolean }) {
    const [nombre, setNombre] = useState(''), [cantidad, setCantidad] = useState(1);
    return <div className="dim-almacen">
        <strong>Almacén · {objetos.length}/{capacidad}</strong>
        <ul className="dim-lista">{objetos.map(o => <li key={o.id}>{o.nombre} ×{o.cantidad}{o.nota && <small> · {o.nota}</small>}<button type="button" disabled={ocupado} onClick={() => onChange(objetos.filter(x => x.id !== o.id))}>Sacar</button></li>)}</ul>
        {objetos.length < capacidad && <div className="dim-fila"><input aria-label="Objeto" placeholder="Objeto" maxLength={120} value={nombre} onChange={e => setNombre(e.target.value)} /><input aria-label="Cantidad" type="number" min={1} max={999} value={cantidad} onChange={e => setCantidad(Math.max(1, Math.min(999, Number(e.target.value) || 1)))} />
            <button type="button" disabled={ocupado || !nombre.trim()} onClick={() => { onChange([...objetos, { id: crypto.randomUUID().slice(0, 12), nombre: nombre.trim(), cantidad }]); setNombre(''); setCantidad(1); }}>Guardar</button></div>}
    </div>;
}
