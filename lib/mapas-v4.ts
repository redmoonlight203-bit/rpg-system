/**
 * Generador de escenarios v4 («pintado»).
 *
 * No depende de ningún tileset: el mapa guarda solo QUÉ hay en cada casilla (suelo + piezas) y el
 * renderizador (`mapas-pintura.ts`) lo dibuja con una paleta común por bioma, fundiendo los bordes
 * entre suelos. Así todo combina y se pueden crear biomas sin arte previo (cielo, cuevas, vacío…).
 *
 * Módulo puro: sin DOM. Las celdas tácticas (`celdas`) se derivan siempre de suelos + piezas
 * + ajustes manuales, para que el servidor y el motor sigan validando solo `celdas`.
 */
import type { MapaCombate, Terreno } from './combate';
import { azarEstable, validarMapa } from './mapas-topologia';

export const VERSION_V4 = '4.0.0' as const;
export type BiomaV4 = 'pradera' | 'mazmorra' | 'ciudad' | 'vacio' | 'cielo' | 'caverna';
export const BIOMAS_V4: BiomaV4[] = ['pradera', 'mazmorra', 'ciudad', 'vacio'];
export const NOMBRE_BIOMA: Record<BiomaV4, string> = { pradera: 'Pradera', mazmorra: 'Mazmorra', ciudad: 'Ciudad', vacio: 'Vacío dimensional', cielo: 'Cielo', caverna: 'Caverna' };

export type SueloV4 = 'hierba' | 'hierba_alta' | 'tierra' | 'camino' | 'arena' | 'agua' | 'agua_profunda' | 'adoquin' | 'losa' | 'madera' | 'roca' | 'bloque' | 'abismo' | 'nube' | 'cielo';
export const SUELOS_V4: SueloV4[] = ['hierba', 'hierba_alta', 'tierra', 'camino', 'arena', 'agua', 'agua_profunda', 'adoquin', 'losa', 'madera', 'roca', 'bloque', 'abismo', 'nube', 'cielo'];
/** Comportamiento táctico propio del suelo (sin piezas encima). */
export const SUELO_INFO: Record<SueloV4, { nombre: string; rol?: Terreno }> = {
    hierba: { nombre: 'Hierba' }, hierba_alta: { nombre: 'Hierba alta' }, tierra: { nombre: 'Tierra' }, camino: { nombre: 'Camino' },
    arena: { nombre: 'Arena' }, agua: { nombre: 'Agua poco profunda', rol: 'dificil' }, agua_profunda: { nombre: 'Agua profunda', rol: 'dificil' },
    adoquin: { nombre: 'Adoquines' }, losa: { nombre: 'Losas' }, madera: { nombre: 'Tarima' }, roca: { nombre: 'Roca maciza', rol: 'muro' },
    bloque: { nombre: 'Bloque flotante' }, abismo: { nombre: 'Abismo', rol: 'muro' }, nube: { nombre: 'Nube densa' }, cielo: { nombre: 'Cielo abierto' },
};

export type PiezaV4 = 'arbol' | 'pino' | 'arbusto' | 'roca' | 'penasco' | 'flores' | 'muro' | 'columna' | 'barril' | 'caja' | 'estatua' | 'fuente' | 'pozo' | 'valla' | 'antorcha' | 'escombros' | 'pinchos' | 'puesto' | 'tejado' | 'farol' | 'cristal' | 'cofre' | 'cubo';
export type InfoPieza = { nombre: string; rol?: Terreno; ancho: number; alto: number; capa: 'objetos' | 'techos'; conecta?: boolean };
export const PIEZAS_V4: Record<PiezaV4, InfoPieza> = {
    arbol: { nombre: 'Árbol', rol: 'muro', ancho: 1, alto: 1, capa: 'objetos' },
    pino: { nombre: 'Pino', rol: 'muro', ancho: 1, alto: 1, capa: 'objetos' },
    arbusto: { nombre: 'Arbusto', rol: 'cobertura', ancho: 1, alto: 1, capa: 'objetos' },
    roca: { nombre: 'Roca', rol: 'cobertura', ancho: 1, alto: 1, capa: 'objetos' },
    penasco: { nombre: 'Peñasco', rol: 'muro', ancho: 2, alto: 2, capa: 'objetos' },
    flores: { nombre: 'Flores', ancho: 1, alto: 1, capa: 'objetos' },
    muro: { nombre: 'Muro', rol: 'muro', ancho: 1, alto: 1, capa: 'objetos', conecta: true },
    columna: { nombre: 'Columna', rol: 'muro', ancho: 1, alto: 1, capa: 'objetos' },
    barril: { nombre: 'Barril', rol: 'cobertura', ancho: 1, alto: 1, capa: 'objetos' },
    caja: { nombre: 'Cajas', rol: 'cobertura', ancho: 1, alto: 1, capa: 'objetos' },
    estatua: { nombre: 'Estatua', rol: 'muro', ancho: 1, alto: 1, capa: 'objetos' },
    fuente: { nombre: 'Fuente', rol: 'muro', ancho: 2, alto: 2, capa: 'objetos' },
    pozo: { nombre: 'Pozo', rol: 'muro', ancho: 1, alto: 1, capa: 'objetos' },
    valla: { nombre: 'Valla', rol: 'cobertura', ancho: 1, alto: 1, capa: 'objetos', conecta: true },
    antorcha: { nombre: 'Antorcha', ancho: 1, alto: 1, capa: 'objetos' },
    escombros: { nombre: 'Escombros', rol: 'dificil', ancho: 1, alto: 1, capa: 'objetos' },
    pinchos: { nombre: 'Trampa de pinchos', rol: 'peligro', ancho: 1, alto: 1, capa: 'objetos' },
    puesto: { nombre: 'Puesto de mercado', rol: 'muro', ancho: 2, alto: 1, capa: 'objetos' },
    tejado: { nombre: 'Tejado', ancho: 1, alto: 1, capa: 'techos' },
    farol: { nombre: 'Farol', rol: 'cobertura', ancho: 1, alto: 1, capa: 'objetos' },
    cristal: { nombre: 'Cristal', rol: 'cobertura', ancho: 1, alto: 1, capa: 'objetos' },
    cofre: { nombre: 'Cofre', rol: 'cobertura', ancho: 1, alto: 1, capa: 'objetos' },
    cubo: { nombre: 'Cubo de piedra', rol: 'muro', ancho: 1, alto: 1, capa: 'objetos' },
};
export const PIEZAS_LISTA = Object.keys(PIEZAS_V4) as PiezaV4[];

export type PiezaColocada = { id: string; pieza: PiezaV4; x: number; y: number; ancho: number; alto: number; variante?: number };
/** Datos v4 dentro de `procedural`. */
export type EscenaV4 = {
    bioma: BiomaV4;
    suelos: Record<string, SueloV4>;
    /** Suelo de las casillas sin entrada en `suelos`. */
    sueloBase: SueloV4;
    piezas: PiezaColocada[];
    /** Ajustes tácticos manuales del pincel («suelo» = forzar libre). */
    tactico?: Record<string, Terreno | 'suelo'>;
    /** Variante de color de tejados (0-2). */
    tejado?: number;
};

export type OpcionesV4 = { semilla: string; bioma: BiomaV4; densidad: number; protegidas?: string[] };

type Punto = { x: number; y: number };
const clave = (x: number, y: number) => `${x},${y}`;
export const huellaPieza = (p: Pick<PiezaColocada, 'x' | 'y' | 'ancho' | 'alto'>) => Array.from({ length: p.ancho * p.alto }, (_, i) => clave(p.x + i % p.ancho, p.y + Math.floor(i / p.ancho)));

/** Celdas tácticas a partir de la escena. Prioridad: muro > peligro > difícil > cobertura. */
export function derivarCeldas(e: EscenaV4, w: number, h: number): Record<string, Terreno> {
    const orden: Record<Terreno, number> = { cobertura: 1, dificil: 2, peligro: 3, muro: 4 }, celdas: Record<string, Terreno> = {};
    const poner = (k: string, t?: Terreno) => { if (t && (!celdas[k] || orden[t] > orden[celdas[k]])) celdas[k] = t; };
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) poner(clave(x, y), SUELO_INFO[e.suelos[clave(x, y)] || e.sueloBase]?.rol);
    for (const p of e.piezas) for (const k of huellaPieza(p)) poner(k, PIEZAS_V4[p.pieza]?.rol);
    for (const [k, t] of Object.entries(e.tactico || {})) { if (t === 'suelo') delete celdas[k]; else celdas[k] = t; }
    return celdas;
}

/** Ruido de valor suave y determinista (0..1) con escala en casillas. */
export function ruido(semilla: string, escala: number) {
    const cache = new Map<string, number>();
    const red = (x: number, y: number) => { const k = clave(x, y); let v = cache.get(k); if (v === undefined) { v = azarEstable(`${semilla}:${x}:${y}`)(); cache.set(k, v); } return v; };
    const suave = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
        const fx = x / escala, fy = y / escala, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = suave(fx - x0), ty = suave(fy - y0);
        const a = red(x0, y0) + (red(x0 + 1, y0) - red(x0, y0)) * tx, b = red(x0, y0 + 1) + (red(x0 + 1, y0 + 1) - red(x0, y0 + 1)) * tx;
        return a + (b - a) * ty;
    };
}

/** Generador común: ofrece utilidades y garantiza conectividad al colocar piezas que bloquean. */
class Lienzo {
    suelos: Record<string, SueloV4> = {};
    piezas: PiezaColocada[] = [];
    ocupadas = new Map<string, PiezaColocada>();
    reservadas = new Set<string>();
    n = 0;
    constructor(public w: number, public h: number, public base: SueloV4, public azar: () => number, public protegidas: Set<string>) { }
    dentro(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
    entero(min: number, max: number) { return max <= min ? min : min + Math.floor(this.azar() * (max - min + 1)); }
    elegir<T>(l: T[]) { return l[Math.floor(this.azar() * l.length)]; }
    suelo(x: number, y: number) { return this.suelos[clave(x, y)] || this.base; }
    pintar(x: number, y: number, s: SueloV4) { const k = clave(x, y); if (this.dentro(x, y) && !this.protegidas.has(k)) { if (s === this.base) delete this.suelos[k]; else this.suelos[k] = s; } }
    escena(): EscenaV4 { return { bioma: 'pradera', suelos: this.suelos, sueloBase: this.base, piezas: this.piezas }; }
    celdas() { return derivarCeldas(this.escena(), this.w, this.h); }
    conectado() { return validarMapa({ id: '', version: 1, nombre: '', columnas: this.w, filas: this.h, celdas: this.celdas() }).length === 0; }
    libre(x: number, y: number, ancho = 1, alto = 1) {
        for (const k of huellaPieza({ x, y, ancho, alto })) {
            const [xx, yy] = k.split(',').map(Number);
            if (!this.dentro(xx, yy) || this.ocupadas.has(k) || this.reservadas.has(k) || this.protegidas.has(k) || SUELO_INFO[this.suelo(xx, yy)].rol === 'muro') return false;
        }
        return true;
    }
    /** Coloca una pieza; si bloquea y rompe la conectividad, la retira. */
    poner(pieza: PiezaV4, x: number, y: number, opciones: { forzar?: boolean; variante?: number; comprobar?: boolean } = {}) {
        const info = PIEZAS_V4[pieza], p: PiezaColocada = { id: `p${this.n++}`, pieza, x, y, ancho: info.ancho, alto: info.alto, ...(opciones.variante !== undefined ? { variante: opciones.variante } : {}) };
        if (info.capa === 'objetos' && !opciones.forzar && !this.libre(x, y, info.ancho, info.alto)) return undefined;
        if (!this.dentro(x + info.ancho - 1, y + info.alto - 1)) return undefined;
        this.piezas.push(p);
        if (info.capa === 'objetos') for (const k of huellaPieza(p)) this.ocupadas.set(k, p);
        if ((opciones.comprobar ?? info.rol === 'muro') && !this.conectado()) { this.quitar(p); return undefined; }
        return p;
    }
    quitar(p: PiezaColocada) { this.piezas = this.piezas.filter(o => o !== p); for (const k of huellaPieza(p)) if (this.ocupadas.get(k) === p) this.ocupadas.delete(k); }
    /** Camino serpenteante entre dos puntos (sin diagonales). */
    sendero(a: Punto, b: Punto, s: SueloV4, deriva = .35, cada?: (x: number, y: number) => void) {
        let { x, y } = a, pasos = 0;
        while ((x !== b.x || y !== b.y) && pasos++ < this.w * this.h * 2) {
            (cada || ((xx, yy) => this.pintar(xx, yy, s)))(x, y);
            const dx = Math.sign(b.x - x), dy = Math.sign(b.y - y);
            if (this.azar() < deriva) {
                // Quiebro lateral que nunca se aleja del borde.
                if (dx && this.dentro(x, y + (this.azar() < .5 ? 1 : -1))) { const ny = y + (this.azar() < .5 ? 1 : -1); if (ny > 0 && ny < this.h - 1) y = ny; }
                else if (dy) { const nx = x + (this.azar() < .5 ? 1 : -1); if (nx > 0 && nx < this.w - 1) x = nx; }
            } else if (dx && (!dy || this.azar() < .5)) x += dx; else if (dy) y += dy; else x += dx;
        }
        (cada || ((xx, yy) => this.pintar(xx, yy, s)))(b.x, b.y);
    }
}

function pradera(l: Lienzo, semilla: string, densidad: number) {
    const bosque = ruido(`${semilla}:bosque`, 4.5), pasto = ruido(`${semilla}:pasto`, 3), detalle = ruido(`${semilla}:detalle`, 1.7);
    // 1. Agua: estanque (o ninguno). El agua es difícil pero transitable.
    if (l.azar() < .65) {
        const cx = l.entero(3, l.w - 4), cy = l.entero(3, l.h - 4), r = 1.6 + l.azar() * Math.min(3, Math.min(l.w, l.h) / 6);
        const forma = ruido(`${semilla}:lago`, 2);
        for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
            const d = Math.hypot((x - cx) * .9, y - cy) / r + (forma(x, y) - .5) * .7;
            if (d < .65) l.pintar(x, y, 'agua_profunda'); else if (d < 1.05) l.pintar(x, y, 'agua'); else if (d < 1.4 && l.azar() < .7) l.pintar(x, y, 'arena');
        }
    }
    // 2. Sendero de borde a borde. Cruza el agua por un vado.
    const horizontal = l.azar() < .5;
    const a = horizontal ? { x: 0, y: l.entero(2, l.h - 3) } : { x: l.entero(2, l.w - 3), y: 0 }, b = horizontal ? { x: l.w - 1, y: l.entero(2, l.h - 3) } : { x: l.entero(2, l.w - 3), y: l.h - 1 };
    l.sendero(a, b, 'camino', .3, (x, y) => { const s = l.suelo(x, y); l.pintar(x, y, s === 'agua_profunda' ? 'agua' : s === 'agua' ? 'agua' : 'camino'); l.reservadas.add(clave(x, y)); });
    if (l.azar() < .5) { // ramal
        const desde = l.elegir(Object.keys(l.suelos).filter(k => l.suelos[k] === 'camino')).split(',').map(Number);
        const fin = horizontal ? { x: l.entero(2, l.w - 3), y: l.azar() < .5 ? 0 : l.h - 1 } : { x: l.azar() < .5 ? 0 : l.w - 1, y: l.entero(2, l.h - 3) };
        l.sendero({ x: desde[0], y: desde[1] }, fin, 'camino', .3, (x, y) => { if (!l.suelo(x, y).startsWith('agua')) l.pintar(x, y, 'tierra'); l.reservadas.add(clave(x, y)); });
    }
    // 3. Hierba alta y claros de tierra en manchas.
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
        if (l.suelo(x, y) !== 'hierba') continue;
        const p = pasto(x, y);
        if (p > .68) l.pintar(x, y, 'hierba_alta'); else if (p < .2 && detalle(x, y) > .5) l.pintar(x, y, 'tierra');
    }
    // 4. Arboledas: árboles donde el ruido del bosque es alto, nunca pegados al camino.
    const umbral = .76 - densidad * .2;
    const cercaCamino = (x: number, y: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => l.reservadas.has(clave(x + dx, y + dy)));
    const libresHierba = (x: number, y: number) => ['hierba', 'hierba_alta', 'tierra'].includes(l.suelo(x, y)) && !cercaCamino(x, y);
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
        if (!libresHierba(x, y)) continue;
        const f = bosque(x, y);
        const vecinoArbol = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => ['arbol', 'pino'].includes(l.ocupadas.get(clave(x + dx, y + dy))?.pieza || ''));
        if (f > umbral && l.azar() < (vecinoArbol ? .3 : .75) * (.6 + densidad * .4)) l.poner(l.azar() < .3 ? 'pino' : 'arbol', x, y, { variante: l.entero(0, 2) });
        else if (f > umbral - .1 && l.azar() < .3) l.poner('arbusto', x, y, { variante: l.entero(0, 2) });
    }
    // 5. Pedregales, un peñasco y flores.
    const grupos = 1 + Math.round(densidad * 3);
    for (let g = 0; g < grupos; g++) {
        const cx = l.entero(1, l.w - 2), cy = l.entero(1, l.h - 2);
        for (let i = 0; i < 4; i++) { const x = cx + l.entero(-1, 1), y = cy + l.entero(-1, 1); if (l.dentro(x, y) && libresHierba(x, y)) l.poner('roca', x, y, { variante: l.entero(0, 2) }); }
    }
    if (l.azar() < .6) for (let i = 0; i < 6; i++) { const x = l.entero(1, l.w - 3), y = l.entero(1, l.h - 3); if (libresHierba(x, y) && libresHierba(x + 1, y + 1) && l.poner('penasco', x, y, { variante: l.entero(0, 1) })) break; }
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (l.suelo(x, y) === 'hierba' && detalle(x, y) > .78 && l.azar() < .5) l.poner('flores', x, y, { variante: l.entero(0, 2) });
}

function mazmorra(l: Lienzo, densidad: number) {
    // 1. Salas sin solaparse (margen de una casilla de roca) y pasillos en L que las unen en cadena.
    type Sala = { x: number; y: number; w: number; h: number };
    const salas: Sala[] = [], intentos = 60, objetivo = Math.max(2, Math.round(l.w * l.h / 70));
    for (let i = 0; i < intentos && salas.length < objetivo; i++) {
        const w = l.entero(3, Math.min(7, l.w - 2)), h = l.entero(3, Math.min(6, l.h - 2)), x = l.entero(1, l.w - w - 1), y = l.entero(1, l.h - h - 1);
        if (salas.some(s => x <= s.x + s.w && x + w >= s.x - 0 && y <= s.y + s.h && y + h >= s.y)) continue;
        salas.push({ x, y, w, h });
    }
    if (!salas.length) { const w = Math.min(6, l.w - 2), h = Math.min(5, l.h - 2); salas.push({ x: Math.floor((l.w - w) / 2), y: Math.floor((l.h - h) / 2), w, h }); }
    const centro = (s: Sala) => ({ x: s.x + Math.floor(s.w / 2), y: s.y + Math.floor(s.h / 2) });
    for (const s of salas) for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) l.pintar(x, y, 'losa');
    salas.sort((a, b) => centro(a).x + centro(a).y * .3 - (centro(b).x + centro(b).y * .3));
    const pasillo = new Set<string>();
    const cavar = (a: Punto, b: Punto) => {
        const codo = l.azar() < .5 ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
        for (const [p, q] of [[a, codo], [codo, b]] as [Punto, Punto][]) {
            let { x, y } = p;
            while (true) { if (l.suelo(x, y) === 'roca') { l.pintar(x, y, 'losa'); pasillo.add(clave(x, y)); } if (x === q.x && y === q.y) break; x += Math.sign(q.x - x); y += x === q.x ? Math.sign(q.y - y) : 0; }
        }
    };
    for (let i = 1; i < salas.length; i++) cavar(centro(salas[i - 1]), centro(salas[i]));
    if (salas.length > 3 && l.azar() < .6) cavar(centro(salas[0]), centro(salas[salas.length - 1])); // un bucle
    for (const k of pasillo) l.reservadas.add(k);
    // 2. Mobiliario: columnas en salas grandes, barriles/cajas en esquinas, antorchas en las paredes.
    for (const s of salas) {
        if (s.w >= 5 && s.h >= 5) for (const [x, y] of [[s.x + 1, s.y + 1], [s.x + s.w - 2, s.y + 1], [s.x + 1, s.y + s.h - 2], [s.x + s.w - 2, s.y + s.h - 2]]) l.poner('columna', x, y);
        const esquinas = [[s.x, s.y], [s.x + s.w - 1, s.y], [s.x, s.y + s.h - 1], [s.x + s.w - 1, s.y + s.h - 1]];
        for (const [x, y] of esquinas) if (l.azar() < .25 + densidad * .4) l.poner(l.elegir(['barril', 'caja', 'barril', 'escombros']), x, y, { variante: l.entero(0, 2) });
        if (l.azar() < .25) { const [x, y] = l.elegir(esquinas); l.poner('cofre', x, y); }
        for (let x = s.x; x < s.x + s.w; x++) if (l.suelo(x, s.y - 1) === 'roca' && (x - s.x) % 3 === 1) l.piezas.push({ id: `p${l.n++}`, pieza: 'antorcha', x, y: s.y - 1, ancho: 1, alto: 1 });
    }
    // 3. Peligros y escombros dispersos en pasillos.
    for (const k of pasillo) { const [x, y] = k.split(',').map(Number); const r = l.azar(); if (r < densidad * .08) l.poner('pinchos', x, y, { forzar: true }); else if (r < densidad * .22) l.poner('escombros', x, y, { forzar: true }); }
    // 4. Algún charco.
    if (salas.length && l.azar() < .5) { const s = l.elegir(salas); const c = centro(s); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) if (!l.ocupadas.has(clave(c.x + dx, c.y + dy)) && l.suelo(c.x + dx, c.y + dy) === 'losa') l.pintar(c.x + dx, c.y + dy, 'agua'); }
}

function ciudad(l: Lienzo, densidad: number) {
    // 1. Calles de 2 casillas: una o dos por eje, con plaza opcional en un cruce.
    const ejes = (n: number, cuantas: number) => { const r: number[] = []; for (let i = 0; i < cuantas; i++) { const base = Math.round((i + 1) * n / (cuantas + 1)) - 1; r.push(Math.max(1, Math.min(n - 3, base + l.entero(-2, 2)))); } return r; };
    const vs = ejes(l.w, l.w >= 18 ? 2 : 1), hs = ejes(l.h, l.h >= 18 ? 2 : 1), calle = new Set<string>();
    for (const vx of vs) for (let y = 0; y < l.h; y++) for (let d = 0; d < 2; d++) calle.add(clave(vx + d, y));
    for (const hy of hs) for (let x = 0; x < l.w; x++) for (let d = 0; d < 2; d++) calle.add(clave(x, hy + d));
    let plaza: Punto | undefined;
    if (l.azar() < .7) { plaza = { x: l.elegir(vs), y: l.elegir(hs) }; for (let y = plaza.y - 1; y <= plaza.y + 2; y++) for (let x = plaza.x - 1; x <= plaza.x + 2; x++) if (l.dentro(x, y)) calle.add(clave(x, y)); }
    for (const k of calle) { const [x, y] = k.split(',').map(Number); l.pintar(x, y, 'adoquin'); l.reservadas.add(k); }
    if (plaza && l.poner('fuente', plaza.x, plaza.y, { forzar: true, comprobar: true })) { /* fuente en el centro de la plaza */ }
    // 2. Manzanas: rectángulos entre calles; se llenan de casas con callejones de tierra.
    const cortes = (ejesL: number[], n: number) => { const lim = [-2, ...ejesL.sort((a, b) => a - b), n]; const r: [number, number][] = []; for (let i = 0; i < lim.length - 1; i++) { const a = lim[i] + 2, b = lim[i + 1] - 1; if (b - a >= 0) r.push([a, b]); } return r; };
    const tejado = l.entero(0, 2);
    const esCalle = (x: number, y: number) => calle.has(clave(x, y));
    for (const [x0, x1] of cortes(vs, l.w)) for (const [y0, y1] of cortes(hs, l.h)) {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.pintar(x, y, 'hierba');
        let x = x0;
        while (x <= x1) {
            const ancho = Math.min(x1 - x + 1, l.entero(3, 5));
            if (ancho < 3) { for (let xx = x; xx <= x1; xx++) for (let y = y0; y <= y1; y++) if (l.azar() < .4) l.pintar(xx, y, 'hierba'); break; }
            const alto = Math.min(y1 - y0 + 1, l.entero(3, 5)), pegarAbajo = esCalle(x, y1 + 1) && !esCalle(x, y0 - 1), y = pegarAbajo ? y1 - alto + 1 : y0;
            if (alto >= 3 && l.azar() < .7 + densidad * .3) casa(l, x, y, ancho, alto, tejado, esCalle);
            else { // jardín
                for (let yy = y0; yy <= y1; yy++) for (let xx = x; xx < x + ancho; xx++) l.pintar(xx, yy, 'hierba');
                const ax = x + l.entero(0, ancho - 1), ay = l.entero(y0, y1);
                l.poner(l.azar() < .7 ? 'arbol' : 'pozo', ax, ay, { variante: l.entero(0, 2) });
            }
            x += ancho + 1;
        }
    }
    // 3. Mobiliario de calle pegado a las fachadas.
    for (const k of calle) {
        const [x, y] = k.split(',').map(Number);
        const junto = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => l.ocupadas.get(clave(x + dx, y + dy))?.pieza === 'muro');
        if (!junto || plaza && Math.abs(x - plaza.x - .5) < 3 && Math.abs(y - plaza.y - .5) < 3) continue;
        const r = l.azar();
        if (l.ocupadas.has(k)) continue;
        if (r < densidad * .08) l.poner(l.elegir(['barril', 'caja']), x, y, { forzar: true, comprobar: true, variante: l.entero(0, 2) });
        else if (r < densidad * .11) l.poner('farol', x, y, { forzar: true, comprobar: true });
    }
    if (plaza && l.azar() < .7) for (const [dx, dy] of [[-1, -1], [2, -1], [-1, 2], [2, 2]]) { const px = plaza.x + dx, py = plaza.y + dy, pieza = l.elegir<PiezaV4>(['puesto', 'farol', 'arbol']); if (l.azar() < .5 && huellaPieza({ x: px, y: py, ancho: PIEZAS_V4[pieza].ancho, alto: 1 }).every(k => !l.ocupadas.has(k))) l.poner(pieza, px, py, { forzar: true, comprobar: true, variante: l.entero(0, 2) }); }
}

function casa(l: Lienzo, x: number, y: number, w: number, h: number, tejado: number, esCalle: (x: number, y: number) => boolean) {
    const borde: Punto[] = [];
    // Patio de tierra alrededor de la casa.
    for (let yy = y - 1; yy <= y + h; yy++) for (let xx = x - 1; xx <= x + w; xx++) if (l.dentro(xx, yy) && l.suelo(xx, yy) === 'hierba' && l.azar() < .75) l.pintar(xx, yy, 'tierra');
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
        if (yy === y || yy === y + h - 1 || xx === x || xx === x + w - 1) borde.push({ x: xx, y: yy }); else l.pintar(xx, yy, 'madera');
    }
    // Puerta: casilla del borde (no esquina) que da a la calle o, si no, a cualquier exterior libre.
    const esquina = (p: Punto) => (p.x === x || p.x === x + w - 1) && (p.y === y || p.y === y + h - 1);
    const afuera = (p: Punto) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy })).filter(q => l.dentro(q.x, q.y) && (q.x < x || q.x >= x + w || q.y < y || q.y >= y + h));
    const candidatas = borde.filter(p => !esquina(p) && afuera(p).length);
    const puerta = candidatas.find(p => afuera(p).some(q => esCalle(q.x, q.y))) || l.elegir(candidatas);
    if (puerta) l.pintar(puerta.x, puerta.y, 'madera');
    const muros: PiezaColocada[] = [];
    for (const p of borde) if (p !== puerta) { const m = l.poner('muro', p.x, p.y, { forzar: true, comprobar: false }); if (m) muros.push(m); }
    if (!l.conectado()) { for (const m of muros) l.quitar(m); for (const p of borde) l.pintar(p.x, p.y, 'hierba'); for (let yy = y + 1; yy < y + h - 1; yy++) for (let xx = x + 1; xx < x + w - 1; xx++) l.pintar(xx, yy, 'hierba'); return; }
    if (w * h >= 20 && l.azar() < .5) l.poner(l.elegir(['barril', 'caja', 'cofre']), x + 1, y + 1, { variante: l.entero(0, 2) });
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) l.piezas.push({ id: `p${l.n++}`, pieza: 'tejado', x: xx, y: yy, ancho: 1, alto: 1, variante: tejado });
}

function vacio(l: Lienzo, densidad: number) {
    // Plataformas cuadradas en rejilla sobre el abismo; puentes de bloques las unen en árbol (+ algún bucle).
    const paso = 4, lado = 3, cols = Math.max(1, Math.floor((l.w + 1) / paso)), filas = Math.max(1, Math.floor((l.h + 1) / paso));
    const ox = Math.floor((l.w - (cols * paso - 1)) / 2), oy = Math.floor((l.h - (filas * paso - 1)) / 2);
    // Todas las plataformas empiezan activas; se quitan huecos al azar solo si el resto sigue unido.
    let activas: Punto[] = [];
    for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) activas.push({ x: i, y: j });
    const unidas = (lista: Punto[]) => { if (!lista.length) return false; const set = new Set(lista.map(p => clave(p.x, p.y))), ver = new Set([clave(lista[0].x, lista[0].y)]), c = [lista[0]]; for (let i = 0; i < c.length; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = clave(c[i].x + dx, c[i].y + dy); if (set.has(k) && !ver.has(k)) { ver.add(k); c.push({ x: c[i].x + dx, y: c[i].y + dy }); } } return ver.size === set.size; };
    for (const p of [...activas]) if (activas.length > 2 && l.azar() < .22) { const resto = activas.filter(q => q !== p); if (unidas(resto)) activas = resto; }
    const origen = (p: Punto) => ({ x: ox + p.x * paso, y: oy + p.y * paso });
    for (const p of activas) { const o = origen(p); for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) l.pintar(o.x + x, o.y + y, 'bloque'); }
    // Componentes de plataformas vecinas: se conserva el mayor y se une con un árbol de puentes.
    const activa = new Set(activas.map(p => clave(p.x, p.y))), visto = new Set<string>();
    let mayor: Punto[] = [];
    for (const p of activas) {
        if (visto.has(clave(p.x, p.y))) continue;
        const comp = [p]; visto.add(clave(p.x, p.y));
        for (let i = 0; i < comp.length; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = { x: comp[i].x + dx, y: comp[i].y + dy }, k = clave(q.x, q.y); if (activa.has(k) && !visto.has(k)) { visto.add(k); comp.push(q); } }
        if (comp.length > mayor.length) mayor = comp;
    }
    const enMayor = new Set(mayor.map(p => clave(p.x, p.y)));
    for (const p of activas) if (!enMayor.has(clave(p.x, p.y))) { const o = origen(p); for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) l.pintar(o.x + x, o.y + y, 'abismo'); }
    const enArbol = new Set([clave(mayor[0].x, mayor[0].y)]), cola = [mayor[0]], puentes: [Punto, Punto][] = [];
    while (cola.length) {
        const p = cola.splice(Math.floor(l.azar() * cola.length), 1)[0];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = { x: p.x + dx, y: p.y + dy }, k = clave(q.x, q.y); if (enMayor.has(k) && !enArbol.has(k)) { enArbol.add(k); cola.push(q); puentes.push([p, q]); } else if (enMayor.has(k) && l.azar() < .08) puentes.push([p, q]); }
    }
    for (const [a, b] of puentes) { const oa = origen(a), ob = origen(b), off = l.entero(0, lado - 1); if (a.x !== b.x) { const y = oa.y + off, x = Math.min(oa.x, ob.x) + lado; l.pintar(x, y, 'bloque'); } else { const x = oa.x + off, y = Math.min(oa.y, ob.y) + lado; l.pintar(x, y, 'bloque'); } }
    // Cubos sueltos y cristales.
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (l.suelo(x, y) === 'bloque') { const r = l.azar(); if (r < densidad * .1) l.poner('cubo', x, y); else if (r < densidad * .14) l.poner('cristal', x, y, { variante: l.entero(0, 2) }); }
}

function cielo(l: Lienzo, semilla: string, densidad: number) {
    const n = ruido(`${semilla}:nubes`, 3.2);
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (n(x, y) > .74 - densidad * .22) l.pintar(x, y, 'nube');
}

function caverna(l: Lienzo, semilla: string, densidad: number) {
    // Túneles: dos o tres galerías serpenteantes que se cruzan, con alguna cámara.
    const tuneles = 2 + (densidad > .5 ? 1 : 0), puntos: Punto[] = [];
    for (let i = 0; i < tuneles; i++) {
        const a = { x: l.entero(1, l.w - 2), y: l.entero(1, l.h - 2) }, b = { x: l.entero(1, l.w - 2), y: l.entero(1, l.h - 2) };
        puntos.push(a, b);
        l.sendero(a, b, 'tierra', .4);
    }
    for (let i = 1; i < puntos.length; i++) l.sendero(puntos[i - 1], puntos[i], 'tierra', .4);
    const n = ruido(`${semilla}:camaras`, 2.5);
    for (let y = 1; y < l.h - 1; y++) for (let x = 1; x < l.w - 1; x++) if (n(x, y) > .8 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => l.suelo(x + dx, y + dy) === 'tierra')) l.pintar(x, y, 'tierra');
    // Un solo componente: las cámaras desconectadas vuelven a ser roca.
    const libres = Object.keys(l.suelos).filter(k => l.suelos[k] === 'tierra');
    if (!libres.length) return;
    const vistos = new Set([libres[0]]), cola = [libres[0]];
    for (let i = 0; i < cola.length; i++) { const [x, y] = cola[i].split(',').map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = clave(x + dx, y + dy); if (l.suelos[k] === 'tierra' && !vistos.has(k)) { vistos.add(k); cola.push(k); } } }
    for (const k of libres) if (!vistos.has(k)) delete l.suelos[k];
    for (const k of vistos) { const [x, y] = k.split(',').map(Number); if (l.azar() < densidad * .06) l.poner('roca', x, y, { variante: l.entero(0, 2) }); }
}

const BASE_BIOMA: Record<BiomaV4, SueloV4> = { pradera: 'hierba', mazmorra: 'roca', ciudad: 'adoquin', vacio: 'abismo', cielo: 'cielo', caverna: 'roca' };

/** Escena v4 completa para un tamaño dado. Determinista por semilla + bioma. */
export function generarEscenaV4(w: number, h: number, op: OpcionesV4, previa?: EscenaV4): EscenaV4 {
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 8 || h < 8 || w > 24 || h > 24 || !(op.bioma in BASE_BIOMA) || !Number.isFinite(op.densidad) || op.densidad < 0 || op.densidad > 1 || op.semilla.length > 120)
        throw Error('Configuración de generación inválida.');
    const protegidas = new Set(op.protegidas || []);
    const l = new Lienzo(w, h, BASE_BIOMA[op.bioma], azarEstable(`v4:${op.bioma}:${op.semilla}`), protegidas);
    // Las casillas protegidas conservan su suelo y sus piezas completas de la escena previa.
    if (previa && protegidas.size) {
        for (const k of protegidas) { const s = previa.suelos[k] || previa.sueloBase; if (s !== l.base) l.suelos[k] = s; }
        for (const p of previa.piezas) if (huellaPieza(p).some(k => protegidas.has(k))) { const c = { ...p, id: `p${l.n++}` }; l.piezas.push(c); if (PIEZAS_V4[c.pieza].capa === 'objetos') for (const k of huellaPieza(c)) { l.ocupadas.set(k, c); protegidas.add(k); } }
    }
    if (op.bioma === 'pradera') pradera(l, op.semilla, op.densidad);
    else if (op.bioma === 'mazmorra') mazmorra(l, op.densidad);
    else if (op.bioma === 'ciudad') ciudad(l, op.densidad);
    else if (op.bioma === 'vacio') vacio(l, op.densidad);
    else if (op.bioma === 'cielo') cielo(l, op.semilla, op.densidad);
    else caverna(l, op.semilla, op.densidad);
    const escena: EscenaV4 = { ...l.escena(), bioma: op.bioma, ...(previa?.tactico ? { tactico: Object.fromEntries(Object.entries(previa.tactico).filter(([k]) => protegidas.has(k))) } : {}) };
    // Red de seguridad: si algo quedó aislado (p. ej. por protecciones), se abre lo que bloquea.
    reparar(escena, w, h);
    return escena;
}

/** Retira piezas bloqueantes y, si hace falta, descarta zonas aisladas hasta que todo lo transitable quede conectado. */
export function reparar(e: EscenaV4, w: number, h: number) {
    const celdas = () => derivarCeldas(e, w, h);
    const ok = () => validarMapa({ id: '', version: 1, nombre: '', columnas: w, filas: h, celdas: celdas() }).length === 0;
    if (ok()) return;
    for (const p of [...e.piezas].reverse()) { if (PIEZAS_V4[p.pieza].rol !== 'muro') continue; e.piezas = e.piezas.filter(o => o !== p); if (ok()) return; }
    // Se conserva el mayor componente transitable; el resto vuelve a ser suelo base (o deja de bloquear).
    const c = celdas(), libre = (k: string) => c[k] !== 'muro', vistos = new Set<string>();
    let mayor: string[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const k0 = clave(x, y); if (!libre(k0) || vistos.has(k0)) continue;
        const comp = [k0]; vistos.add(k0);
        for (let i = 0; i < comp.length; i++) { const [cx, cy] = comp[i].split(',').map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy, k = clave(nx, ny); if (nx >= 0 && ny >= 0 && nx < w && ny < h && libre(k) && !vistos.has(k)) { vistos.add(k); comp.push(k); } } }
        if (comp.length > mayor.length) mayor = comp;
    }
    const conservar = new Set(mayor), baseBloquea = SUELO_INFO[e.sueloBase].rol === 'muro';
    if (baseBloquea) {
        for (const k of vistos) if (!conservar.has(k)) delete e.suelos[k];
        e.piezas = e.piezas.filter(p => huellaPieza(p).every(k => !vistos.has(k) || conservar.has(k)));
    } else {
        for (const [k, s] of Object.entries(e.suelos)) if (SUELO_INFO[s].rol === 'muro') delete e.suelos[k];
        if (e.tactico) for (const [k, t] of Object.entries(e.tactico)) if (t === 'muro') delete e.tactico[k];
    }
}

/** Mapa de combate completo con su procedencia v4. */
export function generarMapaV4(base: MapaCombate, op: OpcionesV4): MapaCombate {
    const previa = base.procedural?.escena;
    const escena = generarEscenaV4(base.columnas, base.filas, op, previa);
    return { ...base, celdas: derivarCeldas(escena, base.columnas, base.filas), procedural: { schemaVersion: 1, generatorVersion: VERSION_V4, semilla: op.semilla, perfil: op.bioma, densidad: op.densidad, protegidas: [...(op.protegidas || [])], escena } };
}

/** Recalcula `celdas` tras editar la escena. */
export const conEscena = (m: MapaCombate, escena: EscenaV4): MapaCombate => ({ ...m, celdas: derivarCeldas(escena, m.columnas, m.filas), procedural: { ...m.procedural!, escena } });

export type PincelV4 = { tipo: 'suelo'; suelo: SueloV4 } | { tipo: 'pieza'; pieza: PiezaV4; variante?: number } | { tipo: 'borrar' } | { tipo: 'tactico'; terreno: Terreno | 'suelo' } | { tipo: 'proteger' };

/** Aplica un pincel en una casilla. Devuelve el mismo mapa si no hay cambio posible. */
export function editarV4(m: MapaCombate, x: number, y: number, pincel: PincelV4): MapaCombate {
    const meta = m.procedural, e = meta?.escena;
    if (!meta || !e || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= m.columnas || y >= m.filas) return m;
    const k = clave(x, y), protegidas = new Set(meta.protegidas);
    const debajo = (capa: 'objetos' | 'techos') => e.piezas.filter(p => PIEZAS_V4[p.pieza].capa === capa && huellaPieza(p).includes(k));
    if (pincel.tipo === 'proteger') {
        const zona = new Set([k, ...debajo('objetos').flatMap(huellaPieza)]), liberar = protegidas.has(k);
        for (const c of zona) if (liberar) protegidas.delete(c); else protegidas.add(c);
        return { ...m, procedural: { ...meta, protegidas: [...protegidas] } };
    }
    if (protegidas.has(k)) return m;
    if (pincel.tipo === 'suelo') {
        const suelos = { ...e.suelos };
        if (pincel.suelo === e.sueloBase) delete suelos[k]; else suelos[k] = pincel.suelo;
        return conEscena(m, { ...e, suelos });
    }
    if (pincel.tipo === 'tactico') return conEscena(m, { ...e, tactico: { ...e.tactico, [k]: pincel.terreno } });
    if (pincel.tipo === 'borrar') {
        const quitar = debajo('objetos').length ? debajo('objetos') : debajo('techos');
        if (!quitar.length || quitar.some(p => huellaPieza(p).some(c => protegidas.has(c)))) return m;
        return conEscena(m, { ...e, piezas: e.piezas.filter(p => !quitar.includes(p)) });
    }
    const info = PIEZAS_V4[pincel.pieza], huella = huellaPieza({ x, y, ancho: info.ancho, alto: info.alto });
    if (x + info.ancho > m.columnas || y + info.alto > m.filas || huella.some(c => protegidas.has(c))) return m;
    // La pieza nueva sustituye a las de su misma capa que pise.
    const pisadas = e.piezas.filter(p => PIEZAS_V4[p.pieza].capa === info.capa && huellaPieza(p).some(c => huella.includes(c)));
    if (pisadas.some(p => huellaPieza(p).some(c => protegidas.has(c)))) return m;
    const ids = new Set(e.piezas.map(p => p.id)); let n = 0; while (ids.has(`m${n}`)) n++;
    const nueva: PiezaColocada = { id: `m${n}`, pieza: pincel.pieza, x, y, ancho: info.ancho, alto: info.alto, ...(pincel.variante !== undefined ? { variante: pincel.variante } : {}) };
    return conEscena(m, { ...e, piezas: [...e.piezas.filter(p => !pisadas.includes(p)), nueva] });
}

/** Relleno conectado de suelo. */
export function rellenarV4(m: MapaCombate, x: number, y: number, suelo: SueloV4): MapaCombate {
    const e = m.procedural?.escena;
    if (!e) return m;
    const de = (xx: number, yy: number) => e.suelos[clave(xx, yy)] || e.sueloBase, origen = de(x, y);
    if (origen === suelo) return m;
    const protegidas = new Set(m.procedural!.protegidas), suelos = { ...e.suelos }, cola = [{ x, y }], vistas = new Set<string>();
    for (let i = 0; i < cola.length; i++) {
        const p = cola[i], k = clave(p.x, p.y);
        if (p.x < 0 || p.y < 0 || p.x >= m.columnas || p.y >= m.filas || vistas.has(k)) continue;
        vistas.add(k);
        if (protegidas.has(k) || de(p.x, p.y) !== origen) continue;
        if (suelo === e.sueloBase) delete suelos[k]; else suelos[k] = suelo;
        cola.push({ x: p.x + 1, y: p.y }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x, y: p.y - 1 });
    }
    return conEscena(m, { ...e, suelos });
}

/** Validación estructural de una escena guardada o importada. */
export function validarEscenaV4(e: unknown, w: number, h: number): string | undefined {
    const s = e as EscenaV4;
    if (!s || typeof s !== 'object' || !(s.bioma in BASE_BIOMA) || !SUELOS_V4.includes(s.sueloBase) || !s.suelos || typeof s.suelos !== 'object' || !Array.isArray(s.piezas)) return 'Escena inválida.';
    const valida = (k: string) => { if (!/^\d+,\d+$/.test(k)) return false; const [x, y] = k.split(',').map(Number); return x < w && y < h; };
    if (Object.entries(s.suelos).some(([k, v]) => !valida(k) || !SUELOS_V4.includes(v))) return 'Suelos inválidos.';
    if (s.piezas.length > 1728) return 'Demasiadas piezas.';
    const ids = new Set<string>();
    for (const p of s.piezas) {
        const info = PIEZAS_V4[p?.pieza];
        if (!info || typeof p.id !== 'string' || ids.has(p.id) || ![p.x, p.y].every(Number.isInteger) || p.x < 0 || p.y < 0 || p.ancho !== info.ancho || p.alto !== info.alto || p.x + p.ancho > w || p.y + p.alto > h || (p.variante !== undefined && (!Number.isInteger(p.variante) || p.variante < 0 || p.variante > 9))) return 'Pieza inválida.';
        ids.add(p.id);
    }
    if (s.tactico && (typeof s.tactico !== 'object' || Object.entries(s.tactico).some(([k, v]) => !valida(k) || !['muro', 'dificil', 'cobertura', 'peligro', 'suelo'].includes(v)))) return 'Ajustes tácticos inválidos.';
}

/**
 * Pisos del mapa (cielo, subsuelo y agua) generados con la misma semilla que el suelo.
 * El agua se deriva de las casillas de agua del suelo; el cielo lleva nubes que tapan la vista.
 */
export function generarPisosV4(m: MapaCombate, densidad = .5): NonNullable<MapaCombate['pisos']> {
    const semilla = m.procedural?.semilla || 'pisos', w = m.columnas, h = m.filas;
    const cielo = generarEscenaV4(w, h, { semilla, bioma: 'cielo', densidad: Math.min(1, densidad * .8) });
    const ciegas: Record<string, true> = {};
    for (const [k, s] of Object.entries(cielo.suelos)) if (s === 'nube') ciegas[k] = true;
    const caverna = generarEscenaV4(w, h, { semilla, bioma: 'caverna', densidad });
    return { aire: { celdas: {}, ...(Object.keys(ciegas).length ? { ciegas } : {}), escena: cielo }, subsuelo: { celdas: derivarCeldas(caverna, w, h), escena: caverna }, agua: { celdas: celdasAgua(m) } };
}
/** Bajo el agua solo se mueve uno por las casillas que son agua en el suelo. */
export function celdasAgua(m: MapaCombate): Record<string, Terreno> {
    const e = m.procedural?.escena, celdas: Record<string, Terreno> = {};
    for (let y = 0; y < m.filas; y++) for (let x = 0; x < m.columnas; x++) { const s = e ? e.suelos[clave(x, y)] || e.sueloBase : undefined; if (!s?.startsWith('agua')) celdas[clave(x, y)] = 'muro'; }
    return celdas;
}
/** Recalcula el piso de agua tras editar el suelo, conservando cielo y subsuelo. */
export const conPisosAlDia = (m: MapaCombate): MapaCombate => m.pisos ? { ...m, pisos: { ...m.pisos, agua: { celdas: celdasAgua(m) } } } : m;
