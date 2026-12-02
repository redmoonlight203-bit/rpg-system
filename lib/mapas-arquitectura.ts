import type { Lienzo, PiezaV4, SueloV4 } from './mapas-v4';

export type EstiloArquitectura = 'japones' | 'medieval' | 'arcano';
type Perfil = { grupo: 'Castillos' | 'Interiores'; estilo: EstiloArquitectura; base: SueloV4; piso: SueloV4 };
export const ARQUITECTURA_V4 = {
    castillo_japones: { grupo: 'Castillos', estilo: 'japones', base: 'hierba', piso: 'tatami' },
    castillo_medieval: { grupo: 'Castillos', estilo: 'medieval', base: 'hierba', piso: 'sillar' },
    fortaleza_arcana: { grupo: 'Castillos', estilo: 'arcano', base: 'abismo', piso: 'marmol' },
    residencia_japonesa: { grupo: 'Interiores', estilo: 'japones', base: 'roca', piso: 'tatami' },
    salon_medieval: { grupo: 'Interiores', estilo: 'medieval', base: 'roca', piso: 'sillar' },
    taberna_medieval: { grupo: 'Interiores', estilo: 'medieval', base: 'roca', piso: 'parquet' },
    biblioteca_arcana: { grupo: 'Interiores', estilo: 'arcano', base: 'roca', piso: 'parquet' },
    templo_fantasia: { grupo: 'Interiores', estilo: 'arcano', base: 'roca', piso: 'sillar' },
} as const satisfies Record<string, Perfil>;

export type ArquitecturaV4 = keyof typeof ARQUITECTURA_V4;
export const esArquitecturaV4 = (b: unknown): b is ArquitecturaV4 => typeof b === 'string' && Object.hasOwn(ARQUITECTURA_V4, b);
export const esInteriorArquitectura = (b: unknown): boolean => esArquitecturaV4(b) && ARQUITECTURA_V4[b].grupo === 'Interiores';

type Rect = { x: number; y: number; w: number; h: number };
const este = (r: Rect) => r.x + r.w - 1;
const sur = (r: Rect) => r.y + r.h - 1;
const dentro = (r: Rect, x: number, y: number) => x >= r.x && y >= r.y && x <= este(r) && y <= sur(r);
const clave = (x: number, y: number) => `${x},${y}`;

function recorrer(r: Rect, visitar: (x: number, y: number) => void) {
    for (let y = r.y; y <= sur(r); y++) for (let x = r.x; x <= este(r); x++) visitar(x, y);
}

function pavimentar(l: Lienzo, r: Rect, suelo: SueloV4, reservar = false) {
    recorrer(r, (x, y) => {
        l.pintar(x, y, suelo);
        if (reservar) l.reservadas.add(clave(x, y));
    });
}

/** La estructura se valida completa: levantar un muro de a una casilla dejaría puertas a medio cerrar. */
function muro(l: Lienzo, pieza: PiezaV4, x: number, y: number) {
    l.poner(pieza, x, y, { forzar: true, comprobar: false });
}

function cerrar(l: Lienzo, r: Rect, puerta: number, pieza: PiezaV4, vitrales = false, anchoPuerta = 2) {
    recorrer(r, (x, y) => {
        if (x !== r.x && x !== este(r) && y !== r.y && y !== sur(r)) return;
        if (y === sur(r) && x >= puerta && x < puerta + anchoPuerta) return;
        const vitral = vitrales && y === r.y && x > r.x && x < este(r) && (x - r.x) % 2 === 1;
        muro(l, vitral ? 'vitral' : pieza, x, y);
    });
}

function cubierta(l: Lienzo, r: Rect, patio?: Rect) {
    const variante = l.entero(0, 2);
    recorrer(r, (x, y) => {
        if (!patio || !dentro(patio, x, y)) l.poner('tejado', x, y, { variante });
    });
}

function galeria(l: Lienzo, r: Rect, eje: number, suelo: SueloV4, ancho = 2) {
    pavimentar(l, { x: eje, y: r.y + 1, w: ancho, h: r.h - 1 }, suelo, true);
}

function tabique(l: Lienzo, desde: number, hasta: number, y: number, puerta: number, pieza: PiezaV4) {
    for (let x = desde; x <= hasta; x++) {
        if (x === puerta || l.reservadas.has(clave(x, y))) continue;
        muro(l, pieza, x, y);
    }
}

function japones(l: Lienzo, r: Rect, eje: number, densidad: number, patio?: Rect) {
    galeria(l, r, eje, 'madera', r.w <= 5 ? 1 : 2);
    if (patio) {
        pavimentar(l, patio, 'grava_zen');
        l.poner('lucerna', patio.x, sur(patio));
        l.poner('cerezo', este(patio), patio.y);
        l.poner('roca', patio.x, patio.y, { variante: 1 });
    }
    const corte = r.y + l.entero(3, r.h - 4);
    if (r.h >= 8 && r.w >= 8) {
        if (!patio || corte > sur(patio)) tabique(l, r.x + 1, eje - 1, corte, eje - 1, 'shoji');
        tabique(l, eje + 2, este(r) - 1, corte, eje + 2, 'shoji');
    }
    const izquierda = r.x + 1, derecha = este(r) - 1;
    // El futón y la mesa quedan entre la galería y los paneles del perímetro.
    l.poner('futon', izquierda, sur(r) - 1, { variante: l.entero(0, 2) });
    l.poner('mesa_baja', derecha, r.y + 1, { variante: l.entero(0, 2) });
    if (r.h > 4) l.poner('lucerna', derecha, sur(r) - 1);
    for (let y = r.y + 2; y < sur(r) - 1; y += 2) {
        if (l.azar() < .26 + densidad * .6) l.poner('mesa_baja', izquierda, y, { variante: l.entero(0, 2) });
        if (l.azar() < .2 + densidad * .45) l.poner('futon', derecha, y, { variante: l.entero(0, 2) });
    }
    if (r.w >= 9) {
        l.poner('mesa_baja', eje + 2, r.y + 2);
        l.poner('futon', derecha - 2, sur(r) - 2, { variante: 1 });
        if (r.h >= 8) l.poner('lucerna', eje - 1, corte + 1);
    }
}

function salon(l: Lienzo, r: Rect, eje: number, densidad: number) {
    galeria(l, r, eje, 'alfombra');
    l.poner('trono', eje, r.y + 1, { forzar: true, variante: l.entero(0, 2) });
    l.poner('estandarte', r.x + 1, r.y + 1, { variante: l.entero(0, 2) });
    l.poner('estandarte', este(r) - 1, r.y + 1, { variante: l.entero(0, 2) });
    if (r.w >= 8) for (const px of [eje - 1, eje + 2]) l.pintar(px, r.y + 1, 'mosaico');
    if (r.h >= 5) l.poner('mesa_larga', r.x + 1, r.y + 2);
    if (r.h >= 6) l.poner('armadura', este(r) - 1, r.y + 2);
    if (r.w >= 8 && r.h >= 6) l.poner('chimenea', este(r) - 2, r.y + 3);
    for (let y = r.y + 4; y < sur(r) - 1; y += 3) {
        for (const x of [r.x + 1, este(r) - 1]) {
            if (l.azar() < .5 + densidad * .4) l.poner('mesa_larga', x, y, { variante: l.entero(0, 2) });
            else l.poner('antorcha', x, y);
        }
        if (r.w >= 11 && y < sur(r) - 2) {
            l.poner('mesa_larga', eje - 2, y - 1, { variante: 0 });
            l.poner('mesa_larga', eje + 3, y - 1, { variante: 0 });
        }
    }
}

function taberna(l: Lienzo, r: Rect, eje: number, densidad: number) {
    galeria(l, r, eje, 'parquet');
    const fondo = r.y + 1, sala = sur(r) - 2, izquierda = r.x + 1, derecha = este(r) - 1;
    const limite = fondo + l.entero(Math.floor(r.h * .26), Math.floor(r.h * .41));
    if (r.h >= 8) {
        tabique(l, izquierda, eje - 1, limite, eje - 1, 'muro');
        tabique(l, eje + 2, derecha, limite, eje + 2, 'muro');
    }
    l.poner('chimenea', izquierda, fondo, { forzar: true });
    l.poner('mostrador', derecha - 1, fondo + 1, { forzar: true, variante: 1 });
    l.poner('barril', derecha, fondo, { variante: 2 });
    l.poner('mesa_larga', izquierda, sala);
    l.poner('mesa_baja', derecha, sala);
    if (r.w >= 9 && r.h >= 8) {
        l.poner('cama', derecha, fondo + 2, { variante: 1 });
        l.poner('cama', derecha - 1, fondo + 2, { variante: 0 });
        l.poner('barril', izquierda, fondo + 2);
    }
    if (r.w >= 10 && r.h >= 9) {
        for (let y = limite + 2; y < sur(r) - 1; y += 3) {
            l.poner('mesa_baja', eje - 2, y, { variante: l.entero(0, 2) });
            l.poner('mesa_larga', eje + 3, y, { variante: l.entero(0, 2) });
        }
    }
    for (let y = fondo + 2; y < sala; y += 2) {
        if (l.azar() < .45 + densidad * .4) l.poner('mesa_baja', izquierda, y, { variante: l.entero(0, 2) });
        if (l.azar() < .35 + densidad * .5) l.poner('barril', derecha, y, { variante: l.entero(0, 2) });
    }
}

function arcano(l: Lienzo, r: Rect, eje: number, densidad: number, biblioteca: boolean) {
    galeria(l, r, eje, 'marmol');
    if (biblioteca) {
        l.poner('runa', eje, r.y + 1, { forzar: true });
        l.poner('cristal', eje + 1, r.y + 1, { forzar: true, variante: 1 });
        l.poner('mesa_baja', r.x + 1, sur(r) - 1, { variante: 2 });
    } else {
        l.poner('altar', eje, r.y + 1, { forzar: true });
        if (r.h >= 4) l.poner('runa', eje, r.y + 2, { forzar: true });
    }
    for (let y = r.y + 1; y < sur(r); y++) {
        const lados = [r.x + 1, este(r) - 1];
        if (biblioteca) {
            if ((y - r.y) % 3 !== 0) for (const x of lados) l.poner('estanteria', x, y, { variante: x < eje ? 0 : 1 });
            if (r.w >= 10 && y > r.y + 3 && y % 3 === 0 && l.azar() < .42 + densidad * .45)
                l.poner('mesa_baja', l.elegir([eje - 2, eje + 3]), y, { variante: 2 });
            if (r.w >= 12 && y >= r.y + 3 && y < sur(r) - 1 && (y - r.y) % 4 < 2) {
                l.poner('estanteria', eje - 3, y, { variante: 0 });
                l.poner('estanteria', eje + 4, y, { variante: 1 });
            }
        } else if ((y - r.y) % 2 === 1) {
            const pilares = r.w >= 10 ? [eje - 2, eje + 3] : lados;
            for (const x of pilares) l.poner(y === r.y + 1 ? 'cristal' : 'columna', x, y, { variante: 1 });
            if (r.w >= 10 && (y - r.y) % 4 === 3) {
                for (const x of lados) {
                    l.pintar(x, y, 'mosaico');
                    l.poner(l.azar() < densidad * .65 ? 'estatua' : 'runa', x, y);
                }
            }
        }
    }
}

function decorarPatio(l: Lienzo, recinto: Rect, eje: number, frente: number, estilo: EstiloArquitectura, suelo: SueloV4) {
    const fondo = sur(recinto) - 1;
    const espacio = new Set<string>();
    recorrer(recinto, (x, y) => {
        if (l.libre(x, y) && l.suelo(x, y) === suelo) espacio.add(clave(x, y));
    });
    const poner = (p: PiezaV4, x: number, y: number, variante?: number) => {
        if (espacio.has(clave(x, y)) && l.suelo(x, y) !== 'agua') l.poner(p, x, y, { variante });
    };
    const medio = Math.min(fondo, frente + Math.floor((fondo - frente) / 2));
    for (const lado of [-1, 1]) {
        const cx = lado < 0 ? Math.floor((recinto.x + eje) / 2) : Math.ceil((este(recinto) + eje + 1) / 2);
        if (estilo === 'japones') {
            for (let y = medio - 1; y <= medio + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
                if (!espacio.has(clave(x, y)) || y > fondo) continue;
                const distancia = Math.abs(x - cx) + Math.abs(y - medio);
                if (distancia <= 1) l.pintar(x, y, 'agua');
                else if (distancia <= 3) l.pintar(x, y, 'hierba');
            }
            poner('cerezo', cx - lado, medio - 1);
            poner('lucerna', cx + lado, medio + 1);
            poner('roca', cx, medio + 2, 1);
        } else {
            for (let y = medio - 1; y <= medio + 1; y++) for (let x = cx - 1; x <= cx + 1; x++)
                if (espacio.has(clave(x, y))) l.pintar(x, y, estilo === 'arcano' ? 'mosaico' : 'tierra');
            if (estilo === 'arcano') {
                poner('runa', cx, medio);
                poner('cristal', cx, medio - 1, lado < 0 ? 0 : 1);
                poner('obelisco', cx + lado, medio, 1);
            } else {
                poner(lado < 0 ? 'pozo' : 'armadura', cx, medio);
                poner(lado < 0 ? 'barril' : 'estandarte', cx + lado, medio);
                poner('valla', cx, medio + 1);
            }
        }
    }
}

function interior(l: Lienzo, perfil: ArquitecturaV4, densidad: number) {
    const tema = ARQUITECTURA_V4[perfil];
    const x = l.w >= 14 ? l.entero(1, 2) : 1, y = l.h >= 14 ? l.entero(1, 2) : 1;
    const r = { x, y, w: l.w - x - 1, h: l.h - y - 1 };
    const eje = Math.floor((r.x + este(r) - 1) / 2) + (r.w >= 9 ? l.entero(-1, 1) : 0);
    pavimentar(l, r, tema.piso);
    pavimentar(l, { x: eje, y: sur(r) + 1, w: 2, h: 1 }, 'sillar', true);
    cerrar(l, r, eje, tema.estilo === 'japones' ? 'shoji' : 'muro', perfil === 'templo_fantasia');
    const patio = perfil === 'residencia_japonesa' && r.w >= 10 && r.h >= 9
        ? { x: r.x + 1, y: r.y + 1, w: eje - r.x - 1, h: l.entero(3, Math.min(6, r.h - 4)) }
        : undefined;
    if (perfil === 'residencia_japonesa') japones(l, r, eje, densidad, patio);
    else if (perfil === 'salon_medieval') salon(l, r, eje, densidad);
    else if (perfil === 'taberna_medieval') taberna(l, r, eje, densidad);
    else arcano(l, r, eje, densidad, perfil === 'biblioteca_arcana');
    cubierta(l, r, patio);
}

/** El recinto separa el patio de la entrada y deja una galería practicable alrededor del torreón. */
function castillo(l: Lienzo, perfil: ArquitecturaV4, densidad: number) {
    const tema = ARQUITECTURA_V4[perfil], japonesEstilo = tema.estilo === 'japones', flotante = tema.estilo === 'arcano';
    const x = l.w >= 14 ? l.entero(1, 2) : 1, y = l.h >= 14 ? l.entero(1, 2) : 1;
    const recinto = { x, y, w: l.w - x - 1, h: l.h - y - 1 };
    const eje = Math.floor((recinto.x + este(recinto) - 1) / 2);
    const patio: SueloV4 = flotante ? 'bloque' : japonesEstilo ? 'grava_zen' : 'adoquin';
    if (japonesEstilo && l.w >= 12) {
        for (let fy = y; fy < sur(recinto); fy++) {
            l.pintar(x - 1, fy, 'agua');
            l.pintar(este(recinto) + 1, fy, 'agua');
        }
    }
    pavimentar(l, recinto, patio);
    pavimentar(l, { x: eje, y: sur(recinto), w: 2, h: l.h - sur(recinto) }, flotante ? 'bloque' : 'sillar', true);
    if (recinto.w >= 8 && recinto.h >= 7) {
        for (const tx of [x, este(recinto) - 1]) for (const ty of [y, sur(recinto) - 1]) muro(l, 'torre', tx, ty);
    }
    cerrar(l, recinto, eje, 'muralla');
    l.poner(japonesEstilo ? 'torii' : 'porton', eje, sur(recinto), { forzar: true, variante: flotante ? 2 : 0 });

    const ancho = Math.min(recinto.w - 2, recinto.w >= 8 ? l.entero(4, Math.min(8, recinto.w - 4)) : 4);
    const alto = Math.min(recinto.h - 3, l.entero(4, 8));
    const r = { x: Math.max(x + 1, eje - Math.floor((ancho - 2) / 2)), y: y + 1, w: ancho, h: alto };
    pavimentar(l, r, tema.piso);
    cerrar(l, r, eje, japonesEstilo ? 'shoji' : 'muro', flotante);
    if (japonesEstilo) japones(l, r, eje, densidad);
    else if (flotante) arcano(l, r, eje, densidad, false);
    else salon(l, r, eje, densidad);
    cubierta(l, r);

    // Patios y alas laterales. Los edificios secundarios tienen salida hacia el patio por el sur.
    const frente = sur(r) + 1, fondoPatio = sur(recinto) - 1;
    pavimentar(l, { x: eje, y: frente, w: 2, h: fondoPatio - frente + 1 }, flotante ? 'marmol' : 'sillar', true);
    if (recinto.h >= 9 && r.x - x >= 5 && este(recinto) - este(r) >= 5) {
        const pisoAnexo = japonesEstilo ? 'tatami' : flotante ? 'marmol' : 'parquet';
        const anchoAnexo = Math.min(4, r.x - x - 2, este(recinto) - este(r) - 2);
        for (const ax of [x + 1, este(recinto) - anchoAnexo]) {
            const anexo = { x: ax, y: y + 3, w: anchoAnexo, h: Math.min(5, recinto.h - 5) };
            pavimentar(l, anexo, pisoAnexo);
            cerrar(l, anexo, ax + 1, japonesEstilo ? 'shoji' : 'muro', false, anchoAnexo === 3 ? 1 : 2);
            l.poner(japonesEstilo ? 'mesa_baja' : flotante ? 'cristal' : 'caja', ax + 1, anexo.y + 1);
            cubierta(l, anexo);
        }
    }
    if (recinto.w >= 12 && fondoPatio >= frente + 3) decorarPatio(l, recinto, eje, frente, tema.estilo, patio);
    for (const ax of [x + 1, este(recinto) - 1]) {
        const pieza = japonesEstilo ? 'cerezo' : flotante ? 'cristal' : 'estandarte';
        l.poner(pieza, ax, frente, { variante: l.entero(0, 2) });
        if (fondoPatio - frente >= 2) l.poner(japonesEstilo ? 'lucerna' : flotante ? 'obelisco' : 'caja', ax, frente + 1);
        if (japonesEstilo && frente + 2 <= fondoPatio && l.azar() < .55 + densidad * .35)
            l.pintar(ax, frente + 2, 'agua');
    }
}

export function generarArquitecturaV4(l: Lienzo, perfil: ArquitecturaV4, densidad: number) {
    if (ARQUITECTURA_V4[perfil].grupo === 'Castillos') castillo(l, perfil, densidad);
    else interior(l, perfil, densidad);
}
