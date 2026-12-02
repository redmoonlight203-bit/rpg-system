import type { EstiloArquitectura } from './mapas-arquitectura';
import type { PiezaColocada, SueloV4 } from './mapas-v4';

type Ctx = CanvasRenderingContext2D;
type Punto = [number, number];
type Tono = { base: string; oscuro: string; claro: string; extra: string };

export const SUELOS_ARQUITECTURA = {
    tatami: { base: '#a2a36e', oscuro: '#5d684e', claro: '#c3bb7e', extra: '#e3d7a4' },
    grava_zen: { base: '#aaa596', oscuro: '#777d77', claro: '#c5bca8', extra: '#e8e1c9' },
    parquet: { base: '#815239', oscuro: '#47332e', claro: '#ac7955', extra: '#d29a6c' },
    alfombra: { base: '#813f4a', oscuro: '#4a263c', claro: '#a64d57', extra: '#d5ac67' },
    marmol: { base: '#9ba6b4', oscuro: '#566679', claro: '#c0cbd0', extra: '#e9ecdf' },
    sillar: { base: '#777c7f', oscuro: '#3e4651', claro: '#9ca4a4', extra: '#d2c6ac' },
} as const satisfies Partial<Record<SueloV4, Tono>>;

export const MUROS_ARQUITECTURA: Record<EstiloArquitectura, [string, string, string]> = {
    japones: ['#e2cba6', '#947662', '#483a3d'],
    medieval: ['#8d9698', '#505a64', '#303943'],
    arcano: ['#666e8f', '#3b425e', '#262b42'],
};

type SueloArquitectura = keyof typeof SUELOS_ARQUITECTURA;
export const esSueloArquitectura = (s: SueloV4): s is SueloArquitectura => Object.hasOwn(SUELOS_ARQUITECTURA, s);

function trazo(ctx: Ctx, puntos: Punto[], cerrado = false) {
    ctx.beginPath();
    puntos.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    if (cerrado) ctx.closePath();
}
function poligono(ctx: Ctx, color: string, puntos: Punto[]) {
    ctx.fillStyle = color;
    trazo(ctx, puntos, true);
    ctx.fill();
}
function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
}
function caja(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
}
function luz(ctx: Ctx, x: number, y: number, radio: number, color: string) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radio);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(x - radio, y - radio, radio * 2, radio * 2);
}
function estrella(ctx: Ctx, x: number, y: number, r: number, color: string) {
    const puntos: Punto[] = Array.from({ length: 8 }, (_, i) => {
        const a = i * Math.PI / 4, d = i % 2 ? r * .23 : r;
        return [x + Math.cos(a) * d, y + Math.sin(a) * d];
    });
    poligono(ctx, color, puntos);
}

export function pintarSueloArquitectura(t: Ctx, suelo: SueloArquitectura, tam: number, azar: () => number) {
    const tono = SUELOS_ARQUITECTURA[suelo], lado = tam * 4;
    if (suelo === 'grava_zen') {
        // Ondas rastrilladas y grano fino en una textura repetible.
        t.strokeStyle = tono.oscuro;
        t.lineWidth = Math.max(.45, tam * .023);
        for (let y = tam * .05; y < lado; y += tam / 8) {
            for (const dy of [-lado, 0, lado]) {
                t.globalAlpha = .19 + (y % tam) / tam * .15;
                t.beginPath();
                t.moveTo(0, y + dy);
                for (let x = 0; x < lado; x += tam / 64) t.lineTo(x, y + dy + Math.sin(x / lado * Math.PI * 2) * tam * .18);
                t.lineTo(lado, y + dy);
                t.stroke();
            }
        }
        t.globalAlpha = .52;
        for (let i = 0; i < 390; i++) {
            caja(t, azar() * lado, azar() * lado, Math.max(.55, tam * .026), Math.max(.55, tam * .017), azar() < .65 ? tono.claro : tono.oscuro);
        }
        t.globalAlpha = 1;
        return;
    }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        t.save();
        t.translate(i * tam, j * tam);
        t.scale(tam, tam);
        t.beginPath(); t.rect(0, 0, 1, 1); t.clip();
        if (suelo === 'tatami') {
            if ((i + j) % 2) { t.translate(1, 0); t.rotate(Math.PI / 2); }
            caja(t, .014, .014, .972, .972, azar() < .5 ? tono.base : '#aba978');
            for (let k = 0; k < 70; k++) {
                const w = .04 + azar() * .22;
                t.globalAlpha = .32 + azar() * .35;
                caja(t, azar(), azar(), w, .011, k % 3 ? tono.claro : tono.oscuro);
            }
            t.globalAlpha = 1;
            for (const x of [0, .94]) {
                caja(t, x, 0, .06, 1, '#485449');
                for (let y = .02; y < 1; y += .085) caja(t, x + .019, y, .021, .04, '#8c9067');
            }
        } else if (suelo === 'parquet') {
            const paso = .25;
            for (let k = -2; k < 6; k++) {
                for (let g = 0; g < 4; g++) {
                    const x = g * paso, y = k * paso, d = g % 2 ? -1 : 1;
                    poligono(t, [tono.base, '#986544', '#8e5b43'][(k + 5 * g + 5) % 3], [[x, y], [x + paso, y + d * paso], [x + paso, y + (1 + d) * paso], [x, y + paso]]);
                    t.strokeStyle = '#493229'; t.lineWidth = .018;
                    trazo(t, [[x, y], [x + paso, y + d * paso]]); t.stroke();
                    t.strokeStyle = 'rgba(239,194,142,.24)'; t.lineWidth = .013;
                    trazo(t, [[x, y + .052], [x + paso, y + d * paso + .052]]); t.stroke();
                }
            }
            caja(t, 0, 0, .015, 1, tono.oscuro);
        } else if (suelo === 'alfombra') {
            caja(t, .005, .005, .99, .99, tono.claro);
            t.strokeStyle = tono.extra; t.lineWidth = .024;
            t.strokeRect(.074, .074, .852, .852);
            t.strokeRect(.132, .132, .736, .736);
            estrella(t, .5, .5, .31, tono.oscuro);
            estrella(t, .5, .5, .18, tono.extra);
            for (const x of [.22, .78]) for (const y of [.22, .78]) estrella(t, x, y, .063, '#c28261');
            t.globalAlpha = .18;
            for (let u = .013; u < 1; u += .025) caja(t, u, 0, .007, 1, tono.oscuro);
            t.globalAlpha = 1;
        } else {
            const marmol = suelo === 'marmol';
            caja(t, 0, 0, 1, 1, tono.oscuro);
            for (let fila = 0; fila < (marmol ? 1 : 2); fila++) {
                const altura = marmol ? 1 : .5, y = fila * altura;
                const g = t.createLinearGradient(0, y, 1, y + altura);
                g.addColorStop(0, tono.claro); g.addColorStop(.72, tono.base);
                g.addColorStop(1, marmol ? '#6e8199' : '#636971');
                t.fillStyle = g; t.fillRect(.022, y + .022, .955, altura - .044);
                caja(t, .028, y + .028, .92, .021, 'rgba(249,238,213,.32)');
                if (!marmol) caja(t, (i * .16 + fila * .46) % .81 + .08, y + .05, .022, .41, '#57545b');
            }
            for (let k = 0; k < (marmol ? 5 : 2); k++) {
                const x = azar(), y = azar(), a = (azar() - .5) * .28;
                t.strokeStyle = marmol ? 'rgba(65,82,127,.3)' : 'rgba(44,45,54,.29)';
                t.lineWidth = .008 + azar() * .014;
                t.beginPath(); t.moveTo(x - .256, y + .24);
                t.bezierCurveTo(x + .13, y + a, x - .032, y - a, x + .3, y - .27); t.stroke();
            }
            if (marmol && (i + j) % 2 === 0) {
                t.strokeStyle = '#819493'; t.lineWidth = .015; t.strokeRect(.15, .15, .7, .7);
                estrella(t, .5, .5, .23, '#d9d0a6');
            }
        }
        t.restore();
    }
}

export function pintarMuroArquitectura(ctx: Ctx, p: PiezaColocada, tam: number, estilo: EstiloArquitectura, ejeVertical: boolean) {
    ctx.save();
    ctx.translate((p.x + .5) * tam, (p.y + .5) * tam);
    ctx.scale(tam, tam);
    if (ejeVertical) ctx.rotate(Math.PI / 2);
    if (p.pieza === 'shoji') {
        caja(ctx, -.5, -.22, 1, .35, '#392a2c');
        caja(ctx, -.47, -.19, .94, .26, '#e2c99b');
        caja(ctx, -.45, -.06, .9, .1, '#c7a680');
        for (let it = -.45; it <= .45; it += .13) caja(ctx, it, -.195, .025, .28, '#6b4b3b');
        caja(ctx, -.49, -.092, .98, .027, '#694939');
        caja(ctx, -.49, .047, .98, .051, '#78513d');
    } else if (p.pieza === 'muralla' && estilo === 'japones') {
        caja(ctx, -.5, -.255, 1, .398, '#5f524c');
        caja(ctx, -.5, -.21, 1, .292, '#ddc8a3');
        caja(ctx, -.5, -.25, 1, .102, '#4b656b');
        for (let x = -.48; x < .48; x += .134) caja(ctx, x, -.255, .025, .095, '#a0a49b');
        for (const x of [-.26, .22]) caja(ctx, x, -.083, .045, .097, '#625352');
    } else if (p.pieza === 'muralla') {
        const [claro, oscuro, borde] = MUROS_ARQUITECTURA[estilo];
        caja(ctx, -.5, -.21, 1, .31, oscuro);
        for (let x = -.47; x < .5; x += .23) {
            caja(ctx, x + .02, -.26, .15, .25, borde);
            caja(ctx, x, -.3, .15, .225, claro);
            caja(ctx, x, -.3, .15, .035, estilo === 'japones' ? '#ffe6b8' : '#b9bfca');
            caja(ctx, x + .022, .015, .11, .02, claro);
        }
    } else {
        caja(ctx, -.28, -.221, .56, .45, '#30364d');
        ctx.beginPath(); ctx.moveTo(-.2, .17); ctx.lineTo(-.2, -.049);
        ctx.quadraticCurveTo(-.2, -.18, 0, -.234); ctx.quadraticCurveTo(.2, -.18, .2, -.049);
        ctx.lineTo(.2, .17); ctx.closePath();
        ctx.fillStyle = '#398197'; ctx.fill(); ctx.clip();
        poligono(ctx, '#dda885', [[-.2, .11], [-.08, -.14], [.08, -.14], [.2, .11], [0, .17]]);
        estrella(ctx, 0, -.014, .137, '#fff2bd');
        caja(ctx, -.012, -.23, .025, .42, '#3d4054'); caja(ctx, -.21, -.035, .42, .018, '#3d4054');
    }
    ctx.restore();
}

function tejadoJapones(ctx: Ctx, ancho: number, alto: number, niveles: number, variante: number) {
    const colores = [['#314e56', '#172f38'], ['#3d5c62', '#233842'], ['#40565d', '#24383c']][variante];
    for (let i = 0; i < niveles; i++) {
        const p = i * .19, x = ancho * (.045 + p), y = alto * (.067 + i * .149);
        const w = ancho - 2 * x, h = alto * (.86 - p * 1.48);
        const grad = ctx.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, colores[0]); grad.addColorStop(.47, '#608081'); grad.addColorStop(.53, colores[0]); grad.addColorStop(1, colores[1]);
        ctx.beginPath(); ctx.moveTo(x, y + .03);
        ctx.quadraticCurveTo(x + w * .5, y + h * .13, x + w, y + .03);
        ctx.quadraticCurveTo(x + w * .929, y + h * .5, x + w, y + h - .03);
        ctx.quadraticCurveTo(x + w * .5, y + h * 1.14, x, y + h - .03);
        ctx.quadraticCurveTo(x + w * .078, y + h * .5, x, y + .03);
        ctx.closePath();
        ctx.fillStyle = grad; ctx.fill();
        ctx.strokeStyle = '#172833'; ctx.lineWidth = .059; ctx.stroke();
        ctx.save(); ctx.clip();
        for (let tx = x + .08; tx < x + w; tx += .15) {
            ctx.strokeStyle = 'rgba(182,225,219,.28)'; ctx.lineWidth = .023;
            ctx.beginPath(); ctx.moveTo(tx, y); ctx.quadraticCurveTo(tx + (ancho / 2 - tx) * .12, y + h / 2, tx + .025, y + h * 1.1); ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = '#9ea692'; ctx.lineWidth = .032;
        trazo(ctx, [[x + w * .05, y + h * .49], [x + w * .5, y + h * .51], [x + w * .95, y + h * .49]]); ctx.stroke();
        for (const tx of [x + .11, x + w - .11]) ellipse(ctx, tx, y + h * .48, .073, .053, '#e0bc76');
    }
}

export function pintarCubiertaArquitectura(ctx: Ctx, x: number, y: number, w: number, h: number, tam: number, estilo: EstiloArquitectura, variante: number, torre = false) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(tam, tam);
    const ancho = w / tam, alto = h / tam;
    if (estilo === 'japones') {
        tejadoJapones(ctx, ancho, alto, ancho >= 5 && alto >= 4 && !torre ? 3 : alto >= 2 ? 2 : 1, variante);
    } else if (estilo === 'medieval') {
        const piedra = ['#858789', '#727f85', '#90867e'][variante];
        caja(ctx, .026, .076, ancho - .05, alto - .14, '#414653');
        caja(ctx, .12, .12, ancho - .24, alto - .29, piedra);
        const gx = .24, gy = .24, r = ancho - .48, s = alto - .48;
        const g = ctx.createLinearGradient(0, gy, 0, alto - gy);
        g.addColorStop(0, '#647080'); g.addColorStop(.46, '#819097'); g.addColorStop(.52, '#4c5566'); g.addColorStop(1, '#3c4551');
        ctx.fillStyle = g; ctx.fillRect(gx, gy, r, s);
        ctx.strokeStyle = 'rgba(11,21,33,.52)'; ctx.lineWidth = .016;
        for (let ty = gy + .142; ty < alto - .22; ty += .14) {
            trazo(ctx, [[gx, ty], [ancho - gx, ty]]); ctx.stroke();
            for (let tx = gx + .094 + (Math.round(ty / .14) % 2) * .08; tx < ancho - gx; tx += .19) {
                trazo(ctx, [[tx, ty - .12], [tx, ty]]); ctx.stroke();
            }
        }
        caja(ctx, .27, alto * .5 - .041, ancho - .54, .069, '#899798');
        for (let tx = .128; tx < ancho - .27; tx += .32) {
            caja(ctx, tx + .022, .055, .22, .204, '#486070'); caja(ctx, tx, .037, .21, .152, '#b0aea5');
            caja(ctx, tx + .022, alto - .25, .22, .226, '#486070'); caja(ctx, tx, alto - .268, .21, .164, piedra);
        }
    } else {
        const g = ctx.createLinearGradient(0, 0, ancho, alto);
        g.addColorStop(0, '#667cac'); g.addColorStop(.48, '#41496b'); g.addColorStop(1, '#34324d');
        ctx.fillStyle = g;
        trazo(ctx, [[.08, .13], [ancho - .12, .13], [ancho - .07, alto - .23], [ancho / 2, alto - .04], [.08, alto - .21]], true);
        ctx.fill();
        ctx.strokeStyle = '#aaa6cc'; ctx.lineWidth = .043; ctx.stroke();
        ctx.strokeStyle = 'rgba(182,179,225,.43)'; ctx.lineWidth = .021;
        const cx = ancho / 2, cy = alto / 2;
        for (let px = .21; px < ancho - .12; px += .24) {
            trazo(ctx, [[px, .16], [cx, cy], [ancho - px, alto - .23]]); ctx.stroke();
        }
        const rad = Math.min(ancho, alto) * .32;
        luz(ctx, cx, cy, rad * 1.35, variante === 2 ? 'rgba(199,151,239,.72)' : 'rgba(114,229,213,.65)');
        ellipse(ctx, cx, cy, rad, rad, '#46577a');
        ctx.strokeStyle = '#96cdcf'; ctx.lineWidth = .029; ctx.stroke();
        estrella(ctx, cx, cy, rad * .82, '#a9e9dc');
        ellipse(ctx, cx, cy, rad * .14, rad * .14, '#e1f5d9');
    }
    ctx.restore();
}

export function dibujarPiezaArquitectura(ctx: Ctx, p: PiezaColocada, tam: number, estilo: EstiloArquitectura, techos: boolean, azar: () => number) {
    ctx.save();
    ctx.translate(p.x * tam, p.y * tam); ctx.scale(tam, tam);
    const v = (p.variante || 0) % 3, tela = ['#a44751', '#526d93', '#627d67'][v];
    switch (p.pieza) {
        case 'torre': {
            const [claro, oscuro, borde] = MUROS_ARQUITECTURA[estilo];
            ellipse(ctx, 1.04, 1.44, .99, .62, 'rgba(21,23,29,.32)');
            if (estilo === 'medieval') {
                ellipse(ctx, 1, 1.21, .87, .69, oscuro);
                ellipse(ctx, 1, .91, .88, .75, claro);
                ellipse(ctx, 1, .86, .81, .687, '#79838d');
                for (let i = 0; i < 12; i++) {
                    const a = i * Math.PI / 6;
                    ctx.save(); ctx.translate(1 + Math.cos(a) * .793, .88 + Math.sin(a) * .66); ctx.rotate(a);
                    caja(ctx, -.122, -.121, .244, .242, borde);
                    caja(ctx, -.12, -.157, .205, .216, '#a3afb1');
                    ctx.restore();
                }
                if (techos) ellipse(ctx, 1, .84, .56, .51, '#47546b');
                ellipse(ctx, 1, .84, .28, .23, techos ? '#65768f' : '#a7a39b');
            } else {
                caja(ctx, .18, .57, 1.64, 1.23, oscuro);
                caja(ctx, .22, .32, 1.56, 1.12, claro);
                caja(ctx, .31, .94, 1.38, .085, borde);
                for (const x of [.54, 1.35]) caja(ctx, x, 1.34, .094, .32, borde);
                if (techos) pintarCubiertaArquitectura(ctx, .08, .045, 1.84, 1.63, 1, estilo, v, true);
            }
            break;
        }
        case 'torii':
        case 'porton': {
            const japones = p.pieza === 'torii', arcano = estilo === 'arcano' || v === 2;
            const base = japones ? '#a8473a' : arcano ? '#6b6586' : '#646979';
            ellipse(ctx, .45, .84, .27, .107, '#36313e'); ellipse(ctx, 1.59, .84, .27, .107, '#36313e');
            for (const x of [.4, 1.46]) {
                caja(ctx, x, .24, .166, .59, base);
                caja(ctx, x, .25, .043, .52, japones ? '#ee8c5b' : '#abb1bc');
                caja(ctx, x - .035, .77, .236, .09, '#383943');
            }
            if (japones) {
                caja(ctx, .20, .33, 1.61, .103, '#b65b47');
                ctx.beginPath(); ctx.moveTo(.094, .11); ctx.quadraticCurveTo(1, .26, 1.91, .11);
                ctx.lineTo(1.86, .24); ctx.quadraticCurveTo(1, .38, .13, .24); ctx.closePath();
                ctx.fillStyle = '#333a40'; ctx.fill();
                caja(ctx, .93, .263, .14, .18, '#d7aa6b');
            } else {
                ctx.beginPath(); ctx.moveTo(.29, .39); ctx.bezierCurveTo(.39, .05, 1.62, .05, 1.71, .39);
                ctx.strokeStyle = '#363844'; ctx.lineWidth = .19; ctx.stroke();
                ctx.strokeStyle = arcano ? '#aa9cce' : '#959ca5'; ctx.lineWidth = .105; ctx.stroke();
                for (const x of [.63, 1.38]) caja(ctx, x, .32, .083, .25, base);
                estrella(ctx, 1, .184, .09, arcano ? '#b4ead9' : '#dca371');
            }
            break;
        }
        case 'cerezo': {
            ellipse(ctx, .57, .71, .44, .22, 'rgba(41,39,46,.31)');
            poligono(ctx, '#6e4b43', [[.46, .78], [.48, .33], [.65, .29], [.56, .71], [.68, .78]]);
            for (let i = 0; i < 31; i++) {
                const a = azar() * 2 * Math.PI, d = Math.sqrt(azar()) * .365;
                const x = .48 + Math.cos(a) * d, y = .43 + Math.sin(a) * d * .78;
                const r = .05 + azar() * .127;
                ellipse(ctx, x, y, r, r * .89, [ '#a75367', '#cb6e82', '#e28c99', '#f3b9b2', '#fbe0cb' ][i % 5]);
            }
            for (let i = 0; i < 15; i++) {
                const x = .13 + azar() * .72, y = .27 + azar() * .41;
                estrella(ctx, x, y, .012 + azar() * .03, '#f5bfad');
            }
            break;
        }
        case 'futon':
        case 'cama': {
            ellipse(ctx, .53, .64, .34, .31, 'rgba(51,42,38,.25)');
            caja(ctx, .218, .126, .568, .768, '#645047');
            caja(ctx, .235, .124, .535, .741, '#d9c6a2');
            caja(ctx, .287, .179, .431, .191, '#f6e7c8');
            caja(ctx, .258, .411, .49, .43, tela);
            caja(ctx, .271, .426, .465, .061, '#e2be8a');
            for (const y of [.573, .729]) for (const x of [.35, .5, .65]) estrella(ctx, x, y, .049, '#cfa784');
            if (p.pieza === 'cama') {
                caja(ctx, .158, .083, .683, .087, '#835638');
                caja(ctx, .171, .839, .654, .084, '#845f42');
                for (const x of [.178, .765]) for (const y of [.102, .858]) ellipse(ctx, x, y, .056, .065, '#be8f54');
            }
            break;
        }
        case 'mesa_baja':
        case 'mesa_larga':
        case 'mostrador': {
            const mostrador = p.pieza === 'mostrador';
            const w = p.ancho, h = p.alto, madera = ['#6c422f', '#8b6040', '#6e565b'][v];
            ellipse(ctx, w * .52, h * .57, w * .46, h * .39, 'rgba(39,29,33,.35)');
            caja(ctx, .112, .21, w - .224, h - .349, '#422f28');
            caja(ctx, .128, .173, w - .256, h - .385, madera);
            caja(ctx, .133, .174, w - .274, .067, '#b48358');
            caja(ctx, .133, h - .275, w - .27, .055, '#8b5a43');
            if (p.pieza === 'mesa_larga') caja(ctx, .353, .2, .291, h - .493, tela);
            const cantidad = mostrador ? 4 : p.pieza === 'mesa_larga' ? 5 : 2;
            for (let i = 0; i < cantidad; i++) {
                const px = mostrador ? .38 + i * .36 : .35 + i % 2 * .31;
                const py = mostrador ? .49 : .416 + i * .26;
                ellipse(ctx, px + .02, py + .023, .087, .062, '#433132');
                ellipse(ctx, px, py, .072, .052, i % 2 ? '#d8c1a0' : '#9aab9b');
                ellipse(ctx, px, py, .034, .027, i % 2 ? '#a57652' : '#617c74');
            }
            break;
        }
        case 'chimenea': {
            ellipse(ctx, 1.04, .68, .86, .309, 'rgba(31,30,35,.35)');
            caja(ctx, .188, .17, 1.63, .593, '#4c454b'); caja(ctx, .26, .203, 1.48, .441, '#827671');
            caja(ctx, .31, .255, 1.38, .072, '#aca092');
            caja(ctx, .68, .383, .642, .286, '#352932');
            luz(ctx, 1, .6, .64, 'rgba(255,159,76,.57)');
            for (let i = 0; i < 5; i++) poligono(ctx, i % 2 ? '#f7bc68' : '#df7346', [[.76 + i * .1, .65], [.88 + i * .077, .41 + azar() * .08], [.925 + i * .079, .65]]);
            for (const x of [.36, 1.47]) caja(ctx, x, .404, .15, .138, '#71615d');
            break;
        }
        case 'estandarte': {
            ellipse(ctx, .55, .628, .333, .211, 'rgba(48,37,42,.22)');
            caja(ctx, .202, .165, .596, .056, '#ba925b');
            poligono(ctx, '#4e3441', [[.253, .225], [.767, .225], [.767, .758], [.509, .866], [.253, .758]]);
            poligono(ctx, tela, [[.265, .225], [.737, .225], [.744, .714], [.492, .838], [.265, .714]]);
            estrella(ctx, .495, .476, .153, '#d6b27a');
            for (const y of [.27, .64]) caja(ctx, .29, y, .411, .021, '#c68f62');
            break;
        }
        case 'armadura':
        case 'trono':
        case 'lucerna': {
            const trono = p.pieza === 'trono', lucerna = p.pieza === 'lucerna';
            const piedra = lucerna ? '#777b70' : trono ? '#ac8253' : '#a0a2a4';
            ellipse(ctx, .545, .712, .341, .211, 'rgba(54,47,51,.31)');
            caja(ctx, .225, .593, .55, .209, '#4c4851');
            caja(ctx, .218, .553, .555, .114, piedra);
            if (trono) {
                caja(ctx, .275, .141, .45, .449, '#ae8153');
                caja(ctx, .317, .197, .366, .402, tela);
                caja(ctx, .274, .454, .082, .176, '#d2a872');
                caja(ctx, .655, .454, .082, .176, '#d2a872');
                estrella(ctx, .5, .347, .094, '#e7c393');
            } else if (lucerna) {
                caja(ctx, .412, .34, .179, .252, '#606963');
                caja(ctx, .379, .214, .248, .166, '#c9a65f');
                luz(ctx, .5, .319, .63, 'rgba(255,196,117,.39)');
                poligono(ctx, '#747c72', [[.226, .248], [.496, .08], [.768, .251], [.659, .303], [.342, .303]]);
                caja(ctx, .47, .245, .049, .148, '#b68852');
            } else {
                ellipse(ctx, .509, .404, .211, .231, '#6e727f');
                ellipse(ctx, .476, .345, .181, .179, '#b1b2b3');
                ellipse(ctx, .501, .226, .118, .115, '#858996');
                caja(ctx, .414, .218, .15, .033, '#41414f');
                caja(ctx, .48, .423, .047, .127, '#72747a');
            }
            break;
        }
        case 'estanteria': {
            ctx.translate(.5, .5);
            if (v !== 2) ctx.rotate(v === 1 ? -Math.PI / 2 : Math.PI / 2);
            caja(ctx, -.462, -.232, .923, .581, '#3a2e39');
            caja(ctx, -.449, -.192, .896, .109, '#996c51');
            for (let i = 0; i < 12; i++) {
                const alto = .098 + azar() * .207;
                const x = -.411 + i * .071;
                caja(ctx, x, .272 - alto, .055, alto, ['#ae714f', '#8b4e61', '#506f7e', '#ad986d', '#7b5a8c'][i % 5]);
                caja(ctx, x + .011, .248, .035, .017, '#c9a579');
            }
            caja(ctx, -.459, .281, .919, .078, '#9a6d50');
            break;
        }
        case 'altar': {
            ellipse(ctx, 1.07, .645, .908, .308, 'rgba(41,37,53,.37)');
            caja(ctx, .14, .258, 1.72, .512, '#474b68');
            caja(ctx, .118, .157, 1.764, .409, '#81979b');
            caja(ctx, .157, .16, 1.687, .052, '#b7cebf');
            caja(ctx, .724, .195, .56, .348, '#625d86');
            estrella(ctx, 1.0, .362, .145, '#b4ece0');
            for (const x of [.37, 1.62]) {
                luz(ctx, x, .386, .43, 'rgba(129,244,225,.31)');
                ellipse(ctx, x, .386, .071, .053, '#b6d6c6');
            }
            break;
        }
    }
    ctx.restore();
}
