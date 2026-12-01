/**
 * Pisos del tablero: cielo, suelo, subsuelo y agua apilados casilla por casilla.
 *
 * Solo se activan en mapas con `pisos` (los genera la Forja v4); los mapas antiguos siguen con un único
 * tablero compartido. Cada piso tiene sus propias celdas tácticas:
 *  - aire: abierto; las nubes (`ciegas`) tapan la vista pero no el paso.
 *  - subsuelo: roca maciza (muro) con túneles.
 *  - agua: solo transitable bajo las casillas que son agua en el suelo.
 * Reglas entre pisos: cuerpo a cuerpo solo en el mismo piso; a distancia, también al piso contiguo
 * (aire↔suelo, suelo↔subsuelo, suelo↔agua), salvo que el objetivo esté oculto en una nube.
 * Módulo puro (el motor Edge lo incrusta).
 */
import type { MapaCombate, Terreno } from './combate';

export type CapaTablero = 'suelo' | 'aire' | 'subsuelo' | 'agua' | 'plano';
export type PisoMapa = { celdas: Record<string, Terreno>; ciegas?: Record<string, true>; escena?: unknown };
export type PisosMapa = { aire?: PisoMapa; subsuelo?: PisoMapa; agua?: PisoMapa };
export const PISOS: CapaTablero[] = ['aire', 'suelo', 'subsuelo', 'agua'];
export const NOMBRE_PISO: Record<CapaTablero, string> = { aire: 'Cielo', suelo: 'Suelo', subsuelo: 'Subsuelo', agua: 'Agua', plano: 'Otro plano' };

const CONTIGUAS: Record<string, CapaTablero[]> = { aire: ['suelo'], suelo: ['aire', 'subsuelo', 'agua'], subsuelo: ['suelo'], agua: ['suelo'] };
const vistas = new WeakMap<object, Partial<Record<CapaTablero, MapaCombate>>>();

/** ¿El mapa separa a los combatientes por pisos? */
export const tienePisos = (m?: Pick<MapaCombate, 'pisos'>) => !!m?.pisos;

/** Vista del mapa en un piso: mismas medidas, celdas tácticas de ese piso. Sin pisos devuelve el mapa tal cual. */
export function mapaDeCapa(m: MapaCombate | undefined, capa: CapaTablero | undefined): MapaCombate | undefined {
    if (!m || !m.pisos || !capa || capa === 'suelo' || capa === 'plano') return m;
    let porCapa = vistas.get(m);
    if (!porCapa) { porCapa = {}; vistas.set(m, porCapa); }
    if (porCapa[capa]) return porCapa[capa];
    const piso = m.pisos[capa];
    const vista: MapaCombate = { id: m.id, version: m.version, nombre: m.nombre, columnas: m.columnas, filas: m.filas, celdas: piso?.celdas || {}, ...(piso?.ciegas ? { ciegas: piso.ciegas } : {}) };
    porCapa[capa] = vista;
    return vista;
}

/** Motivo por el que un efecto no llega de un piso a otro (undefined si llega). */
export function bloqueoEntrePisos(desde: CapaTablero, hacia: CapaTablero, alcance: number, oculto = false): string | undefined {
    if (desde === hacia || desde === 'plano' || hacia === 'plano') return;
    if (!CONTIGUAS[desde]?.includes(hacia)) return `No alcanza: ${NOMBRE_PISO[hacia].toLowerCase()} queda demasiado lejos de tu piso.`;
    if (alcance < 2) return 'El cuerpo a cuerpo solo alcanza a quien está en tu mismo piso.';
    if (oculto) return 'Las nubes lo ocultan: no tienes línea de visión.';
}

/** ¿Está oculto entre las nubes (para quien mira desde otro piso)? */
export const ocultoEnNubes = (m: MapaCombate | undefined, capa: CapaTablero, claves: string[]) => capa === 'aire' && !!m?.pisos?.aire?.ciegas && claves.every(k => m.pisos!.aire!.ciegas![k]);

/** Validación de los pisos guardados. */
export function validarPisos(p: unknown, w: number, h: number): string | undefined {
    if (p === undefined) return;
    if (!p || typeof p !== 'object' || Array.isArray(p)) return 'Pisos inválidos.';
    for (const [capa, piso] of Object.entries(p as Record<string, PisoMapa>)) {
        if (!['aire', 'subsuelo', 'agua'].includes(capa) || !piso || typeof piso !== 'object' || !piso.celdas || typeof piso.celdas !== 'object') return 'Pisos inválidos.';
        const valida = (k: string) => { if (!/^\d+,\d+$/.test(k)) return false; const [x, y] = k.split(',').map(Number); return x < w && y < h; };
        if (Object.entries(piso.celdas).some(([k, t]) => !valida(k) || !['muro', 'dificil', 'cobertura', 'peligro'].includes(t))) return 'Terreno de piso inválido.';
        if (piso.ciegas && (typeof piso.ciegas !== 'object' || Object.entries(piso.ciegas).some(([k, v]) => !valida(k) || v !== true))) return 'Nubes inválidas.';
    }
}
