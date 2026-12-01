/**
 * Motor de dimensiones de bolsillo (p. ej. un Kamui): definición configurable por el GM y, si la deja
 * editable, decorable por el jugador dueño fuera de combate.
 *
 * Una dimensión es un tablero aparte con su propio mapa (Forja v4). En combate se abre como
 * `DimensionActiva`: quien entra pasa a ese tablero y sigue en el mismo orden de turnos.
 * Módulo puro (el motor Edge lo incrusta): tipos, valores por defecto y validaciones.
 */
import type { MapaCombate } from './combate';

export type SalidaDimension = 'sin_rastro' | 'tiempo' | 'esfera';
export type QuienEntra = 'solo_dueno' | 'dueno_y_aliados' | 'cualquiera';
/** Participante guardado tal como lo recibe `agregar` (para monstruos generados o prisioneros). */
export type FichaParticipante = { bando?: 'jugador' | 'enemigo'; id: string; forja_id: string | null; nombre: string; nivel?: number; vida_actual?: number; ph_actual?: number; fatiga_actual?: number; stats: Record<string, number>; configuracion: Record<string, unknown> & { tipo_creacion: string }; personaje_id?: string };
export type ReglasDimension = {
    salida: { tipo: SalidaDimension; turnos?: number; vida_esfera?: number; armadura_esfera?: number };
    entrada: {
        quien: QuienEntra;
        /** Puede meter a otros (absorber) además de entrar él mismo. */
        arrastrar: boolean;
        /** Salvación para resistirse a ser absorbido. */
        salvacion?: { cd: number; atributo: string };
        /** Máximo de criaturas dentro a la vez (sin contar al dueño). */
        capacidad: number;
    };
    /** Curación al final del turno de quien está dentro. */
    curacion?: { cantidad: number; a: 'dueno' | 'aliados' | 'todos' };
    /** Oxígeno: turnos de aire; al agotarse, daño cada turno hasta salir. */
    oxigeno?: { turnos: number; dano: number; afecta: 'todos' | 'no_dueno' };
    /** Monstruos que aparecen dentro cada N rondas. */
    monstruos?: { fichas: FichaParticipante[]; cada_rondas: number; maximo: number; desaparecen: boolean; /** Del lado del dueño o contra él (por defecto). */ bando?: 'dueno' | 'contrario' };
    /** Almacén de objetos (lista narrativa que se conserva). */
    almacen?: { capacidad: number };
};
export type ObjetoAlmacen = { id: string; nombre: string; cantidad: number; nota?: string };
/** Lo que queda dentro entre combates. */
export type ContenidoDimension = { prisioneros: FichaParticipante[]; objetos: ObjetoAlmacen[] };
/** Qué puede tocar el jugador dueño fuera de combate y hasta dónde. */
export type PermisosJugador = { mapa: boolean; reglas: boolean; limites?: { curacion_max?: number; oxigeno_min?: number } };
export type DefinicionDimension = { id: string; nombre: string; descripcion?: string; mapa: MapaCombate; reglas: ReglasDimension };

export const REGLAS_BASE: ReglasDimension = { salida: { tipo: 'sin_rastro' }, entrada: { quien: 'dueno_y_aliados', arrastrar: true, capacidad: 6 } };
export const NOMBRE_SALIDA: Record<SalidaDimension, string> = { sin_rastro: 'Sin rastro (como el Kamui): sale cuando el dueño decide o cae', tiempo: 'Por tiempo: expulsa a todos al acabar', esfera: 'Con esfera: deja fuera una esfera que puede destruirse' };
export const NOMBRE_QUIEN: Record<QuienEntra, string> = { solo_dueno: 'Solo el dueño', dueno_y_aliados: 'El dueño y sus aliados', cualquiera: 'Cualquiera (también enemigos)' };

/** Conserva a quien quede dentro al acabar el combate: ni tiempo ni oxígeno. */
export const esPersistente = (r: ReglasDimension) => r.salida.tipo !== 'tiempo' && !r.oxigeno;

const entero = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
export function validarReglasDimension(r: unknown): string | undefined {
    const x = r as ReglasDimension;
    if (!x || typeof x !== 'object' || !x.salida || !x.entrada) return 'Reglas de dimensión inválidas.';
    if (!['sin_rastro', 'tiempo', 'esfera'].includes(x.salida.tipo)) return 'Tipo de salida inválido.';
    if (x.salida.tipo === 'tiempo' && !entero(x.salida.turnos, 1, 30)) return 'La duración debe ser de 1 a 30 turnos del dueño.';
    if (x.salida.tipo === 'esfera' && (!entero(x.salida.vida_esfera, 1, 1000) || (x.salida.armadura_esfera !== undefined && !entero(x.salida.armadura_esfera, 0, 100)))) return 'Configura la vida (1–1000) y armadura (0–100) dla esfera.';
    if (!['solo_dueno', 'dueno_y_aliados', 'cualquiera'].includes(x.entrada.quien) || typeof x.entrada.arrastrar !== 'boolean' || !entero(x.entrada.capacidad, 1, 40)) return 'Configura quién entra y la capacidad (1–40).';
    if (x.entrada.salvacion && (!entero(x.entrada.salvacion.cd, 1, 40) || typeof x.entrada.salvacion.atributo !== 'string' || x.entrada.salvacion.atributo.length > 40)) return 'Salvación de entrada inválida.';
    if (x.curacion && (!entero(x.curacion.cantidad, 1, 200) || !['dueno', 'aliados', 'todos'].includes(x.curacion.a))) return 'Curación inválida (1–200).';
    if (x.oxigeno && (!entero(x.oxigeno.turnos, 1, 30) || !entero(x.oxigeno.dano, 1, 200) || !['todos', 'no_dueno'].includes(x.oxigeno.afecta))) return 'Oxígeno inválido.';
    if (x.monstruos && (!Array.isArray(x.monstruos.fichas) || x.monstruos.fichas.length < 1 || x.monstruos.fichas.length > 10 || !entero(x.monstruos.cada_rondas, 1, 20) || !entero(x.monstruos.maximo, 1, 20) || typeof x.monstruos.desaparecen !== 'boolean' || (x.monstruos.bando !== undefined && !['dueno', 'contrario'].includes(x.monstruos.bando)) || x.monstruos.fichas.some(f => !f || typeof f.nombre !== 'string' || !f.configuracion || f.configuracion.tipo_creacion !== 'personaje'))) return 'Monstruos inválidos: de 1 a 10 fichas de personaje, cada 1–20 rondas, máximo 1–20.';
    if (x.almacen && !entero(x.almacen.capacidad, 1, 200)) return 'Capacidad del almacén inválida (1–200).';
}
export function validarDimension(d: unknown): string | undefined {
    const x = d as DefinicionDimension;
    if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id || typeof x.nombre !== 'string' || !x.nombre.trim() || x.nombre.length > 120) return 'Ponle nombre a la dimensión.';
    const m = x.mapa;
    if (!m || !Number.isInteger(m.columnas) || !Number.isInteger(m.filas) || m.columnas < 8 || m.filas < 8 || m.columnas > 24 || m.filas > 24 || !m.celdas) return 'La dimensión necesita un mapa de 8 a 24 casillas.';
    if (m.pisos) return 'Las dimensiones no usan pisos de cielo o subsuelo.';
    return validarReglasDimension(x.reglas);
}

/** ¿Respeta el cambio del jugador los permisos y límites que fijó el GM? */
export function validarCambioJugador(antes: { mapa: MapaCombate; reglas: ReglasDimension }, despues: { mapa: MapaCombate; reglas: ReglasDimension }, p: PermisosJugador): string | undefined {
    const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    if (!p.mapa && !igual(antes.mapa, despues.mapa)) return 'El GM no te deja cambiar el mapa de esta dimensión.';
    if (p.mapa && (antes.mapa.columnas !== despues.mapa.columnas || antes.mapa.filas !== despues.mapa.filas)) return 'El tamaño de la dimensión lo decide el GM.';
    if (!p.reglas) { if (!igual(antes.reglas, despues.reglas)) return 'El GM no te deja cambiar las reglas de esta dimensión.'; return; }
    // Con reglas editables, el jugador solo ajusta curación y oxígeno dentro de los límites; el resto es del GM.
    const fijo = (r: ReglasDimension) => ({ ...r, curacion: undefined, oxigeno: undefined });
    if (!igual(fijo(antes.reglas), fijo(despues.reglas))) return 'Solo puedes ajustar la curación y el oxígeno; el resto lo decide el GM.';
    const lim = p.limites || {};
    if (despues.reglas.curacion && despues.reglas.curacion.cantidad > (lim.curacion_max ?? antes.reglas.curacion?.cantidad ?? 0)) return `La curación no puede superar ${lim.curacion_max ?? antes.reglas.curacion?.cantidad ?? 0}.`;
    if (antes.reglas.oxigeno && !despues.reglas.oxigeno) return 'No puedes quitar el límite de oxígeno.';
    if (despues.reglas.oxigeno && despues.reglas.oxigeno.turnos < (lim.oxigeno_min ?? 1)) return `El oxígeno no puede bajar de ${lim.oxigeno_min ?? 1} turnos.`;
    if (antes.reglas.oxigeno && despues.reglas.oxigeno && despues.reglas.oxigeno.turnos > antes.reglas.oxigeno.turnos && lim.oxigeno_min === undefined) return 'No puedes alargar el oxígeno.';
}

/** Describe las reglas en una frase para la ficha y el tablero. */
export function describirReglas(r: ReglasDimension): string {
    const partes = [
        r.salida.tipo === 'tiempo' ? `dura ${r.salida.turnos} turnos del dueño` : r.salida.tipo === 'esfera' ? `deja una esfera de ${r.salida.vida_esfera} de vida` : 'no deja rastro',
        NOMBRE_QUIEN[r.entrada.quien].toLowerCase() + (r.entrada.arrastrar ? ', puede absorber a otros' : ''),
        r.curacion ? `cura ${r.curacion.cantidad} por turno (${r.curacion.a === 'dueno' ? 'al dueño' : r.curacion.a === 'aliados' ? 'a los aliados' : 'a todos'})` : '',
        r.oxigeno ? `${r.oxigeno.turnos} turnos de oxígeno, luego ${r.oxigeno.dano} de daño` : '',
        r.monstruos ? `aparecen monstruos cada ${r.monstruos.cada_rondas} rondas (máx. ${r.monstruos.maximo})` : '',
        r.almacen ? `guarda hasta ${r.almacen.capacidad} objetos` : '',
    ].filter(Boolean);
    return partes.join(' · ');
}
