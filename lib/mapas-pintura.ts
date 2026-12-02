/**
 * Pintor de escenarios v4. Dibuja la escena (`mapas-v4.ts`) con texturas generadas por código:
 * una paleta común por bioma, bordes orgánicos fundidos entre suelos naturales y bordes rectos en
 * los artificiales, profundidad 3/4 en muros y plataformas, sombras y luz ambiental.
 *
 * Todo es determinista (misma escena → misma imagen) y no descarga ningún recurso.
 */
import type { MapaCombate } from './combate';
import { ARQUITECTURA_V4, esArquitecturaV4 } from './mapas-arquitectura';
import { MUROS_ARQUITECTURA, SUELOS_ARQUITECTURA, dibujarPiezaArquitectura, esSueloArquitectura, pintarCubiertaArquitectura, pintarMuroArquitectura, pintarSueloArquitectura } from './mapas-arquitectura-arte';
import { azarEstable } from './mapas-topologia';
import { PIEZAS_V4, SUELO_INFO, huellaPieza, type BiomaV4, type CiudadRegional, type EscenaV4, type PiezaColocada, type SueloV4 } from './mapas-v4';

type Ctx = CanvasRenderingContext2D;
type Tono = { base: string; oscuro: string; claro: string; extra: string };

/** Paleta por bioma: todos los suelos de un bioma comparten temperatura y saturación. */
const PALETA: Record<SueloV4, Tono> = {
    hierba: { base: '#4f6b34', oscuro: '#3c5427', claro: '#6b8a45', extra: '#87a55a' },
    hierba_alta: { base: '#425c2b', oscuro: '#30451f', claro: '#5e7d3b', extra: '#7a9a4c' },
    tierra: { base: '#7a6044', oscuro: '#5f4933', claro: '#937655', extra: '#a88b66' },
    camino: { base: '#9a8159', oscuro: '#7c6646', claro: '#b39a70', extra: '#c4ae86' },
    arena: { base: '#c2ad7f', oscuro: '#a8936a', claro: '#d6c497', extra: '#e3d4ab' },
    agua: { base: '#2d9a99', oscuro: '#1c696e', claro: '#5dc3b0', extra: '#c0f7e3' },
    agua_profunda: { base: '#144661', oscuro: '#102d48', claro: '#29748b', extra: '#8bbccc' },
    adoquin: { base: '#6f6e6c', oscuro: '#4a4947', claro: '#8c8a86', extra: '#a19e98' },
    losa: { base: '#6e6a62', oscuro: '#4a4741', claro: '#88837a', extra: '#9c968b' },
    madera: { base: '#7d5937', oscuro: '#5c4027', claro: '#966d45', extra: '#a87d52' },
    roca: { base: '#2e2b29', oscuro: '#1f1d1c', claro: '#423e3a', extra: '#575049' },
    bloque: { base: '#6a6777', oscuro: '#4b4858', claro: '#878499', extra: '#a09cb2' },
    abismo: { base: '#120f1c', oscuro: '#08070e', claro: '#1e1a2e', extra: '#6f65a8' },
    nube: { base: '#eef3f8', oscuro: '#d3dde8', claro: '#ffffff', extra: '#f7fafc' },
    cielo: { base: '#8dbde6', oscuro: '#79abd8', claro: '#a9cff0', extra: '#cfe5f7' },
    nieve: { base: '#d1e3e7', oscuro: '#89aebc', claro: '#edf7f8', extra: '#faf9f0' },
    hielo: { base: '#87bbc6', oscuro: '#4b829c', claro: '#b5e4e8', extra: '#f2ffff' },
    duna: { base: '#c78e53', oscuro: '#8e5936', claro: '#efbf76', extra: '#f6db9c' },
    arenisca: { base: '#bf9568', oscuro: '#75523e', claro: '#e7bc86', extra: '#f6d1a0' },
    muelle: { base: '#987044', oscuro: '#49352c', claro: '#c39a65', extra: '#dfb77b' },
    mosaico: { base: '#495759', oscuro: '#292e33', claro: '#65716d', extra: '#bb955f' },
    ceniza: { base: '#3d3036', oscuro: '#211a23', claro: '#645153', extra: '#aa6853' },
    basalto: { base: '#4e414d', oscuro: '#211b25', claro: '#79636a', extra: '#9c7074' },
    lava: { base: '#f65b27', oscuro: '#9d251b', claro: '#ffac3b', extra: '#ffe886' },
    ...SUELOS_ARQUITECTURA,
};
/** Suelos naturales: bordes orgánicos. El resto es obra humana y se dibuja recto. */
const ORGANICO = new Set<SueloV4>(['hierba', 'hierba_alta', 'tierra', 'camino', 'arena', 'agua', 'agua_profunda', 'nube', 'nieve', 'hielo', 'duna', 'ceniza', 'lava']);
/** Orden de pintado (de abajo arriba). */
const ORDEN: SueloV4[] = ['cielo', 'abismo', 'roca', 'basalto', 'ceniza', 'hierba', 'hierba_alta', 'tierra', 'arena', 'duna', 'nieve', 'hielo', 'camino', 'agua', 'agua_profunda', 'lava', 'adoquin', 'losa', 'arenisca', 'mosaico', 'madera', 'muelle', 'bloque', 'grava_zen', 'sillar', 'tatami', 'parquet', 'marmol', 'alfombra', 'nube'];

// ---------- utilidades ----------
const rng = (s: string) => azarEstable(s);
type PuntoArte = [number, number];
function trazar(ctx: Ctx, puntos: PuntoArte[], cerrado = false) {
    ctx.beginPath();
    puntos.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    if (cerrado) ctx.closePath();
}
function envolver(tam: number, dibujar: (dx: number, dy: number) => void) { for (const dy of [-tam, 0, tam]) for (const dx of [-tam, 0, tam]) dibujar(dx, dy); }
function lienzo(w: number, h: number) {
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    return { c, ctx: c.getContext('2d') as unknown as Ctx };
}
function mezclar(a: string, b: string, t: number) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/** Placas irregulares con vecinos envueltos para que la textura pueda repetirse sin juntas. */
function placasVolcanicas(ctx: Ctx, lado: number, tonos: Tono, caliente: boolean, r: () => number) {
    const n = 6, paso = lado / n;
    const centros = Array.from({ length: n * n }, () => [(r() - .5) * paso * .66, (r() - .5) * paso * .66]);
    const centro = (i: number, j: number): PuntoArte => {
        const [x, y] = centros[((j + n) % n) * n + (i + n) % n];
        return [(i + .5) * paso + x, (j + .5) * paso + y];
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const [x, y] = centro(i, j);
        let forma: PuntoArte[] = [[x - paso, y - paso], [x + paso, y - paso], [x + paso, y + paso], [x - paso, y + paso]];
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            if (!dx && !dy) continue;
            const [vx, vy] = centro(i + dx, j + dy), a = vx - x, b = vy - y;
            const limite = a * (x + vx) / 2 + b * (y + vy) / 2;
            forma = forma.flatMap((p, k) => {
                const q = forma[(k + 1) % forma.length], d = a * p[0] + b * p[1] - limite;
                const sigue = a * q[0] + b * q[1] - limite;
                if ((d <= 0) === (sigue <= 0)) return d <= 0 ? [p] : [];
                const corte: PuntoArte = [p[0] + (q[0] - p[0]) * d / (d - sigue), p[1] + (q[1] - p[1]) * d / (d - sigue)];
                return d <= 0 ? [p, corte] : [corte];
            });
        }
        const tam = caliente ? .65 + r() * .24 : .86 + r() * .13;
        forma = forma.map(([px, py]) => [x + (px - x) * tam, y + (py - y) * tam]);
        const superficie = caliente ? mezclar('#9f402d', '#302431', r() * .75) : mezclar(tonos.base, r() < .6 ? tonos.oscuro : tonos.claro, r() * .67);
        envolver(lado, (dx, dy) => {
            const g = ctx.createLinearGradient(x + dx - paso * .3, y + dy - paso * .6, x + dx + paso * .2, y + dy + paso * .54);
            g.addColorStop(0, caliente ? '#c75629' : tonos.claro); g.addColorStop(.36, superficie); g.addColorStop(1, caliente ? '#4b282d' : tonos.oscuro);
            ctx.strokeStyle = caliente ? tonos.extra : tonos.oscuro;
            ctx.lineWidth = Math.max(.65, paso * (caliente ? .06 : .026));
            ctx.globalAlpha = .8; trazar(ctx, forma.map(([px, py]) => [px + dx, py + dy]), true); ctx.stroke();
            ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fill();
        });
    }
}

// ---------- texturas (patrones de 4×4 casillas que encajan sin costuras) ----------
const patrones = new Map<string, CanvasPattern>();
function patron(ctx: Ctx, suelo: SueloV4, tam: number): CanvasPattern | string {
    const clave = `${suelo}:${tam}`;
    const p = patrones.get(clave);
    if (p) return p;
    const lado = tam * 4, { c, ctx: t } = lienzo(lado, lado), col = PALETA[suelo], r = rng(`tex:${suelo}`);
    t.fillStyle = col.base; t.fillRect(0, 0, lado, lado);
    const manchas = (n: number, colores: string[], min: number, max: number, alfa: number) => {
        for (let i = 0; i < n; i++) {
            const x = r() * lado, y = r() * lado, rad = (min + r() * (max - min)) * tam, color = colores[Math.floor(r() * colores.length)];
            envolver(lado, (dx, dy) => { const g = t.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad); g.addColorStop(0, color); g.addColorStop(1, 'transparent'); t.globalAlpha = alfa; t.fillStyle = g; t.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2); });
        }
        t.globalAlpha = 1;
    };
    const puntos = (n: number, colores: string[], tamMax: number, alfa = 1) => {
        for (let i = 0; i < n; i++) { const x = r() * lado, y = r() * lado, s = (.3 + r() * .7) * tamMax * tam / 64; t.globalAlpha = alfa; t.fillStyle = colores[Math.floor(r() * colores.length)]; envolver(lado, (dx, dy) => { t.beginPath(); t.ellipse(x + dx, y + dy, s, s * .8, 0, 0, Math.PI * 2); t.fill(); }); }
        t.globalAlpha = 1;
    };
    const briznas = (n: number, colores: string[], largo: number) => {
        t.lineCap = 'round';
        for (let i = 0; i < n; i++) {
            const x = r() * lado, y = r() * lado, l = (.5 + r() * .5) * largo * tam / 64, a = -Math.PI / 2 + (r() - .5) * .9;
            t.strokeStyle = colores[Math.floor(r() * colores.length)]; t.lineWidth = Math.max(1, tam / 40);
            envolver(lado, (dx, dy) => { t.beginPath(); t.moveTo(x + dx, y + dy); t.quadraticCurveTo(x + dx + Math.cos(a) * l * .3, y + dy + Math.sin(a) * l * .6, x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); t.stroke(); });
        }
    };
    const ondulaciones = (n: number, color: string, largo: number, alto: number, alfa: number) => {
        t.strokeStyle = color; t.lineCap = 'round'; t.lineWidth = Math.max(.6, tam / 48);
        for (let i = 0; i < n; i++) {
            const x = r() * lado, y = r() * lado, l = (.4 + r() * .6) * largo * tam, a = alto * tam;
            t.globalAlpha = alfa * (.4 + r() * .6);
            envolver(lado, (dx, dy) => {
                const px = x + dx, py = y + dy;
                t.beginPath(); t.moveTo(px, py);
                t.bezierCurveTo(px + l * .25, py - a, px + l * .65, py + a, px + l, py - a * .28);
                t.stroke();
            });
        }
        t.globalAlpha = 1;
    };
    if (esSueloArquitectura(suelo)) {
        pintarSueloArquitectura(t, suelo, tam, r);
    } else if (suelo === 'hierba' || suelo === 'hierba_alta') {
        manchas(26, [col.oscuro, col.claro], .6, 1.6, .45);
        briznas(suelo === 'hierba' ? 420 : 900, [col.oscuro, col.claro, col.extra], suelo === 'hierba' ? 9 : 16);
    } else if (suelo === 'tierra' || suelo === 'camino' || suelo === 'arena') {
        manchas(22, [col.oscuro, col.claro], .5, 1.4, .5);
        puntos(suelo === 'arena' ? 500 : 160, [col.oscuro, col.claro, col.extra], suelo === 'arena' ? 1.5 : 3.5, .8);
        if (suelo === 'camino') puntos(40, ['#6b5a44', '#bcae94'], 5, .9);
        if (suelo === 'arena') ondulaciones(36, col.oscuro, .75, .08, .26);
    } else if (suelo === 'agua' || suelo === 'agua_profunda') {
        const somera = suelo === 'agua';
        manchas(23, [col.oscuro, col.claro], .45, 1.8, .65);
        ondulaciones(44, col.oscuro, .65, .065, .48);
        ondulaciones(64, col.extra, .55, .075, somera ? .55 : .28);
        if (somera) {
            for (let i = 0; i < 20; i++) {
                const x = r() * lado, y = r() * lado, rad = (.13 + r() * .32) * tam;
                const inicio = r() * .3;
                t.strokeStyle = col.extra; t.globalAlpha = .19;
                envolver(lado, (dx, dy) => {
                    t.beginPath(); t.ellipse(x + dx, y + dy, rad, rad * .45, -.18, inicio, Math.PI * 1.35); t.stroke();
                });
            }
            t.globalAlpha = 1;
            puntos(65, [col.extra, col.claro], 1.7, .35);
        }
    } else if (suelo === 'nieve' || suelo === 'hielo') {
        manchas(23, [col.oscuro, col.claro, col.extra], .55, 1.45, .46);
        ondulaciones(45, col.oscuro, .93, .15, .29);
        ondulaciones(30, col.extra, .68, .10, .6);
        puntos(240, [col.claro, col.extra, col.oscuro], 1.5, .6);
        if (suelo === 'hielo') for (let i = 0; i < 19; i++) {
            const x = r() * lado, y = r() * lado, l = tam * (.25 + r() * .6);
            envolver(lado, (dx, dy) => {
                const px = x + dx, py = y + dy;
                const grieta: PuntoArte[] = [[px, py], [px + l * .32, py - l * .25], [px + l * .55, py - l * .17], [px + l, py - l * .47]];
                t.strokeStyle = col.oscuro; t.lineWidth = Math.max(.6, tam * .018); trazar(t, grieta); t.stroke();
                t.strokeStyle = col.extra; t.globalAlpha = .55; trazar(t, grieta.map(([xx, yy]) => [xx, yy + tam * .022])); t.stroke(); t.globalAlpha = 1;
                trazar(t, [grieta[1], [px + l * .37, py - l * .48], [px + l * .49, py - l * .57]]); t.stroke();
            });
        }
    } else if (suelo === 'duna') {
        manchas(25, [col.oscuro, col.claro], .48, 1.4, .72);
        for (let i = 0; i < 24; i++) {
            const x = r() * lado, y = r() * lado, l = (.55 + r() * .85) * tam;
            envolver(lado, (dx, dy) => {
                const px = x + dx, py = y + dy;
                const g = t.createLinearGradient(px, py - l * .25, px, py + l * .2);
                g.addColorStop(0, 'transparent'); g.addColorStop(.42, col.claro); g.addColorStop(.48, col.extra);
                g.addColorStop(.55, col.oscuro); g.addColorStop(1, 'transparent');
                t.globalAlpha = .8; t.fillStyle = g;
                t.beginPath(); t.moveTo(px, py); t.quadraticCurveTo(px + l * .4, py - l * .5, px + l, py);
                t.quadraticCurveTo(px + l * .43, py + l * .27, px, py); t.fill(); t.globalAlpha = 1;
            });
        }
        ondulaciones(110, col.extra, .34, .045, .45);
        puntos(180, [col.oscuro, col.extra], 1.5, .55);
    } else if (suelo === 'ceniza') {
        manchas(35, [col.oscuro, col.claro], .3, 1.2, .75);
        puntos(280, [col.oscuro, col.claro, col.extra], 3, .55);
        ondulaciones(41, col.oscuro, .75, .18, .48);
        puntos(25, ['#cf6546', '#eda04e'], 1.7, .7);
    } else if (suelo === 'basalto' || suelo === 'lava') {
        const caliente = suelo === 'lava';
        manchas(22, [col.oscuro, col.claro], .35, .95, .69);
        placasVolcanicas(t, lado, col, caliente, r);
        puntos(caliente ? 115 : 175, [col.oscuro, col.extra], 2, .6);
    } else if (suelo === 'adoquin') {
        manchas(10, [col.oscuro, col.claro], .8, 1.6, .3);
        t.fillStyle = col.oscuro; t.fillRect(0, 0, lado, lado);
        const fila = tam / 4;
        for (let y = 0; y < lado; y += fila) {
            let x = (y / fila) % 2 ? -fila * .5 : 0;
            while (x < lado) {
                const ancho = fila * (.8 + r() * .7), tono = mezclar(col.base, r() < .5 ? col.claro : col.oscuro, r() * .45);
                const piedra = (px: number) => { t.fillStyle = tono; t.beginPath(); t.roundRect(px + 1.2, y + 1.2, ancho - 2.4, fila - 2.4, fila * .3); t.fill(); t.fillStyle = 'rgba(255,255,255,.12)'; t.fillRect(px + 2, y + 2, ancho - 5, Math.max(1, fila * .18)); };
                piedra(x); if (x + ancho > lado) piedra(x - lado);
                x += ancho;
            }
        }
    } else if (suelo === 'arenisca' || suelo === 'mosaico') {
        const mosaico = suelo === 'mosaico';
        t.fillStyle = col.oscuro; t.fillRect(0, 0, lado, lado);
        for (let row = 0; row < 4; row++) for (let colu = 0; colu < 4; colu++) {
            const x = colu * tam, y = row * tam, margen = tam * .035;
            const g = t.createLinearGradient(x, y, x + tam, y + tam);
            g.addColorStop(0, col.claro); g.addColorStop(.18, mezclar(col.base, col.claro, r() * .45)); g.addColorStop(1, col.base);
            t.fillStyle = g; t.fillRect(x + margen, y + margen, tam - margen * 2, tam - margen * 2);
            t.strokeStyle = col.extra; t.globalAlpha = .6; t.lineWidth = Math.max(.6, tam * .025);
            t.strokeRect(x + tam * .13, y + tam * .13, tam * .74, tam * .74);
            if (mosaico) {
                trazar(t, [[x + tam * .5, y + tam * .19], [x + tam * .81, y + tam * .5], [x + tam * .5, y + tam * .81], [x + tam * .19, y + tam * .5]], true); t.stroke();
                t.beginPath(); t.arc(x + tam * .5, y + tam * .5, tam * .105, 0, 2 * Math.PI); t.stroke();
            }
            t.globalAlpha = 1;
        }
        puntos(185, [col.oscuro, col.extra], 2, .33);
    } else if (suelo === 'losa') {
        t.fillStyle = col.oscuro; t.fillRect(0, 0, lado, lado);
        for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
            const partes = r() < .4 ? 1 : 2, sub = tam / partes;
            for (let j = 0; j < partes; j++) for (let i = 0; i < partes; i++) {
                const x = cx * tam + i * sub, y = cy * tam + j * sub, tono = mezclar(col.base, r() < .5 ? col.claro : col.oscuro, r() * .5);
                t.fillStyle = tono; t.fillRect(x + 1.5, y + 1.5, sub - 3, sub - 3);
                t.fillStyle = 'rgba(255,255,255,.07)'; t.fillRect(x + 1.5, y + 1.5, sub - 3, 2);
                if (r() < .1) { t.strokeStyle = 'rgba(0,0,0,.25)'; t.lineWidth = 1; t.beginPath(); t.moveTo(x + r() * sub, y + 2); t.lineTo(x + r() * sub, y + sub * .5); t.lineTo(x + r() * sub, y + sub - 2); t.stroke(); }
            }
        }
        manchas(14, ['#000000', '#3f4a2c'], .4, 1, .18);
    } else if (suelo === 'madera' || suelo === 'muelle') {
        const tabla = tam / 4;
        for (let y = 0; y < lado; y += tabla) {
            const tono = mezclar(col.base, r() < .5 ? col.claro : col.oscuro, r() * .5); t.fillStyle = tono; t.fillRect(0, y, lado, tabla);
            t.fillStyle = 'rgba(0,0,0,.35)'; t.fillRect(0, y + tabla - 1.5, lado, 1.5);
            let x = r() * tam;
            while (x < lado) {
                t.fillStyle = 'rgba(0,0,0,.35)'; t.fillRect(x, y, 1.5, tabla);
                if (suelo === 'muelle') {
                    t.fillStyle = '#392d27';
                    for (const dx of [-3, 4]) for (const dy of [.28, .7]) {
                        t.beginPath(); t.arc(x + dx * tam / 64, y + tabla * dy, Math.max(.55, tam * .022), 0, 2 * Math.PI); t.fill();
                    }
                }
                x += tam * (1 + r() * 1.5);
            }
            t.strokeStyle = 'rgba(0,0,0,.12)'; t.lineWidth = 1; for (let g = 0; g < 3; g++) { const gy = y + tabla * (.25 + g * .25); t.beginPath(); t.moveTo(0, gy); for (let gx = 0; gx <= lado; gx += tam / 2) t.lineTo(gx, gy + (r() - .5) * 1.5); t.stroke(); }
        }
    } else if (suelo === 'roca') {
        manchas(30, [col.oscuro, col.claro, col.extra], .3, 1, .5);
        t.strokeStyle = 'rgba(0,0,0,.45)'; t.lineWidth = 1;
        for (let i = 0; i < 24; i++) { let x = r() * lado, y = r() * lado; t.beginPath(); t.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - .5) * tam * .6; y += (r() - .5) * tam * .6; t.lineTo(x, y); } t.stroke(); }
    } else if (suelo === 'bloque') {
        for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
            const x = cx * tam, y = cy * tam, tono = mezclar(col.base, r() < .5 ? col.claro : col.oscuro, r() * .35);
            t.fillStyle = tono; t.fillRect(x, y, tam, tam);
            t.fillStyle = 'rgba(255,255,255,.16)'; t.fillRect(x, y, tam, 3); t.fillRect(x, y, 3, tam);
            t.fillStyle = 'rgba(0,0,0,.35)'; t.fillRect(x, y + tam - 3, tam, 3); t.fillRect(x + tam - 3, y, 3, tam);
            t.strokeStyle = 'rgba(0,0,0,.18)'; t.lineWidth = 1; t.beginPath(); t.moveTo(x + tam * (.2 + r() * .3), y + 4); t.lineTo(x + tam * (.4 + r() * .3), y + tam * .5); t.stroke();
        }
    } else if (suelo === 'abismo') {
        manchas(16, ['#251d45', '#0d0b16'], 1, 2.2, .6);
        puntos(60, ['#b7aef0', '#ffffff', '#8073c4'], 1.3, .7);
    } else if (suelo === 'cielo') {
        manchas(14, [col.claro, col.oscuro], 1.4, 2.8, .35);
        t.strokeStyle = 'rgba(255,255,255,.1)'; t.lineWidth = Math.max(1, tam / 40); t.lineCap = 'round';
        for (let i = 0; i < 8; i++) { const x = r() * lado, y = r() * lado, l = (.6 + r()) * tam; envolver(lado, (dx, dy) => { t.beginPath(); t.moveTo(x + dx, y + dy); t.lineTo(x + dx + l, y + dy - l * .08); t.stroke(); }); }
    } else if (suelo === 'nube') {
        manchas(10, [col.oscuro], 1, 2, .25);
        manchas(10, [col.claro], .8, 1.6, .4);
    }
    const creado = ctx.createPattern(c as CanvasImageSource, 'repeat');
    if (!creado) return col.base;
    patrones.set(clave, creado);
    if (patrones.size > 64) patrones.delete(patrones.keys().next().value!);
    return creado;
}

// ---------- máscaras de bordes orgánicos ----------
/** Campo 0..1 a resolución `S` subpíxeles por casilla: indicador difuminado + ruido. Puro (testeable). */
export function campoMascara(w: number, h: number, S: number, es: (x: number, y: number) => boolean, radio: number, semilla: string): Float32Array {
    const W = w * S, H = h * S, a = new Float32Array(W * H), b = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = es(Math.floor(x / S), Math.floor(y / S)) ? 1 : 0;
    const r = Math.max(1, Math.round(radio));
    for (let pasada = 0; pasada < 2; pasada++) {
        for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * W + Math.min(W - 1, Math.max(0, x))]; for (let x = 0; x < W; x++) { b[y * W + x] = s / (2 * r + 1); s += a[y * W + Math.min(W - 1, x + r + 1)] - a[y * W + Math.max(0, x - r)]; } }
        for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(H - 1, Math.max(0, y)) * W + x]; for (let y = 0; y < H; y++) { a[y * W + x] = s / (2 * r + 1); s += b[Math.min(H - 1, y + r + 1) * W + x] - b[Math.max(0, y - r) * W + x]; } }
    }
    const n = rng(`mascara:${semilla}`), red = new Float32Array((w + 2) * (h + 2) * 4);
    for (let i = 0; i < red.length; i++) red[i] = n();
    const RW = w * 2 + 2, valor = (fx: number, fy: number) => { const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, v = (i: number, j: number) => red[(j * RW + i) % red.length]; return (v(x0, y0) * (1 - tx) + v(x0 + 1, y0) * tx) * (1 - ty) + (v(x0, y0 + 1) * (1 - tx) + v(x0 + 1, y0 + 1) * tx) * ty; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; a[i] += (valor(x / S * 2, y / S * 2) - .5) * .32; }
    return a;
}
function dibujarMascara(ctx: Ctx, campo: Float32Array, w: number, h: number, S: number, tam: number, umbral = .5, suavidad = .08) {
    const W = w * S, H = h * S, { c, ctx: m } = lienzo(W, H), img = m.createImageData(W, H);
    for (let i = 0; i < campo.length; i++) { const t = Math.min(1, Math.max(0, (campo[i] - umbral + suavidad) / (2 * suavidad))); img.data[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255); }
    m.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(c as CanvasImageSource, 0, 0, W, H, 0, 0, w * tam, h * tam);
}

// ---------- suelos ----------
function capaSuelo(ctx: Ctx, w: number, h: number, tam: number, suelo: SueloV4, es: (x: number, y: number) => boolean, semilla: string, encima?: (c: Ctx) => void) {
    const { c, ctx: t } = lienzo(w * tam, h * tam);
    if (ORGANICO.has(suelo)) dibujarMascara(t, campoMascara(w, h, 8, es, suelo === 'nube' ? 7 : suelo.startsWith('agua') ? 5 : 4, `${semilla}:${suelo}`), w, h, 8, tam, suelo === 'agua_profunda' ? .58 : .5, suelo === 'nube' ? .16 : .08);
    else { t.fillStyle = '#000'; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (es(x, y)) t.fillRect(x * tam, y * tam, tam, tam); }
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = patron(t, suelo, tam); t.fillRect(0, 0, w * tam, h * tam);
    encima?.(t);
    t.globalCompositeOperation = 'source-over';
    ctx.drawImage(c as CanvasImageSource, 0, 0);
}

// ---------- piezas ----------
function sombra(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, alfa = .35) { ctx.save(); ctx.fillStyle = `rgba(0,0,0,${alfa})`; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
function bola(ctx: Ctx, x: number, y: number, r: number, base: string, claro: string) { const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, claro); g.addColorStop(1, base); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function piedra(ctx: Ctx, cx: number, cy: number, r: number, semilla: string, base = '#77736c', claro = '#a39e94') {
    const n = rng(semilla), lados = 7, pts: [number, number][] = [];
    for (let i = 0; i < lados; i++) { const a = i / lados * Math.PI * 2, rr = r * (.75 + n() * .3); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .82]); }
    sombra(ctx, cx + r * .2, cy + r * .35, r * 1.02, r * .55);
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); g.addColorStop(0, claro); g.addColorStop(1, base);
    ctx.fillStyle = g; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = Math.max(1, r / 14); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(pts[3][0], pts[3][1]); ctx.lineTo(pts[4][0], pts[4][1]); ctx.lineTo(pts[5][0], pts[5][1]); ctx.stroke();
}

type Contexto = { e: EscenaV4; w: number; h: number; tam: number; semilla: string; techos: boolean; muros: Set<string>; vallas: Set<string> };
const MUROS_CONECTADOS = new Set<PiezaColocada['pieza']>(['muro', 'muralla', 'shoji', 'vitral', 'torre']);
const ACABADOS_CIUDAD: Record<CiudadRegional, { muro: [string, string, string]; techo: [string, string, string] }> = {
    ciudad_nevada: { muro: ['#dedede', '#7f8a93', '#455662'], techo: ['#527e91', '#486d88', '#637e8b'] },
    ciudad_desertica: { muro: ['#cfab7c', '#8d644a', '#674734'], techo: ['#bf8b64', '#a97857', '#c29b6f'] },
    puerto: { muro: ['#9da5a0', '#5d686a', '#383d42'], techo: ['#4f817b', '#636b85', '#875945'] },
    ciudad_subterranea: { muro: ['#7d8899', '#465563', '#2b343f'], techo: ['#526c83', '#676c84', '#457776'] },
    ciudad_infernal: { muro: ['#66535d', '#43323b', '#291d29'], techo: ['#54414e', '#634958', '#594552'] },
};
function acabado(bioma: BiomaV4) {
    return ACABADOS_CIUDAD[bioma as CiudadRegional];
}

function pinoNevado(ctx: Ctx, cx: number, cy: number, tam: number, variante: number, azar: () => number) {
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(tam, tam);
    sombra(ctx, .17, .24, .45, .24, .3);
    ctx.fillStyle = '#554640'; ctx.fillRect(-.045, -.05, .09, .41);
    for (let i = 0; i < 3; i++) {
        const y = .11 - i * .17, ancho = (.45 - i * .085) * (1 + variante * .035);
        const silueta: PuntoArte[] = [[0, y - .46], [ancho * .44, y - .19], [ancho, y + .17], [ancho * .46, y + .11], [0, y + .21], [-ancho * .52, y + .13], [-ancho, y + .17], [-ancho * .45, y - .17]];
        const verde = ctx.createLinearGradient(-ancho, y - .1, ancho, y + .15);
        verde.addColorStop(0, '#597d70'); verde.addColorStop(.55, '#31534d'); verde.addColorStop(1, '#1d373c');
        ctx.fillStyle = verde; trazar(ctx, silueta, true); ctx.fill();
        const nieve = ctx.createLinearGradient(-ancho * .8, y, ancho, y + .1);
        nieve.addColorStop(0, '#f2fafd'); nieve.addColorStop(.5, '#cbdee6'); nieve.addColorStop(1, '#7698a4');
        ctx.fillStyle = nieve;
        trazar(ctx, [[0, y - .43], [ancho * .38, y - .18], [ancho * .74, y + .03], [ancho * .31, y - .025], [ancho * .06, y + .07], [-ancho * .27, y + .025], [-ancho * .81, y + .065], [-ancho * .54, y - .13]], true); ctx.fill();
        ctx.strokeStyle = 'rgba(245,251,249,.6)'; ctx.lineWidth = .013;
        for (let j = 0; j < 4; j++) {
            const px = (azar() - .5) * ancho, py = y + (azar() - .25) * .05;
            trazar(ctx, [[px, py], [px + .028, py - .015]]); ctx.stroke();
        }
    }
    ctx.restore();
}

function vegetacionCalida(ctx: Ctx, cx: number, cy: number, tam: number, palmera: boolean, variante: number) {
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(tam, tam);
    sombra(ctx, .14, .22, .39, .22, .32);
    const inclinacion = variante === 1 ? -.085 : .085;
    if (palmera) {
        ctx.lineCap = 'round'; ctx.lineWidth = .085; ctx.strokeStyle = '#69472e';
        ctx.beginPath(); ctx.moveTo(.08, .32); ctx.quadraticCurveTo(-.15, .12, inclinacion, -.25); ctx.stroke();
        ctx.lineWidth = .019; ctx.strokeStyle = '#b88c54';
        ctx.beginPath(); ctx.moveTo(.063, .3); ctx.quadraticCurveTo(-.166, .12, inclinacion - .015, -.24); ctx.stroke();
        for (let j = 0; j < 8; j++) {
            const a = j * Math.PI / 4 + variante * .19, l = .36 + j % 3 * .071;
            ctx.save(); ctx.translate(inclinacion, -.25); ctx.rotate(a);
            ctx.fillStyle = ['#477953', '#659447', '#346448'][j % 3];
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(l * .48, -.14, l, .025);
            for (let k = 6; k >= 0; k--) ctx.lineTo(k * l / 6, k % 2 ? .065 : .028);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(217,208,120,.58)'; ctx.lineWidth = .009;
            ctx.beginPath(); ctx.moveTo(.018, 0); ctx.quadraticCurveTo(l * .48, -.077, l * .94, .005); ctx.stroke();
            ctx.restore();
        }
        bola(ctx, inclinacion - .04, -.22, .067, '#644027', '#bc8b46');
    } else {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = .1; ctx.strokeStyle = '#4f6c43';
        trazar(ctx, [[-.055, .17], [-.23, .05], [-.23, -.17]]); ctx.stroke();
        trazar(ctx, [[.055, .03], [.22, -.05], [.22, -.27]]); ctx.stroke();
        const g = ctx.createLinearGradient(-.12, 0, .12, 0);
        g.addColorStop(0, '#9cac63'); g.addColorStop(.5, '#668151'); g.addColorStop(1, '#344c39');
        ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-.125, -.43, .23, .74, .1); ctx.fill();
        ctx.strokeStyle = 'rgba(225,219,147,.66)'; ctx.lineWidth = .012;
        for (let y = -.29; y < .25; y += .085) {
            trazar(ctx, [[-.075, y + .018], [-.105, y], [-.131, y + .01]]); ctx.stroke();
            trazar(ctx, [[.04, y], [.072, y - .021]]); ctx.stroke();
        }
        if (variante === 2) bola(ctx, -.023, -.43, .062, '#ad5354', '#eeb671');
    }
    ctx.restore();
}

function agujaMineral(ctx: Ctx, x: number, y: number, ancho: number, alto: number, color: [string, string, string], sesgo: number) {
    ctx.fillStyle = color[0]; trazar(ctx, [[x - ancho, y], [x + sesgo, y - alto], [x + ancho, y + ancho * .25], [x, y + ancho * .4]], true); ctx.fill();
    ctx.fillStyle = color[1]; trazar(ctx, [[x - ancho, y], [x + sesgo, y - alto], [x - ancho * .18, y - alto * .35], [x, y + ancho * .4]], true); ctx.fill();
    ctx.strokeStyle = color[2]; ctx.lineWidth = ancho * .13; trazar(ctx, [[x + sesgo, y - alto], [x - ancho * .18, y - alto * .35], [x, y + ancho * .4]]); ctx.stroke();
}

function dibujarPieza(ctx: Ctx, p: PiezaColocada, k: Contexto) {
    const { tam } = k, x = p.x * tam, y = p.y * tam, cx = x + p.ancho * tam / 2, cy = y + p.alto * tam / 2, v = p.variante || 0, n = rng(`${k.semilla}:${p.id}`);
    switch (p.pieza) {
        case 'arbol': {
            const verdes = [['#2f4a22', '#5d8a3a'], ['#3a4f1f', '#6e8a35'], ['#4a4a22', '#8a7f3a']][v % 3], r = tam * .5;
            sombra(ctx, cx + tam * .14, cy + tam * .2, r * 1.05, r * .7, .4);
            for (let i = 0; i < 5; i++) { const a = n() * Math.PI * 2, d = r * .38; bola(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d - tam * .05, r * (.48 + n() * .14), verdes[0], verdes[1]); }
            bola(ctx, cx - tam * .04, cy - tam * .1, r * .55, verdes[0], verdes[1]);
            ctx.fillStyle = 'rgba(255,255,220,.08)'; ctx.beginPath(); ctx.arc(cx - r * .3, cy - r * .35, r * .3, 0, Math.PI * 2); ctx.fill();
            break;
        }
        case 'pino': {
            sombra(ctx, cx + tam * .14, cy + tam * .2, tam * .42, tam * .3, .4);
            for (let i = 0; i < 3; i++) {
                const r = tam * (.5 - i * .13), puntas = 8;
                ctx.fillStyle = ['#1f3a26', '#2a4c30', '#3b6340'][i]; ctx.beginPath();
                for (let j = 0; j <= puntas * 2; j++) { const a = j / (puntas * 2) * Math.PI * 2 + i * .3, rr = j % 2 ? r * .62 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy - tam * .04 * i + Math.sin(a) * rr); }
                ctx.fill();
            }
            break;
        }
        case 'pino_nevado': pinoNevado(ctx, cx, cy, tam, v % 3, n); break;
        case 'palmera':
        case 'cactus': vegetacionCalida(ctx, cx, cy, tam, p.pieza === 'palmera', v % 3); break;
        case 'coral': {
            ctx.save(); ctx.translate(cx, cy); ctx.scale(tam, tam);
            sombra(ctx, .04, .15, .38, .25, .28);
            const tonos = [['#e49880', '#813e64'], ['#c0a9c4', '#665b9c'], ['#cca774', '#867055']][v % 3];
            ctx.lineCap = 'round';
            for (let i = 0; i < 7; i++) {
                const a = -Math.PI * (.17 + i * .11), l = .25 + n() * .23, px = Math.cos(a) * l, py = .17 + Math.sin(a) * l;
                ctx.strokeStyle = tonos[1]; ctx.lineWidth = .048;
                ctx.beginPath(); ctx.moveTo(0, .21); ctx.quadraticCurveTo(px * .23, py * .35, px, py); ctx.stroke();
                ctx.strokeStyle = tonos[0]; ctx.lineWidth = .026;
                trazar(ctx, [[px * .6, py * .52 + .045], [px + .06, py + .07], [px + .1, py + .03]]); ctx.stroke();
                bola(ctx, px, py, .035, tonos[1], tonos[0]);
            }
            ctx.restore();
            break;
        }
        case 'estalagmita':
        case 'espolon': {
            const obsidiana = p.pieza === 'espolon';
            const color: [string, string, string] = obsidiana ? ['#2a222f', '#574250', '#c08678'] : ['#485356', '#7d8a84', '#b5c1ab'];
            sombra(ctx, cx + tam * .09, cy + tam * .21, tam * .41, tam * .25, .48);
            for (let i = -1; i <= 1; i++) agujaMineral(ctx, cx + i * tam * .22, cy + tam * (.13 + n() * .1), tam * .15, tam * (i === 0 ? .65 : .23 + n() * .25), color, tam * (n() - .5) * .23);
            break;
        }
        case 'obelisco': {
            const color: [string, string, string] = k.e.bioma === 'ciudad_infernal' ? ['#302430', '#624354', '#e08b65'] : ['#344655', '#697d87', '#9ed5ce'];
            sombra(ctx, cx + tam * .1, cy + tam * .2, tam * .39, tam * .27, .46);
            ctx.fillStyle = color[0]; ctx.fillRect(cx - tam * .33, cy + tam * .01, tam * .66, tam * .32);
            ctx.strokeStyle = color[1]; ctx.lineWidth = tam * .03; ctx.strokeRect(cx - tam * .28, cy + tam * .045, tam * .56, tam * .23);
            agujaMineral(ctx, cx, cy + tam * .13, tam * .23, tam * .76, color, -.03 * tam);
            ctx.strokeStyle = color[2]; ctx.lineWidth = tam * .02;
            trazar(ctx, [[cx - tam * .05, cy - tam * .21], [cx + tam * .04, cy - tam * .13], [cx - tam * .08, cy - tam * .04]]); ctx.stroke();
            break;
        }
        case 'runa': {
            const color = k.e.bioma === 'ciudad_infernal' ? '#f08b4f' : '#e5ba75';
            ctx.save(); ctx.translate(cx, cy); ctx.scale(tam, tam);
            ctx.fillStyle = '#363c3b'; ctx.strokeStyle = color; ctx.lineWidth = .018;
            ctx.beginPath(); ctx.arc(0, 0, .37, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 0, .28, 0, 2 * Math.PI); ctx.stroke();
            for (let i = 0; i < 8; i++) {
                ctx.rotate(Math.PI / 4); trazar(ctx, [[0, .29], [.026, .325], [0, .366], [-.026, .325]], true); ctx.stroke();
            }
            trazar(ctx, [[0, -.23], [.18, .11], [-.18, .11]], true); ctx.stroke();
            trazar(ctx, [[0, -.13], [0, .22]]); ctx.stroke();
            ctx.restore();
            break;
        }
        case 'noray': {
            ctx.save(); ctx.translate(cx, cy); ctx.scale(v % 2 ? -tam : tam, tam);
            sombra(ctx, .04, .12, .25, .13);
            ctx.fillStyle = '#362a22'; ctx.fillRect(-.21, -.17, .36, .38);
            ctx.strokeStyle = '#bba67e'; ctx.lineWidth = .034;
            for (let i = 0; i < 5; i++) {
                ctx.beginPath(); ctx.ellipse(-.11, .11, .11 + i * .043, .055 + i * .018, -.24, 0, 2 * Math.PI); ctx.stroke();
            }
            bola(ctx, -.045, -.074, .135, '#524231', '#b39165');
            ctx.strokeStyle = '#e3c38d'; ctx.lineWidth = .047;
            ctx.beginPath(); ctx.moveTo(.07, -.09); ctx.quadraticCurveTo(-.22, -.14, -.17, .18); ctx.quadraticCurveTo(.07, .29, .28, .16); ctx.stroke();
            ctx.restore();
            break;
        }
        case 'bote': {
            ctx.save(); ctx.translate(cx, cy); ctx.scale(tam, tam);
            ctx.rotate(.13);
            sombra(ctx, .1, .12, .34, .77, .28);
            const casco = ctx.createLinearGradient(-.32, 0, .33, .2);
            casco.addColorStop(0, '#e2b884'); casco.addColorStop(.49, '#795537'); casco.addColorStop(1, '#57372d');
            ctx.fillStyle = casco; ctx.strokeStyle = '#49352a'; ctx.lineWidth = .035;
            ctx.beginPath(); ctx.moveTo(0, -.92); ctx.bezierCurveTo(.4, -.59, .43, .46, .19, .78);
            ctx.quadraticCurveTo(0, .86, -.19, .78); ctx.bezierCurveTo(-.4, .49, -.43, -.55, 0, -.92);
            ctx.fill(); ctx.stroke();
            ctx.clip();
            ctx.fillStyle = '#674632'; ctx.beginPath(); ctx.ellipse(0, .015, .232, .68, 0, 0, 2 * Math.PI); ctx.fill();
            for (const dx of [-.15, -.045, .06, .15]) {
                ctx.strokeStyle = '#b6885c'; ctx.lineWidth = .017;
                trazar(ctx, [[dx * .5, -.58], [dx, -.19], [dx, .5], [dx * .8, .68]]); ctx.stroke();
            }
            for (const y of [-.29, .14, .53]) {
                ctx.fillStyle = '#3d2b23'; ctx.fillRect(-.22, y + .03, .44, .1);
                ctx.fillStyle = '#b78655'; ctx.fillRect(-.23, y, .46, .075);
            }
            ctx.strokeStyle = '#dcba86'; ctx.lineWidth = .028;
            trazar(ctx, [[-.155, -.44], [.11, .33]]); ctx.stroke();
            ctx.fillStyle = '#ba8c5f'; trazar(ctx, [[.086, .26], [.15, .25], [.2, .43], [.136, .46]], true); ctx.fill();
            ctx.restore();
            break;
        }
        case 'arbusto': {
            const tonos = [['#3c5a28', '#6f9645'], ['#4b5a26', '#82904a'], ['#3a5236', '#6a8f5e']][v % 3];
            sombra(ctx, cx + tam * .08, cy + tam * .14, tam * .36, tam * .22);
            for (let i = 0; i < 4; i++) bola(ctx, cx + (n() - .5) * tam * .36, cy + (n() - .5) * tam * .26, tam * (.2 + n() * .08), tonos[0], tonos[1]);
            if (v === 2) { ctx.fillStyle = '#c94b5b'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(cx + (n() - .5) * tam * .45, cy + (n() - .5) * tam * .35, tam * .03, 0, 7); ctx.fill(); } }
            break;
        }
        case 'roca': piedra(ctx, cx, cy, tam * (.24 + v * .04), `${k.semilla}:${p.id}`); break;
        case 'cubo': {
            sombra(ctx, cx + tam * .12, cy + tam * .18, tam * .46, tam * .3, .5);
            ctx.fillStyle = '#3a3650'; ctx.fillRect(x + tam * .1, y + tam * .3, tam * .8, tam * .62);
            ctx.fillStyle = '#7d7898'; ctx.fillRect(x + tam * .1, y + tam * .06, tam * .8, tam * .3);
            ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1; ctx.strokeRect(x + tam * .1, y + tam * .06, tam * .8, tam * .86);
            break;
        }
        case 'penasco': piedra(ctx, cx, cy, tam * .88, `${k.semilla}:${p.id}`, '#6b675f', '#99948a'); piedra(ctx, cx + tam * .45, cy + tam * .4, tam * .32, `${k.semilla}:${p.id}b`); break;
        case 'flores': {
            const color = ['#e8d36a', '#d9708a', '#b9a6ec'][v % 3];
            for (let i = 0; i < 9; i++) { const fx = x + tam * (.15 + n() * .7), fy = y + tam * (.15 + n() * .7); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(fx, fy, tam * .035, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(fx - tam * .01, fy - tam * .01, tam * .012, 0, 7); ctx.fill(); }
            break;
        }
        case 'columna': {
            sombra(ctx, cx + tam * .12, cy + tam * .16, tam * .34, tam * .22, .45);
            ctx.fillStyle = '#4a4741'; ctx.fillRect(x + tam * .16, y + tam * .16, tam * .68, tam * .68);
            bola(ctx, cx, cy, tam * .28, '#6d6960', '#b3ada0');
            ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, tam * .28, 0, 7); ctx.stroke();
            break;
        }
        case 'barril': {
            sombra(ctx, cx + tam * .08, cy + tam * .12, tam * .28, tam * .18);
            bola(ctx, cx, cy, tam * .26, '#6a4428', '#a3714a');
            ctx.strokeStyle = '#3a2c22'; ctx.lineWidth = tam * .035; for (const rr of [.17, .25]) { ctx.beginPath(); ctx.arc(cx, cy, tam * rr, 0, 7); ctx.stroke(); }
            break;
        }
        case 'caja': {
            const s = tam * (.56 + v * .04), ox = cx - s / 2, oy = cy - s / 2;
            sombra(ctx, cx + tam * .1, cy + tam * .14, s * .55, s * .35);
            ctx.fillStyle = '#8b6a43'; ctx.fillRect(ox, oy, s, s);
            ctx.strokeStyle = '#4e3a24'; ctx.lineWidth = tam * .04; ctx.strokeRect(ox, oy, s, s);
            ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + s, oy + s); ctx.moveTo(ox + s, oy); ctx.lineTo(ox, oy + s); ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(ox, oy, s, s * .12);
            break;
        }
        case 'cofre': {
            const ox = cx - tam * .3, oy = cy - tam * .2;
            sombra(ctx, cx + tam * .08, cy + tam * .16, tam * .32, tam * .16);
            ctx.fillStyle = '#7a4a26'; ctx.fillRect(ox, oy, tam * .6, tam * .42);
            ctx.fillStyle = '#9b6234'; ctx.fillRect(ox, oy, tam * .6, tam * .16);
            ctx.fillStyle = '#d6b14a'; ctx.fillRect(ox + tam * .08, oy, tam * .05, tam * .42); ctx.fillRect(ox + tam * .47, oy, tam * .05, tam * .42); ctx.fillRect(cx - tam * .04, oy + tam * .13, tam * .08, tam * .1);
            break;
        }
        case 'estatua': {
            sombra(ctx, cx + tam * .14, cy + tam * .2, tam * .34, tam * .22, .45);
            ctx.fillStyle = '#58554f'; ctx.fillRect(x + tam * .14, y + tam * .14, tam * .72, tam * .72);
            bola(ctx, cx, cy + tam * .04, tam * .22, '#8a867d', '#cfc9bc'); bola(ctx, cx, cy - tam * .18, tam * .11, '#8a867d', '#d8d2c4');
            break;
        }
        case 'fuente': {
            sombra(ctx, cx + tam * .12, cy + tam * .18, tam * .95, tam * .7);
            ctx.fillStyle = '#7d7a73'; ctx.beginPath(); ctx.arc(cx, cy, tam * .92, 0, 7); ctx.fill();
            const g = ctx.createRadialGradient(cx, cy, tam * .1, cx, cy, tam * .76); g.addColorStop(0, '#5fa2b4'); g.addColorStop(1, '#2c6073');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, tam * .74, 0, 7); ctx.fill();
            ctx.strokeStyle = 'rgba(200,235,240,.35)'; ctx.lineWidth = 1.5; for (const rr of [.3, .48]) { ctx.beginPath(); ctx.arc(cx, cy, tam * rr, 0, 7); ctx.stroke(); }
            bola(ctx, cx, cy, tam * .2, '#8f8b82', '#d5cfc2');
            break;
        }
        case 'pozo': {
            sombra(ctx, cx + tam * .1, cy + tam * .14, tam * .4, tam * .26);
            ctx.fillStyle = '#7b776f'; ctx.beginPath(); ctx.arc(cx, cy, tam * .38, 0, 7); ctx.fill();
            ctx.fillStyle = '#10232b'; ctx.beginPath(); ctx.arc(cx, cy, tam * .24, 0, 7); ctx.fill();
            ctx.strokeStyle = '#5c3f26'; ctx.lineWidth = tam * .06; ctx.beginPath(); ctx.moveTo(cx - tam * .42, cy); ctx.lineTo(cx + tam * .42, cy); ctx.stroke();
            break;
        }
        case 'escombros': for (let i = 0; i < 5; i++) piedra(ctx, x + tam * (.2 + n() * .6), y + tam * (.2 + n() * .6), tam * (.07 + n() * .07), `${k.semilla}:${p.id}:${i}`, '#5f5b55', '#8d877d'); break;
        case 'pinchos': {
            ctx.fillStyle = '#3d3a36'; ctx.fillRect(x + tam * .08, y + tam * .08, tam * .84, tam * .84);
            for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const px = x + tam * (.25 + i * .25), py = y + tam * (.25 + j * .25); ctx.fillStyle = '#aaa59b'; ctx.beginPath(); ctx.moveTo(px, py - tam * .09); ctx.lineTo(px + tam * .06, py + tam * .06); ctx.lineTo(px - tam * .06, py + tam * .06); ctx.fill(); }
            ctx.strokeStyle = '#8c2f28'; ctx.lineWidth = 2; ctx.strokeRect(x + tam * .08, y + tam * .08, tam * .84, tam * .84);
            break;
        }
        case 'puesto': {
            sombra(ctx, cx + tam * .12, cy + tam * .2, tam * .95, tam * .32);
            ctx.fillStyle = '#6b4a2c'; ctx.fillRect(x + tam * .1, y + tam * .45, tam * 1.8, tam * .4);
            const colores = [['#b8433a', '#e7dcc6'], ['#3e6aa1', '#e7dcc6'], ['#4f7a3b', '#e9d48a']][v % 3];
            for (let i = 0; i < 6; i++) { ctx.fillStyle = colores[i % 2]; ctx.fillRect(x + tam * (.05 + i * .315), y + tam * .08, tam * .315, tam * .42); }
            ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + tam * .05, y + tam * .44, tam * 1.9, tam * .06);
            break;
        }
        case 'farol': {
            sombra(ctx, cx + tam * .06, cy + tam * .1, tam * .14, tam * .08);
            ctx.fillStyle = '#2b2a2e'; ctx.fillRect(cx - tam * .04, cy - tam * .04, tam * .08, tam * .08);
            luz(ctx, cx, cy, tam * 1.2, 'rgba(255,196,110,.28)'); bola(ctx, cx, cy, tam * .1, '#e1a24a', '#fff1c2');
            break;
        }
        case 'antorcha': {
            const fy = y + tam * .82;
            ctx.fillStyle = '#3a2a1e'; ctx.fillRect(cx - tam * .035, fy - tam * .02, tam * .07, tam * .16);
            luz(ctx, cx, fy, tam * 1.6, 'rgba(255,150,60,.30)'); bola(ctx, cx, fy - tam * .03, tam * .08, '#e8622a', '#ffe29a');
            break;
        }
        case 'cristal': {
            const color = [['#6a4fc4', '#c9b8ff'], ['#2f8fa8', '#b6f2ff'], ['#a83f7a', '#ffc2e4']][v % 3];
            luz(ctx, cx, cy, tam * 1.1, ['rgba(160,130,255,.2)', 'rgba(90,210,240,.2)', 'rgba(240,120,190,.2)'][v % 3]);
            for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * .5, l = tam * (.3 + (i === 1 ? .15 : 0)); ctx.fillStyle = i === 1 ? color[1] : color[0]; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * l, cy + tam * .2 + Math.sin(a) * l); ctx.lineTo(cx + Math.cos(a + 1.4) * tam * .08, cy + tam * .2); ctx.lineTo(cx + Math.cos(a - 1.4) * tam * .08, cy + tam * .2); ctx.fill(); }
            break;
        }
        case 'muro':
        case 'muralla':
        case 'shoji':
        case 'vitral': {
            const estilo = esArquitecturaV4(k.e.bioma) ? ARQUITECTURA_V4[k.e.bioma].estilo : undefined;
            const colorOriginal: [string, string, string] = ['#77736b', '#55524c', '#3c3a36'];
            const colorPieza = p.pieza === 'muro' ? colorOriginal : MUROS_ARQUITECTURA[p.pieza === 'shoji' ? 'japones' : 'medieval'];
            const color = estilo ? MUROS_ARQUITECTURA[estilo] : acabado(k.e.bioma)?.muro ?? colorPieza;
            murete(ctx, p, k, k.muros, ...color, p.pieza === 'muralla' ? .68 : p.pieza === 'shoji' ? .36 : .5);
            if (p.pieza !== 'muro') {
                const vecino = (dx: number, dy: number) => k.muros.has(`${p.x + dx},${p.y + dy}`);
                const vertical = (vecino(0, 1) || vecino(0, -1)) && !(vecino(1, 0) || vecino(-1, 0));
                pintarMuroArquitectura(ctx, p, tam, estilo ?? 'medieval', vertical);
            }
            break;
        }
        case 'valla': {
            const conecta = (dx: number, dy: number) => k.vallas.has(`${p.x + dx},${p.y + dy}`);
            ctx.strokeStyle = '#5b3f27'; ctx.lineWidth = tam * .07; ctx.lineCap = 'round';
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (conecta(dx, dy)) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * tam / 2, cy + dy * tam / 2); ctx.stroke(); }
            if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => conecta(dx, dy))) { ctx.beginPath(); ctx.moveTo(x + tam * .1, cy); ctx.lineTo(x + tam * .9, cy); ctx.stroke(); }
            bola(ctx, cx, cy, tam * .07, '#4a321f', '#8a6440');
            break;
        }
        case 'tejado': break; // se dibujan por edificio en `tejados`
        default:
            dibujarPiezaArquitectura(ctx, p, tam, esArquitecturaV4(k.e.bioma) ? ARQUITECTURA_V4[k.e.bioma].estilo : 'medieval', k.techos, n);
    }
}
function luz(ctx: Ctx, x: number, y: number, r: number, color: string) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
/** Muro grueso 3/4: cara superior + cara frontal cuando no sigue hacia abajo. Se une a sus vecinos. */
function murete(ctx: Ctx, p: PiezaColocada, k: Contexto, red: Set<string>, arriba: string, frente: string, borde: string, grosor: number) {
    const { tam } = k, x = p.x * tam, y = p.y * tam, g = tam * grosor, m = (tam - g) / 2, cara = tam * .22;
    const hay = (dx: number, dy: number) => red.has(`${p.x + dx},${p.y + dy}`);
    const rects: [number, number, number, number][] = [[x + m, y + m, g, g]];
    if (hay(1, 0)) rects.push([x + m, y + m, tam - m, g]);
    if (hay(-1, 0)) rects.push([x, y + m, m + g, g]);
    if (hay(0, 1)) rects.push([x + m, y + m, g, tam - m]);
    if (hay(0, -1)) rects.push([x + m, y, g, m + g]);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; for (const [a, b, c, d] of rects) ctx.fillRect(a + tam * .08, b + tam * .1 + cara, c, d);
    if (!hay(0, 1)) { ctx.fillStyle = frente; ctx.fillRect(x + (hay(-1, 0) ? 0 : m), y + m + g - 1, (hay(-1, 0) ? m : 0) + g + (hay(1, 0) ? tam - m - g : 0), cara); ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let i = x + 3; i < x + tam; i += tam / 4) ctx.fillRect(i, y + m + g + cara * .45, 1.5, cara * .4); }
    ctx.fillStyle = arriba; for (const [a, b, c, d] of rects) ctx.fillRect(a, b - cara * .4, c, d);
    ctx.strokeStyle = borde; ctx.lineWidth = 1; for (const [a, b, c, d] of rects) ctx.strokeRect(a + .5, b - cara * .4 + .5, c - 1, d - 1);
}

type Cubierta = { x: number; y: number; w: number; h: number; tam: number; bioma: BiomaV4; variante: number; semilla: string };
function detallesTejado(ctx: Ctx, c: Cubierta) {
    const { x, y, w, h, tam, bioma, variante } = c, r = rng(c.semilla);
    if (bioma === 'ciudad_desertica') {
        const m = tam * .12;
        ctx.strokeStyle = '#76503c'; ctx.lineWidth = m * 1.6; ctx.strokeRect(x + m, y + m, w - 2 * m, h - 2 * m);
        ctx.strokeStyle = '#ebcaa0'; ctx.lineWidth = m * .45; ctx.strokeRect(x + m * .6, y + m * .6, w - m * 1.2, h - m * 1.2);
        ctx.fillStyle = '#785343'; ctx.fillRect(x + w * .24, y + h * .26, w * .52, h * .49);
        ctx.fillStyle = '#b28568'; ctx.fillRect(x + w * .27, y + h * .29, w * .46, h * .43);
        ctx.strokeStyle = '#937052'; ctx.lineWidth = tam * .035;
        for (let j = 1; j < 5; j++) {
            const py = y + h * (.31 + j * .075);
            trazar(ctx, [[x + w * .29, py], [x + w * .71, py]]); ctx.stroke();
        }
    } else if (bioma === 'ciudad_nevada') {
        const lento = .16 + r() * .14;
        const acumulacion = ctx.createLinearGradient(0, y + h * .56, 0, y + h);
        acumulacion.addColorStop(0, '#97b6c0'); acumulacion.addColorStop(1, '#e3eff1');
        ctx.fillStyle = acumulacion;
        ctx.beginPath(); ctx.moveTo(x, y + h);
        ctx.lineTo(x, y + h * (1 - lento));
        for (let px = x; px < x + w; px += tam * .42) {
            const u = (px - x) / w, py = y + h * (1 - lento - Math.sin(u * Math.PI) * .07);
            ctx.quadraticCurveTo(px + tam * .19, py + (r() - .6) * tam * .43, px + tam * .42, py);
        }
        ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
        const nieve = ctx.createLinearGradient(0, y, 0, y + h * .24);
        nieve.addColorStop(0, '#ebf5f5'); nieve.addColorStop(1, '#b2cdd6');
        ctx.fillStyle = nieve;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y);
        for (let px = x + w; px > x; px -= tam * .38) {
            const py = y + h * .11 + r() * tam * .19;
            ctx.quadraticCurveTo(px - tam * .17, py + tam * .12, px - tam * .38, py);
        }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e5f0ed';
        for (let i = 0; i < w / (tam * .18); i++) {
            const px = x + i * tam * .18, largo = (.07 + r() * .12) * tam;
            trazar(ctx, [[px, y + h - tam * .18], [px + tam * .12, y + h - tam * .12], [px + tam * .045, y + h - tam * .14 + largo]], true); ctx.fill();
        }
    } else if (bioma === 'puerto') {
        ctx.strokeStyle = ['#9bc0ae', '#a3b1c4', '#b98360'][variante]; ctx.globalAlpha = .65; ctx.lineWidth = tam * .035;
        for (let py = y + tam * .16; py < y + h; py += tam * .33) { trazar(ctx, [[x, py], [x + w, py]]); ctx.stroke(); }
        ctx.globalAlpha = 1;
    } else if (bioma === 'ciudad_subterranea') {
        for (let px = x + tam * .25; px < x + w - tam * .15; px += tam * .58) {
            ctx.fillStyle = '#344353'; ctx.fillRect(px, y + tam * .1, tam * .12, h - tam * .2);
            ctx.fillStyle = '#8296a6'; ctx.fillRect(px, y + tam * .1, tam * .053, h - tam * .2);
        }
        const cy = y + h * .49;
        luz(ctx, x + w * .5, cy, tam * .78, 'rgba(123,223,218,.42)');
        agujaMineral(ctx, x + w * .5, cy + tam * .19, tam * .13, tam * .42, ['#316570', '#a4e4df', '#e0fff4'], 0);
    } else if (bioma === 'ciudad_infernal') {
        ctx.fillStyle = '#291f2a'; ctx.fillRect(x + tam * .16, y + h * .42, w - tam * .32, h * .24);
        ctx.strokeStyle = '#9f5351'; ctx.lineWidth = tam * .055;
        trazar(ctx, [[x + tam * .18, y + h * .54], [x + w - tam * .18, y + h * .54]]); ctx.stroke();
        for (let px = x + tam * .12; px < x + w - tam * .13; px += tam * .39) {
            ctx.fillStyle = '#342733'; ctx.fillRect(px, y + tam * .06, tam * .2, tam * .22);
            ctx.fillStyle = '#8a656b'; ctx.fillRect(px, y + tam * .06, tam * .2, tam * .045);
            ctx.fillStyle = '#342733'; ctx.fillRect(px, y + h - tam * .255, tam * .2, tam * .2);
        }
        for (const px of [x + w * .25, x + w * .75]) {
            luz(ctx, px, y + h * .54, tam * .5, 'rgba(255,120,52,.45)');
            bola(ctx, px, y + h * .54, tam * .08, '#c94e2d', '#ffd692');
        }
    }
}

/** Tejados agrupados por edificio: dos aguas sobre el eje largo, con caballete, tejas y alero. */
function tejados(ctx: Ctx, k: Contexto) {
    const celdas = new Map<string, PiezaColocada>();
    for (const p of k.e.piezas) if (p.pieza === 'tejado') celdas.set(`${p.x},${p.y}`, p);
    const vistos = new Set<string>(), { tam } = k;
    for (const [k0, p0] of celdas) {
        if (vistos.has(k0)) continue;
        const grupo = [k0]; vistos.add(k0);
        for (let i = 0; i < grupo.length; i++) { const [x, y] = grupo[i].split(',').map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const kk = `${x + dx},${y + dy}`; if (celdas.has(kk) && !vistos.has(kk) && (celdas.get(kk)!.variante || 0) === (p0.variante || 0)) { vistos.add(kk); grupo.push(kk); } } }
        const xs = grupo.map(g => +g.split(',')[0]), ys = grupo.map(g => +g.split(',')[1]);
        const x0 = Math.min(...xs) * tam, y0 = Math.min(...ys) * tam, x1 = (Math.max(...xs) + 1) * tam, y1 = (Math.max(...ys) + 1) * tam, w = x1 - x0, h = y1 - y0;
        const variante = (p0.variante || 0) % 3;
        const rectangulos = grupo.map(c => c.split(',').map(Number));
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        for (const [x, y] of rectangulos) ctx.fillRect(x * tam + tam * .14, y * tam + tam * .2, tam, tam);
        ctx.save(); ctx.beginPath();
        for (const [x, y] of rectangulos) ctx.rect(x * tam - 1, y * tam - 1, tam + 2, tam + 2);
        ctx.clip();
        if (esArquitecturaV4(k.e.bioma)) {
            pintarCubiertaArquitectura(ctx, x0, y0, w, h, tam, ARQUITECTURA_V4[k.e.bioma].estilo, variante);
            ctx.restore();
            continue;
        }
        const regional = acabado(k.e.bioma)?.techo[variante];
        const [claro, oscuro] = regional ? [regional, mezclar(regional, '#222335', .36)] : [['#9b4a3a', '#6f3127'], ['#5d6470', '#3d434d'], ['#8a6a3c', '#5e4726']][variante];
        const horizontal = w >= h;
        const mitadA = horizontal ? [x0 - 2, y0 - 2, w + 4, h / 2 + 2] : [x0 - 2, y0 - 2, w / 2 + 2, h + 4], mitadB = horizontal ? [x0 - 2, y0 + h / 2, w + 4, h / 2 + 2] : [x0 + w / 2, y0 - 2, w / 2 + 2, h + 4];
        ctx.fillStyle = claro; ctx.fillRect(mitadA[0], mitadA[1], mitadA[2], mitadA[3]);
        ctx.fillStyle = oscuro; ctx.fillRect(mitadB[0], mitadB[1], mitadB[2], mitadB[3]);
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1;
        const paso = tam / 5;
        if (horizontal) { for (let yy = y0 + paso; yy < y1; yy += paso) { ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke(); for (let xx = x0 + ((yy - y0) / paso % 2) * paso / 2; xx < x1; xx += paso) { ctx.beginPath(); ctx.moveTo(xx, yy - paso); ctx.lineTo(xx, yy); ctx.stroke(); } } }
        else { for (let xx = x0 + paso; xx < x1; xx += paso) { ctx.beginPath(); ctx.moveTo(xx, y0); ctx.lineTo(xx, y1); ctx.stroke(); for (let yy = y0 + ((xx - x0) / paso % 2) * paso / 2; yy < y1; yy += paso) { ctx.beginPath(); ctx.moveTo(xx - paso, yy); ctx.lineTo(xx, yy); ctx.stroke(); } } }
        if (k.e.bioma !== 'ciudad_desertica') {
            ctx.strokeStyle = mezclar(claro, '#ffffff', .25); ctx.lineWidth = tam * .08;
            if (horizontal) trazar(ctx, [[x0 + tam * .2, y0 + h / 2], [x1 - tam * .2, y0 + h / 2]]);
            else trazar(ctx, [[x0 + w / 2, y0 + tam * .2], [x0 + w / 2, y1 - tam * .2]]);
            ctx.stroke();
        }
        detallesTejado(ctx, { x: x0, y: y0, w, h, tam, bioma: k.e.bioma, variante, semilla: `${k.semilla}:tejado:${k0}` });
        ctx.restore();
        ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2; ctx.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);
    }
}

/** Profundidad: frente de roca en mazmorras/cavernas y caras laterales de plataformas sobre el abismo. */
function relieve(ctx: Ctx, k: Contexto) {
    const { e, w, h, tam } = k, s = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h ? undefined : e.suelos[`${x},${y}`] || e.sueloBase;
    const bloquea = (x: number, y: number) => { const v = s(x, y); return !v || SUELO_INFO[v].rol === 'muro'; };
    const r = rng(`${k.semilla}:relieve`);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const aqui = s(x, y)!, px = x * tam, py = y * tam;
        if (aqui === 'roca' && !bloquea(x, y + 1)) {
            // Pared frontal de ladrillo de piedra que da a la sala.
            const alto = tam * .42, top = py + tam - alto;
            ctx.fillStyle = '#4b4640'; ctx.fillRect(px, top, tam, alto);
            ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1;
            for (let fila = 0; fila < 3; fila++) { const fy = top + fila * alto / 3; ctx.beginPath(); ctx.moveTo(px, fy); ctx.lineTo(px + tam, fy); ctx.stroke(); for (let bx = px + (fila % 2 ? tam / 6 : 0); bx < px + tam; bx += tam / 3) { ctx.beginPath(); ctx.moveTo(bx, fy); ctx.lineTo(bx, fy + alto / 3); ctx.stroke(); } }
            ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(px, top, tam, 2);
            for (let i = 0; i < 9; i++) {
                const rx = px + r() * tam, ry = top + r() * alto;
                ctx.fillStyle = i % 2 ? 'rgba(176,153,120,.18)' : 'rgba(20,19,23,.32)';
                ctx.fillRect(rx, ry, (r() * .08 + .012) * tam, Math.max(1, tam * .025));
            }
            // Sombra proyectada sobre el suelo de la sala.
            const g = ctx.createLinearGradient(0, py + tam, 0, py + tam * 1.45); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(px, py + tam, tam, tam * .45);
        } else if (aqui === 'roca' && !bloquea(x, y - 1)) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(px, py, tam, tam * .1); }
        if (aqui === 'roca') { for (const [dx, bordeX] of [[-1, 0], [1, tam - 3]]) if (!bloquea(x + dx, y)) { ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(px + bordeX, py, 3, tam); } }
        if (aqui === 'bloque' && s(x, y + 1) === 'abismo') {
            const alto = tam * (.55 + r() * .25), g = ctx.createLinearGradient(0, py + tam, 0, py + tam + alto); g.addColorStop(0, '#3a3650'); g.addColorStop(1, 'rgba(18,15,28,0)');
            ctx.fillStyle = g; ctx.fillRect(px, py + tam, tam, alto);
            ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(px + tam - 1, py + tam, 1, alto);
        }
        if (aqui === 'abismo') for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0]]) if (s(x + dx, y + dy) === 'bloque' && dy !== -1) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(dx < 0 ? px : px + tam - 4, py, 4, tam); }
        if (aqui === 'muelle') {
            if (s(x, y + 1)?.startsWith('agua')) {
                ctx.fillStyle = '#5b3f2f'; ctx.fillRect(px, py + tam * .94, tam, tam * .12);
                ctx.fillStyle = '#2d2f2c'; ctx.fillRect(px + tam * .08, py + tam, tam * .13, tam * .21);
                ctx.fillRect(px + tam * .78, py + tam, tam * .13, tam * .21);
            }
            for (const dx of [-1, 1]) if (s(x + dx, y)?.startsWith('agua')) {
                const borde = dx < 0 ? px : px + tam * .91;
                ctx.fillStyle = '#503629'; ctx.fillRect(borde, py, tam * .09, tam);
                ctx.fillStyle = '#b18e5c'; ctx.fillRect(borde, py, tam * .027, tam);
            }
        }
    }
}

/** Espuma, arenas mojadas y orillas incandescentes a partir de la misma máscara que el terreno. */
function bordeLiquido(ctx: Ctx, w: number, h: number, tam: number, es: (x: number, y: number) => boolean, semilla: string, lava: boolean) {
    const S = 8, W = w * S, H = h * S, mascara = campoMascara(w, h, S, es, lava ? 4 : 5, semilla);
    const { c, ctx: t } = lienzo(W, H), img = t.createImageData(W, H), r = rng(semilla);
    for (let i = 0; i < mascara.length; i++) {
        const d = mascara[i], imgIdx = i * 4;
        if (d < .18 || d > .91) continue;
        const grano = r(), pico = (centro: number, ancho: number) => Math.max(0, 1 - Math.abs(d - centro) / ancho);
        const orilla = pico(.51, .12), eco = pico(.76 + grano * .04, .09), bordeOscuro = pico(.30, .12);
        const brillo = (orilla * .8 + eco * .27) * (.44 + grano * .56);
        const oscuro = bordeOscuro > brillo;
        img.data[imgIdx] = oscuro ? 41 : lava ? 255 : 218;
        img.data[imgIdx + 1] = oscuro ? 32 : lava ? 178 : 251;
        img.data[imgIdx + 2] = oscuro ? 35 : lava ? 64 : 237;
        img.data[imgIdx + 3] = Math.round((oscuro ? bordeOscuro * .63 : brillo) * 255);
    }
    t.putImageData(img, 0, 0);
    ctx.drawImage(c as CanvasImageSource, 0, 0, w * tam, h * tam);
}

/** Dibuja la escena completa. `techos=false` oculta los tejados (para ver el interior). */
export function dibujarEscenaV4(ctx: Ctx, mapa: MapaCombate, tam: number, techos = true) {
    const e = mapa.procedural?.escena;
    if (!e) return;
    const w = mapa.columnas, h = mapa.filas, semilla = mapa.procedural!.semilla;
    const s = (x: number, y: number) => e.suelos[`${x},${y}`] || e.sueloBase;
    ctx.save();
    ctx.fillStyle = patron(ctx, e.sueloBase, tam); ctx.fillRect(0, 0, w * tam, h * tam);
    const presentes = new Set<SueloV4>(Object.values(e.suelos));
    for (const suelo of ORDEN) {
        if (suelo === 'adoquin') {
            if (presentes.has('agua') || presentes.has('agua_profunda') || e.sueloBase.startsWith('agua'))
                bordeLiquido(ctx, w, h, tam, (x, y) => s(x, y).startsWith('agua'), `${semilla}:espuma`, false);
            if (presentes.has('lava') || e.sueloBase === 'lava')
                bordeLiquido(ctx, w, h, tam, (x, y) => s(x, y) === 'lava', `${semilla}:ascuas`, true);
        }
        if (!presentes.has(suelo) || suelo === e.sueloBase) continue;
        if (suelo === 'nube') // sombra de las nubes sobre el cielo
            { ctx.save(); ctx.globalAlpha = .35; ctx.translate(tam * .3, tam * .45); capaSuelo(ctx, w, h, tam, 'nube', (x, y) => s(x, y) === 'nube', semilla, t => { t.fillStyle = 'rgba(50,90,140,.75)'; t.fillRect(0, 0, w * tam, h * tam); }); ctx.restore(); }
        if (suelo === 'agua') // orilla húmeda bajo el agua
            capaSuelo(ctx, w, h, tam, 'tierra', (x, y) => s(x, y).startsWith('agua'), `${semilla}:orilla`, t => { t.fillStyle = 'rgba(40,30,20,.45)'; t.fillRect(0, 0, w * tam, h * tam); });
        // Las aguas profundas se pintan sobre el agua; el agua cubre también el hueco de las profundas.
        const es = suelo === 'agua' && e.sueloBase !== 'agua_profunda' ? (x: number, y: number) => s(x, y).startsWith('agua') : (x: number, y: number) => s(x, y) === suelo;
        capaSuelo(ctx, w, h, tam, suelo, es, semilla);
    }
    const k: Contexto = { e, w, h, tam, semilla, techos, muros: new Set(), vallas: new Set() };
    for (const p of e.piezas) for (const c of huellaPieza(p)) { if (MUROS_CONECTADOS.has(p.pieza)) k.muros.add(c); if (p.pieza === 'valla') k.vallas.add(c); }
    relieve(ctx, k);
    for (const p of e.piezas) {
        if (p.pieza !== 'vitral') continue;
        const x = (p.x + .5) * tam, y = (p.y + .8) * tam;
        const g = ctx.createLinearGradient(x, y, x + tam * .8, y + tam * 2.25);
        g.addColorStop(0, p.x % 3 === 0 ? 'rgba(219,158,211,.35)' : 'rgba(153,243,221,.35)');
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        trazar(ctx, [[x - tam * .18, y], [x + tam * .17, y], [x + tam * 1.35, y + tam * 2.25], [x + tam * .41, y + tam * 2.25]], true);
        ctx.fill();
    }
    // Piezas por filas (las de abajo tapan a las de arriba), con los muros antes que la decoración de su fila.
    const orden = [...e.piezas].filter(p => PIEZAS_V4[p.pieza].capa === 'objetos').sort((a, b) => (a.y + a.alto) - (b.y + b.alto) || (a.pieza === 'muro' ? -1 : 0) - (b.pieza === 'muro' ? -1 : 0) || a.x - b.x);
    for (const p of orden) dibujarPieza(ctx, p, k);
    if (techos) tejados(ctx, k);
    ambiente(ctx, e.bioma, w, h, tam, k);
    ctx.restore();
}

function ambiente(ctx: Ctx, bioma: BiomaV4, w: number, h: number, tam: number, k: Contexto) {
    const W = w * tam, H = h * tam;
    if (bioma === 'mazmorra' || bioma === 'caverna' || bioma === 'ciudad_subterranea') {
        // Penumbra con huecos de luz alrededor de antorchas.
        const { c, ctx: o } = lienzo(W, H);
        o.fillStyle = bioma === 'mazmorra' ? 'rgba(6,5,10,.32)' : 'rgba(6,5,15,.22)'; o.fillRect(0, 0, W, H);
        o.globalCompositeOperation = 'destination-out';
        for (const p of k.e.piezas) if (p.pieza === 'antorcha' || p.pieza === 'cristal') { const x = (p.x + .5) * tam, y = (p.y + 1) * tam, g = o.createRadialGradient(x, y, 0, x, y, tam * 2.6); g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(x - tam * 3, y - tam * 3, tam * 6, tam * 6); }
        ctx.drawImage(c as CanvasImageSource, 0, 0);
    }
    if (bioma === 'vacio' || bioma === 'fortaleza_arcana') { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .2, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(120,100,200,0)'); g.addColorStop(1, 'rgba(40,20,80,.35)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (bioma === 'cielo') { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); return; }
    // Viñeta suave común: une el mapa con el marco del tablero.
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .78);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    if (bioma === 'pradera' || bioma === 'ciudad') { ctx.fillStyle = 'rgba(255,214,150,.05)'; ctx.fillRect(0, 0, W, H); }
    if (bioma === 'nieve' || bioma === 'ciudad_nevada' || bioma === 'desierto' || bioma === 'ciudad_desertica') {
        const helado = bioma === 'nieve' || bioma === 'ciudad_nevada';
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, helado ? 'rgba(221,247,255,.19)' : 'rgba(255,205,126,.18)');
        g.addColorStop(1, 'transparent'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
}

/** Miniatura de una pieza para la paleta del editor. */
export function dibujarMuestraPieza(ctx: Ctx, pieza: PiezaColocada['pieza'], tam: number, variante = 0, bioma: BiomaV4 = 'pradera') {
    const info = PIEZAS_V4[pieza], escala = tam / Math.max(info.ancho, info.alto);
    const e: EscenaV4 = { bioma, sueloBase: 'hierba', suelos: {}, piezas: [] };
    const p: PiezaColocada = { id: 'muestra', pieza, x: 0, y: 0, ancho: info.ancho, alto: info.alto, variante };
    if (pieza === 'tejado') { tejados(ctx, { e: { ...e, piezas: [p] }, w: 1, h: 1, tam: escala, techos: true, semilla: 'muestra', muros: new Set(), vallas: new Set() }); return; }
    dibujarPieza(ctx, p, { e, w: info.ancho, h: info.alto, tam: escala, techos: true, semilla: 'muestra', muros: new Set(), vallas: new Set() });
}
/** Muestra de un suelo para la paleta del editor. */
export function dibujarMuestraSuelo(ctx: Ctx, suelo: SueloV4, tam: number) { ctx.fillStyle = patron(ctx, suelo, tam); ctx.fillRect(0, 0, tam, tam); }

/**
 * Dibuja un piso del tablero. Cielo: el suelo visto desde arriba, con bruma y nubes encima.
 * Subsuelo: la caverna. Agua: el suelo con todo lo que no es agua en penumbra.
 */
export function dibujarPisoV4(ctx: Ctx, mapa: MapaCombate, piso: 'suelo' | 'aire' | 'subsuelo' | 'agua' | 'plano', tam: number, techos = true) {
    const w = mapa.columnas, h = mapa.filas, semilla = mapa.procedural?.semilla || 'pisos';
    if (piso === 'subsuelo' && mapa.pisos?.subsuelo?.escena && mapa.procedural) {
        dibujarEscenaV4(ctx, { ...mapa, procedural: { ...mapa.procedural, escena: mapa.pisos.subsuelo.escena as EscenaV4 } }, tam, false);
        return;
    }
    dibujarEscenaV4(ctx, mapa, tam, piso === 'aire' ? true : techos);
    if (piso === 'aire') {
        ctx.fillStyle = 'rgba(176,210,240,.38)'; ctx.fillRect(0, 0, w * tam, h * tam);
        const ciegas = mapa.pisos?.aire?.ciegas || {}, es = (x: number, y: number) => !!ciegas[`${x},${y}`];
        ctx.save(); ctx.globalAlpha = .3; ctx.translate(tam * .3, tam * .45); capaSuelo(ctx, w, h, tam, 'nube', es, semilla, t => { t.fillStyle = 'rgba(30,50,80,.8)'; t.fillRect(0, 0, w * tam, h * tam); }); ctx.restore();
        ctx.save(); ctx.globalAlpha = .92; capaSuelo(ctx, w, h, tam, 'nube', es, semilla); ctx.restore();
    } else if (piso === 'agua') {
        const agua = mapa.pisos?.agua?.celdas || {};
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { ctx.fillStyle = agua[`${x},${y}`] === 'muro' ? 'rgba(4,10,18,.62)' : 'rgba(40,120,170,.25)'; ctx.fillRect(x * tam, y * tam, tam, tam); }
    }
}
