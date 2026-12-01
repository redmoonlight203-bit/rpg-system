/**
 * Pintor de escenarios v4. Dibuja la escena (`mapas-v4.ts`) con texturas generadas por código:
 * una paleta común por bioma, bordes orgánicos fundidos entre suelos naturales y bordes rectos en
 * los artificiales, profundidad 3/4 en muros y plataformas, sombras y luz ambiental.
 *
 * Todo es determinista (misma escena → misma imagen) y no descarga ningún recurso.
 */
import type { MapaCombate } from './combate';
import { azarEstable } from './mapas-topologia';
import { PIEZAS_V4, SUELO_INFO, huellaPieza, type BiomaV4, type EscenaV4, type PiezaColocada, type SueloV4 } from './mapas-v4';

type Ctx = CanvasRenderingContext2D;
type Tono = { base: string; oscuro: string; claro: string; extra: string };

/** Paleta por bioma: todos los suelos de un bioma comparten temperatura y saturación. */
const PALETA: Record<SueloV4, Tono> = {
    hierba: { base: '#4f6b34', oscuro: '#3c5427', claro: '#6b8a45', extra: '#87a55a' },
    hierba_alta: { base: '#425c2b', oscuro: '#30451f', claro: '#5e7d3b', extra: '#7a9a4c' },
    tierra: { base: '#7a6044', oscuro: '#5f4933', claro: '#937655', extra: '#a88b66' },
    camino: { base: '#9a8159', oscuro: '#7c6646', claro: '#b39a70', extra: '#c4ae86' },
    arena: { base: '#c2ad7f', oscuro: '#a8936a', claro: '#d6c497', extra: '#e3d4ab' },
    agua: { base: '#3e7a8c', oscuro: '#2f6273', claro: '#5d9bab', extra: '#a9d4dc' },
    agua_profunda: { base: '#24546a', oscuro: '#1a4052', claro: '#3a6f86', extra: '#8bbccc' },
    adoquin: { base: '#6f6e6c', oscuro: '#4a4947', claro: '#8c8a86', extra: '#a19e98' },
    losa: { base: '#6e6a62', oscuro: '#4a4741', claro: '#88837a', extra: '#9c968b' },
    madera: { base: '#7d5937', oscuro: '#5c4027', claro: '#966d45', extra: '#a87d52' },
    roca: { base: '#2e2b29', oscuro: '#1f1d1c', claro: '#423e3a', extra: '#575049' },
    bloque: { base: '#6a6777', oscuro: '#4b4858', claro: '#878499', extra: '#a09cb2' },
    abismo: { base: '#120f1c', oscuro: '#08070e', claro: '#1e1a2e', extra: '#6f65a8' },
    nube: { base: '#eef3f8', oscuro: '#d3dde8', claro: '#ffffff', extra: '#f7fafc' },
    cielo: { base: '#8dbde6', oscuro: '#79abd8', claro: '#a9cff0', extra: '#cfe5f7' },
};
/** Suelos naturales: bordes orgánicos. El resto es obra humana y se dibuja recto. */
const ORGANICO = new Set<SueloV4>(['hierba', 'hierba_alta', 'tierra', 'camino', 'arena', 'agua', 'agua_profunda', 'nube']);
/** Orden de pintado (de abajo arriba). */
const ORDEN: SueloV4[] = ['cielo', 'abismo', 'roca', 'hierba', 'hierba_alta', 'tierra', 'arena', 'camino', 'agua', 'agua_profunda', 'adoquin', 'losa', 'madera', 'bloque', 'nube'];

// ---------- utilidades ----------
const rng = (s: string) => azarEstable(s);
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
    if (suelo === 'hierba' || suelo === 'hierba_alta') {
        manchas(26, [col.oscuro, col.claro], .6, 1.6, .45);
        briznas(suelo === 'hierba' ? 420 : 900, [col.oscuro, col.claro, col.extra], suelo === 'hierba' ? 9 : 16);
    } else if (suelo === 'tierra' || suelo === 'camino' || suelo === 'arena') {
        manchas(22, [col.oscuro, col.claro], .5, 1.4, .5);
        puntos(suelo === 'arena' ? 500 : 160, [col.oscuro, col.claro, col.extra], suelo === 'arena' ? 1.5 : 3.5, .8);
        if (suelo === 'camino') puntos(40, ['#6b5a44', '#bcae94'], 5, .9);
    } else if (suelo === 'agua' || suelo === 'agua_profunda') {
        manchas(18, [col.oscuro, col.claro], .8, 1.8, .55);
        t.strokeStyle = col.extra; t.lineWidth = Math.max(1, tam / 32); t.lineCap = 'round';
        for (let i = 0; i < 46; i++) { const x = r() * lado, y = r() * lado, l = (.2 + r() * .35) * tam; t.globalAlpha = .18 + r() * .25; envolver(lado, (dx, dy) => { t.beginPath(); t.moveTo(x + dx, y + dy); t.quadraticCurveTo(x + dx + l / 2, y + dy - tam * .05, x + dx + l, y + dy); t.stroke(); }); }
        t.globalAlpha = 1;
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
    } else if (suelo === 'madera') {
        const tabla = tam / 4;
        for (let y = 0; y < lado; y += tabla) {
            const tono = mezclar(col.base, r() < .5 ? col.claro : col.oscuro, r() * .5); t.fillStyle = tono; t.fillRect(0, y, lado, tabla);
            t.fillStyle = 'rgba(0,0,0,.35)'; t.fillRect(0, y + tabla - 1.5, lado, 1.5);
            let x = r() * tam; while (x < lado) { t.fillRect(x, y, 1.5, tabla); x += tam * (1 + r() * 1.5); }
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

type Contexto = { e: EscenaV4; w: number; h: number; tam: number; semilla: string; muros: Set<string>; vallas: Set<string> };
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
        case 'muro': murete(ctx, p, k, k.muros, '#77736b', '#55524c', '#3c3a36', .5); break;
        case 'valla': {
            const conecta = (dx: number, dy: number) => k.vallas.has(`${p.x + dx},${p.y + dy}`);
            ctx.strokeStyle = '#5b3f27'; ctx.lineWidth = tam * .07; ctx.lineCap = 'round';
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (conecta(dx, dy)) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * tam / 2, cy + dy * tam / 2); ctx.stroke(); }
            if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => conecta(dx, dy))) { ctx.beginPath(); ctx.moveTo(x + tam * .1, cy); ctx.lineTo(x + tam * .9, cy); ctx.stroke(); }
            bola(ctx, cx, cy, tam * .07, '#4a321f', '#8a6440');
            break;
        }
        case 'tejado': break; // se dibujan por edificio en `tejados`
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
        const [claro, oscuro] = [['#9b4a3a', '#6f3127'], ['#5d6470', '#3d434d'], ['#8a6a3c', '#5e4726']][(p0.variante || 0) % 3];
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x0 + tam * .14, y0 + tam * .2, w, h);
        const horizontal = w >= h;
        ctx.save(); ctx.beginPath(); ctx.rect(x0 - 2, y0 - 2, w + 4, h + 4); ctx.clip();
        const mitadA = horizontal ? [x0 - 2, y0 - 2, w + 4, h / 2 + 2] : [x0 - 2, y0 - 2, w / 2 + 2, h + 4], mitadB = horizontal ? [x0 - 2, y0 + h / 2, w + 4, h / 2 + 2] : [x0 + w / 2, y0 - 2, w / 2 + 2, h + 4];
        ctx.fillStyle = claro; ctx.fillRect(mitadA[0], mitadA[1], mitadA[2], mitadA[3]);
        ctx.fillStyle = oscuro; ctx.fillRect(mitadB[0], mitadB[1], mitadB[2], mitadB[3]);
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1;
        const paso = tam / 5;
        if (horizontal) { for (let yy = y0 + paso; yy < y1; yy += paso) { ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke(); for (let xx = x0 + ((yy - y0) / paso % 2) * paso / 2; xx < x1; xx += paso) { ctx.beginPath(); ctx.moveTo(xx, yy - paso); ctx.lineTo(xx, yy); ctx.stroke(); } } }
        else { for (let xx = x0 + paso; xx < x1; xx += paso) { ctx.beginPath(); ctx.moveTo(xx, y0); ctx.lineTo(xx, y1); ctx.stroke(); for (let yy = y0 + ((xx - x0) / paso % 2) * paso / 2; yy < y1; yy += paso) { ctx.beginPath(); ctx.moveTo(xx - paso, yy); ctx.lineTo(xx, yy); ctx.stroke(); } } }
        ctx.restore();
        ctx.strokeStyle = mezclar(claro, '#ffffff', .25); ctx.lineWidth = tam * .08;
        ctx.beginPath(); if (horizontal) { ctx.moveTo(x0 + tam * .2, y0 + h / 2); ctx.lineTo(x1 - tam * .2, y0 + h / 2); } else { ctx.moveTo(x0 + w / 2, y0 + tam * .2); ctx.lineTo(x0 + w / 2, y1 - tam * .2); } ctx.stroke();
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
    }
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
        if (!presentes.has(suelo) || suelo === e.sueloBase) continue;
        if (suelo === 'nube') // sombra de las nubes sobre el cielo
            { ctx.save(); ctx.globalAlpha = .35; ctx.translate(tam * .3, tam * .45); capaSuelo(ctx, w, h, tam, 'nube', (x, y) => s(x, y) === 'nube', semilla, t => { t.fillStyle = 'rgba(50,90,140,.75)'; t.fillRect(0, 0, w * tam, h * tam); }); ctx.restore(); }
        if (suelo === 'agua') // orilla húmeda bajo el agua
            capaSuelo(ctx, w, h, tam, 'tierra', (x, y) => s(x, y).startsWith('agua'), `${semilla}:orilla`, t => { t.fillStyle = 'rgba(40,30,20,.45)'; t.fillRect(0, 0, w * tam, h * tam); });
        // Las aguas profundas se pintan sobre el agua; el agua cubre también el hueco de las profundas.
        const es = suelo === 'agua' ? (x: number, y: number) => s(x, y).startsWith('agua') : (x: number, y: number) => s(x, y) === suelo;
        capaSuelo(ctx, w, h, tam, suelo, es, semilla);
    }
    const k: Contexto = { e, w, h, tam, semilla, muros: new Set(), vallas: new Set() };
    for (const p of e.piezas) for (const c of huellaPieza(p)) { if (p.pieza === 'muro') k.muros.add(c); if (p.pieza === 'valla') k.vallas.add(c); }
    relieve(ctx, k);
    // Piezas por filas (las de abajo tapan a las de arriba), con los muros antes que la decoración de su fila.
    const orden = [...e.piezas].filter(p => PIEZAS_V4[p.pieza].capa === 'objetos').sort((a, b) => (a.y + a.alto) - (b.y + b.alto) || (a.pieza === 'muro' ? -1 : 0) - (b.pieza === 'muro' ? -1 : 0) || a.x - b.x);
    for (const p of orden) dibujarPieza(ctx, p, k);
    if (techos) tejados(ctx, k);
    ambiente(ctx, e.bioma, w, h, tam, k);
    ctx.restore();
}

function ambiente(ctx: Ctx, bioma: BiomaV4, w: number, h: number, tam: number, k: Contexto) {
    const W = w * tam, H = h * tam;
    if (bioma === 'mazmorra' || bioma === 'caverna') {
        // Penumbra con huecos de luz alrededor de antorchas.
        const { c, ctx: o } = lienzo(W, H);
        o.fillStyle = bioma === 'caverna' ? 'rgba(6,5,10,.18)' : 'rgba(6,5,10,.32)'; o.fillRect(0, 0, W, H);
        o.globalCompositeOperation = 'destination-out';
        for (const p of k.e.piezas) if (p.pieza === 'antorcha' || p.pieza === 'cristal') { const x = (p.x + .5) * tam, y = (p.y + 1) * tam, g = o.createRadialGradient(x, y, 0, x, y, tam * 2.6); g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(x - tam * 3, y - tam * 3, tam * 6, tam * 6); }
        ctx.drawImage(c as CanvasImageSource, 0, 0);
    }
    if (bioma === 'vacio') { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .2, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(120,100,200,0)'); g.addColorStop(1, 'rgba(40,20,80,.35)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (bioma === 'cielo') { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); return; }
    // Viñeta suave común: une el mapa con el marco del tablero.
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .78);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    if (bioma === 'pradera' || bioma === 'ciudad') { ctx.fillStyle = 'rgba(255,214,150,.05)'; ctx.fillRect(0, 0, W, H); }
}

/** Miniatura de una pieza para la paleta del editor. */
export function dibujarMuestraPieza(ctx: Ctx, pieza: PiezaColocada['pieza'], tam: number, variante = 0) {
    const info = PIEZAS_V4[pieza], escala = tam / Math.max(info.ancho, info.alto);
    const e: EscenaV4 = { bioma: 'pradera', sueloBase: 'hierba', suelos: {}, piezas: [] };
    const p: PiezaColocada = { id: 'muestra', pieza, x: 0, y: 0, ancho: info.ancho, alto: info.alto, variante };
    if (pieza === 'tejado') { tejados(ctx, { e: { ...e, piezas: [p] }, w: 1, h: 1, tam: escala, semilla: 'muestra', muros: new Set(), vallas: new Set() }); return; }
    dibujarPieza(ctx, p, { e, w: info.ancho, h: info.alto, tam: escala, semilla: 'muestra', muros: new Set(), vallas: new Set() });
}
/** Muestra de un suelo para la paleta del editor. */
export function dibujarMuestraSuelo(ctx: Ctx, suelo: SueloV4, tam: number) { ctx.fillStyle = patron(ctx, suelo, 64); ctx.fillRect(0, 0, tam, tam); }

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
