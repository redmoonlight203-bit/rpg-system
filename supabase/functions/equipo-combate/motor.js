// GENERADO por scripts/preparar-motor-edge.mjs. No editar directamente.
const { validarContencion } = (() => {
const nuevaContencion = () => ({ umbral_pct: 10, caras: 20, dados_por_turno: 1, requiere_muerte_confirmada: true, animacion: 'contencion-grieta' });
function validarContencion(d) {
    if (d === undefined)
        return null;
    if (!d || !Number.isInteger(d.umbral_pct) || d.umbral_pct < 1 || d.umbral_pct > 99 || !Number.isInteger(d.caras) || d.caras < 2 || d.caras > 100 ||
        !Number.isInteger(d.dados_por_turno) || d.dados_por_turno < 1 || d.dados_por_turno > 10)
        return 'Configura el porcentaje de ruptura y los dados de desgaste.';
    if (d.requiere_muerte_confirmada !== undefined && typeof d.requiere_muerte_confirmada !== 'boolean')
        return 'Elige cuándo se confirma el despertar.';
    if (d.animacion !== undefined && (typeof d.animacion !== 'string' || !/^[a-z0-9_-]{1,100}$/.test(d.animacion)))
        return 'Identificador de animación inválido.';
    return null;
}

return { validarContencion };
})();
const { validarOrden } = (() => {
const nuevaOrden = () => ({ disparador: 'ataque', resultado: 'redirigir_aliado', rondas: 3, max_activas: 2, resistencia: { cd: 14, atributo: 'salvacion' } });
function validarOrden(o) {
    if (o === undefined)
        return null;
    if (!o || !['ataque', 'tecnica', 'movimiento'].includes(o.disparador) || !['redirigir_aliado', 'cancelar'].includes(o.resultado) || o.resultado === 'redirigir_aliado' && o.disparador !== 'ataque')
        return 'Selecciona un disparador y un resultado compatibles.';
    if (!Number.isInteger(o.rondas) || o.rondas < 1 || o.rondas > 10 || !Number.isInteger(o.max_activas) || o.max_activas < 1 || o.max_activas > 10)
        return 'La orden admite de 1 a 10 rondas y órdenes activas.';
    if (o.persiste_sin_fase !== undefined && typeof o.persiste_sin_fase !== 'boolean')
        return 'Vigencia de la orden inválida.';
    const s = o.resistencia;
    if (s && (!Number.isInteger(s.cd) || s.cd < 1 || s.cd > 100 || typeof s.atributo !== 'string' || !/^[a-z_][a-z_0-9]{0,63}$/.test(s.atributo)))
        return 'La resistencia de la orden necesita un atributo y una CD válidos.';
    return null;
}

return { validarOrden };
})();
const { resolverNiveles } = (() => {
const EVENTOS_NIVEL = {
    uso: 'Usar la creación',
    reaccion: 'Activar una reacción de la creación',
    proteger: 'La creación reduce daño al portador',
    activar_regla: 'Se activa una regla de la creación',
    recibir_dano: 'El portador recibe daño',
    sobrevivir_impacto: 'Sobrevive a un impacto con 25 % de vida o menos',
    matar: 'El portador derrota a un enemigo',
    fin_combate: 'El portador termina el encuentro',
};
const CAMPOS_VINCULOS = ['habilidades', 'pasivas', 'ensena'];
function resolverNiveles(config, avance, nivelFijo) {
    let nivel = config.inicial ?? 1;
    let pendiente;
    const desbloqueos = [];
    const accionesConfiguradas = new Set();
    for (const fila of config.niveles) {
        for (const tramo of [fila, ...fila.evoluciones || []])
            for (const id of tramo.acciones || [])
                accionesConfiguradas.add(id);
        const disponible = nivelFijo !== undefined ? nivelFijo >= fila.nivel : (avance?.puntos || 0) >= (fila.meta || 0);
        if (!disponible || pendiente)
            continue;
        nivel = fila.nivel;
        desbloqueos.push(fila);
        if (fila.evoluciones?.length) {
            const rama = fila.evoluciones.find(r => r.id === avance?.elecciones?.[fila.nivel]);
            if (rama)
                desbloqueos.push(rama);
            else
                pendiente = fila;
        }
    }
    const acciones = new Set(desbloqueos.flatMap(d => d.acciones || []));
    const stats = {};
    for (const d of desbloqueos)
        for (const [clave, valor] of Object.entries(d.stats || {}))
            stats[clave] = (stats[clave] || 0) + valor;
    return { nivel: nivelFijo ?? nivel, pendiente, acciones, accionesConfiguradas, stats,
        habilidades: [...new Set(desbloqueos.flatMap(d => [...d.habilidades || [], ...d.ensena || []]))],
        pasivas: [...new Set(desbloqueos.flatMap(d => d.pasivas || []))],
        ensena: [...new Set(desbloqueos.flatMap(d => d.ensena || []))],
        siguiente: config.niveles.find(f => f.nivel > nivel)?.meta };
}
function validarNiveles(config, opciones) {
    const { monstruo, maximo, acciones, catalogo, id } = opciones;
    if (!monstruo && (!config.evento || !(config.evento in EVENTOS_NIVEL)))
        return 'Elige el evento que da progreso.';
    if (!Array.isArray(config.niveles) || !config.niveles.length || config.niveles.length > 30)
        return 'Configura de 1 a 30 niveles.';
    const inicial = config.inicial ?? 1;
    if (![0, 1].includes(inicial) || monstruo && inicial !== 1)
        return 'El nivel inicial debe ser 0 o 1.';
    const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
    if (config.visible_desde !== undefined && !entero(config.visible_desde, inicial, maximo))
        return 'Nivel de revelación inválido.';
    if (config.tope_encuentro !== undefined && !entero(config.tope_encuentro, 1, 1000))
        return 'Tope por encuentro inválido.';
    if (config.eventos && (!Array.isArray(config.eventos) || !config.eventos.length || config.eventos.length > 8 ||
        new Set(config.eventos.map(e => e.evento)).size !== config.eventos.length ||
        config.eventos.some(e => !(e.evento in EVENTOS_NIVEL) || !entero(e.puntos, 1, 100) || !entero(e.maximo, 1, 1000) ||
            e.nivel_minimo !== undefined && !entero(e.nivel_minimo, inicial, maximo))))
        return 'Revisa los eventos de progreso y sus topes.';
    let previo = inicial - 1;
    let meta = -1;
    for (const fila of config.niveles) {
        if (!Number.isInteger(fila.nivel) || fila.nivel <= previo || fila.nivel > maximo || (previo === inicial - 1 && fila.nivel !== inicial))
            return `Los niveles empiezan en ${inicial} y deben aumentar sin superar el máximo.`;
        previo = fila.nivel;
        if (!monstruo) {
            if (!Number.isInteger(fila.meta) || (fila.nivel === inicial ? fila.meta !== 0 : fila.meta <= meta) || fila.meta > 100000)
                return 'Las metas son acumuladas. Deben empezar en 0 y aumentar hasta 100 000.';
            meta = fila.meta;
        }
        const ramas = fila.evoluciones || [];
        if ((monstruo && ramas.length) || ramas.length > 6 || new Set(ramas.map(r => r.id)).size !== ramas.length ||
            ramas.some(r => !r.id || !r.nombre.trim() || r.nombre.length > 100))
            return 'Revisa los nombres de las evoluciones de cada nivel.';
        for (const tramo of [fila, ...ramas]) {
            if (tramo.acciones?.some(a => !acciones.includes(a)))
                return 'Selecciona acciones disponibles de esta creación.';
            for (const campo of CAMPOS_VINCULOS) {
                const ids = tramo[campo] || [];
                const tipo = campo === 'pasivas' ? 'pasiva' : 'habilidad';
                if (ids.length > 20 || new Set(ids).size !== ids.length || ids.some(ref => ref === id || !catalogo.some(f => f.id === ref && f.tipo_creacion === tipo && !f.ligado_al_alma && !f.personal_de)))
                    return 'Selecciona hasta 20 creaciones disponibles por desbloqueo.';
            }
            if (Object.entries(tramo.stats || {}).some(([k, v]) => !/^[a-z_][a-z0-9_]{0,63}$/.test(k) || ['nivel', 'exp_total', 'experiencia'].includes(k) || !Number.isFinite(v) || Math.abs(v) > 1000))
                return 'Revisa los bonos de nivel. Cada bono debe estar entre −1000 y 1000.';
        }
    }
    return null;
}
function sortearNivel(min, max, rng = Math.random) {
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min)
        throw Error('El nivel máximo debe ser igual o mayor que el mínimo.');
    return min === max ? min : Math.min(max, min + Math.floor(rng() * (max - min + 1)));
}

return { resolverNiveles };
})();
const { patronDesde, validarPatron, validarOrigenPatron, patronDelLanzador, patronEnCasilla, trazoPatron } = (() => {
const MAX_RADIO_PATRON = 6;
function validarPatron(v) {
    if (!v || typeof v !== 'object')
        return 'Dibuja al menos una casilla para el área personalizada.';
    const p = v, lado = 2 * MAX_RADIO_PATRON + 1;
    if (p.orientacion !== 'fija' && p.orientacion !== 'apuntar')
        return 'Elige una orientación válida para el patrón.';
    if (!Array.isArray(p.casillas) || p.casillas.length < 1 || p.casillas.length > lado * lado)
        return 'Dibuja al menos una casilla para el área personalizada.';
    const marcadas = new Set();
    for (const c of p.casillas) {
        if (!c || !Number.isInteger(c.x) || !Number.isInteger(c.y) || Math.abs(c.x) > MAX_RADIO_PATRON || Math.abs(c.y) > MAX_RADIO_PATRON)
            return 'El patrón excede la cuadrícula del lanzador.';
        const k = c.x + ',' + c.y;
        if (marcadas.has(k))
            return 'El patrón contiene casillas duplicadas.';
        marcadas.add(k);
    }
    return null;
}
const DIRECCIONES_PATRON = [
    { nombre: 'Este', signo: '→', x: 1, y: 0 }, { nombre: 'Sureste', signo: '↘', x: 1, y: 1 },
    { nombre: 'Sur', signo: '↓', x: 0, y: 1 }, { nombre: 'Suroeste', signo: '↙', x: -1, y: 1 },
    { nombre: 'Oeste', signo: '←', x: -1, y: 0 }, { nombre: 'Noroeste', signo: '↖', x: -1, y: -1 },
    { nombre: 'Norte', signo: '↑', x: 0, y: -1 }, { nombre: 'Noreste', signo: '↗', x: 1, y: -1 },
];
const patronEnV = () => [{ x: 0, y: 0 }, ...[1, 2, 3].flatMap(x => [{ x, y: -x }, { x, y: x }])];
const redondear = (v) => v < 0 ? -Math.round(-v) : Math.round(v);
/** La derecha es el frente del dibujo. El puntero selecciona el octante más cercano. */
function girarPatron(c, origen, direccion) {
    const dx = direccion.x - origen.x, dy = direccion.y - origen.y;
    const giro = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
    const { x, y } = c, r = Math.max(Math.abs(x), Math.abs(y));
    if (!r || !giro)
        return c;
    // Desplaza cada casilla dentro de su anillo cuadrado. Una rotación es biyectiva:
    // al girar en diagonal no se fusionan casillas, no se abren huecos y no aumenta el alcance.
    const indice = x === r && y >= 0 ? y : y === r ? 2 * r - x : x === -r ? 4 * r - y : y === -r ? 6 * r + x : 8 * r + y;
    const t = (indice + giro * r) % (8 * r);
    return t <= r ? { x: r, y: t } : t <= 3 * r ? { x: 2 * r - t, y: r } : t <= 5 * r ? { x: -r, y: 4 * r - t } : t <= 7 * r ? { x: t - 6 * r, y: -r } : { x: r, y: t - 8 * r };
}
function patronDesde(p, origen, direccion, d) {
    if (validarPatron(p))
        return [];
    const resultado = new Map();
    for (const c of p.casillas) {
        const r = p.orientacion === 'apuntar' ? girarPatron(c, origen, direccion) : c;
        const x = origen.x + r.x, y = origen.y + r.y;
        if (x >= 0 && y >= 0 && x < d.columnas && y < d.filas)
            resultado.set(x + ',' + y, { x, y });
    }
    return [...resultado.values()];
}
/** Prevalece la casilla bajo el puntero; el clic queda como respaldo táctil. */
function direccionVistaPatron(ancla, hover, confirmada) {
    const p = hover ?? confirmada;
    return ancla && p && (ancla.x !== p.x || ancla.y !== p.y) ? p : null;
}
/** Conecta muestras sucesivas del arrastre para que un gesto rápido no deje huecos. */
function trazoPatron(desde, hasta) {
    const dx = hasta.x - desde.x, dy = hasta.y - desde.y, n = Math.max(Math.abs(dx), Math.abs(dy));
    return n ? Array.from({ length: n + 1 }, (_, i) => ({ x: desde.x + redondear(dx * i / n), y: desde.y + redondear(dy * i / n) })) : [desde];
}
/** El dibujo nace del lanzador (comportamiento clásico) cuando no declara otro origen. */
function patronDelLanzador(t) {
    return t?.forma === 'personalizada' && (!t.origen_area || t.origen_area === 'lanzador');
}
/** Coloca un dibujo sobre un ancla distinta del lanzador (casilla apuntada, aterrizaje o final de un dash).
 *  «Apuntar» orienta el frente (→) según la dirección lanzador → ancla. */
function patronEnCasilla(p, desde, ancla, d) {
    return patronDesde(p, ancla, { x: ancla.x + (ancla.x - desde.x), y: ancla.y + (ancla.y - desde.y) }, d);
}
/** Reglas del dibujo libre según dónde se ancla. Compartida por la Forja y el motor. */
function validarOrigenPatron(t, e) {
    if (t.tamano !== 0 || e.portal || e.efecto === 'desplazamiento')
        return 'El área dibujada no admite tamaño, portales ni acciones de solo desplazamiento.';
    const origen = t.origen_area || 'lanzador';
    if (origen === 'lanzador' && (t.alcance !== 0 || t.movimiento_lanzador))
        return 'Un dibujo que nace del lanzador no tiene alcance de lanzamiento ni lo mueve.';
    if (origen === 'objetivo' && (t.alcance < 1 || t.movimiento_lanzador))
        return 'Un dibujo lanzado a distancia necesita al menos 1 casilla de alcance y no mueve al lanzador.';
    return null;
}

return { patronDesde, validarPatron, validarOrigenPatron, patronDelLanzador, patronEnCasilla, trazoPatron };
})();
const { huellaDe, casillasHuella, claveHuella, cabeHuella, distanciaHuellas, distanciaAtaque, origenDelBloque, bloqueDe, validarHuella } = (() => {
const MAX_HUELLA = 6;
function huellaValida(v) {
    if (!v || typeof v !== 'object')
        return false;
    const h = v;
    return [h.ancho, h.alto].every(n => Number.isInteger(n) && n >= 1 && n <= MAX_HUELLA);
}
/** Una huella no declarada hereda 1 × 1, la especie o el cuerpo base según el contexto. */
function validarHuella(v) {
    return v === undefined || huellaValida(v) ? null : `El ancho y el alto deben ser enteros de 1 a ${MAX_HUELLA} casillas.`;
}
function normalizarHuella(v) {
    return huellaValida(v) ? { ancho: v.ancho, alto: v.alto } : { ancho: 1, alto: 1 };
}
const huellaDe = (m) => normalizarHuella(m.transformacion?.huella ?? m.configuracion?.huella ?? m.huella);
function casillasHuella(m, p) {
    if (!p)
        return [];
    const { ancho, alto } = huellaDe(m), r = [];
    for (let y = 0; y < alto; y++)
        for (let x = 0; x < ancho; x++)
            r.push({ x: p.x + x, y: p.y + y });
    return r;
}
const claveHuella = ({ x, y }) => x + ',' + y;
/** Cuadrícula de la ficha, anclada en su esquina superior izquierda. */
function bloqueDe(m, origen, p) {
    const { ancho, alto } = huellaDe(m);
    return { x: Math.floor((p.x - origen.x) / ancho), y: Math.floor((p.y - origen.y) / alto) };
}
function origenDelBloque(m, origen, bloque) {
    const { ancho, alto } = huellaDe(m);
    return { x: origen.x + bloque.x * ancho, y: origen.y + bloque.y * alto };
}
function distanciaAtaque(a, pa, b, pb) {
    if (!pa || !pb)
        return Infinity;
    const { ancho, alto } = huellaDe(b), min = bloqueDe(a, pa, pb);
    const max = bloqueDe(a, pa, { x: pb.x + ancho - 1, y: pb.y + alto - 1 });
    return Math.max(0, min.x, -max.x) + Math.max(0, min.y, -max.y);
}
function cabeHuella(m, p, c, bloqueada) {
    return !!p && Number.isInteger(p.x) && Number.isInteger(p.y) && casillasHuella(m, p).every(q => q.x >= 0 && q.y >= 0 && q.x < c.columnas && q.y < c.filas && !bloqueada(q));
}
function distanciaHuellas(a, pa, b, pb) {
    if (!pa || !pb)
        return Infinity;
    const h = huellaDe(a), j = huellaDe(b);
    return Math.max(0, pa.x - pb.x - j.ancho + 1, pb.x - pa.x - h.ancho + 1) + Math.max(0, pa.y - pb.y - j.alto + 1, pb.y - pa.y - h.alto + 1);
}

return { huellaDe, casillasHuella, claveHuella, cabeHuella, distanciaHuellas, distanciaAtaque, origenDelBloque, bloqueDe, validarHuella };
})();
const { activarTransformacion, cambiarEtapaTransformacion, terminarTransformacion, avanzarTurnoTransformacion, danarTransformado, forzarPosesion } = (() => {
const { validarHuella } = (() => {
const MAX_HUELLA = 6;
function huellaValida(v) {
    if (!v || typeof v !== 'object')
        return false;
    const h = v;
    return [h.ancho, h.alto].every(n => Number.isInteger(n) && n >= 1 && n <= MAX_HUELLA);
}
/** Una huella no declarada hereda 1 × 1, la especie o el cuerpo base según el contexto. */
function validarHuella(v) {
    return v === undefined || huellaValida(v) ? null : `El ancho y el alto deben ser enteros de 1 a ${MAX_HUELLA} casillas.`;
}
function normalizarHuella(v) {
    return huellaValida(v) ? { ancho: v.ancho, alto: v.alto } : { ancho: 1, alto: 1 };
}
const huellaDe = (m) => normalizarHuella(m.transformacion?.huella ?? m.configuracion?.huella ?? m.huella);
function casillasHuella(m, p) {
    if (!p)
        return [];
    const { ancho, alto } = huellaDe(m), r = [];
    for (let y = 0; y < alto; y++)
        for (let x = 0; x < ancho; x++)
            r.push({ x: p.x + x, y: p.y + y });
    return r;
}
const claveHuella = ({ x, y }) => x + ',' + y;
/** Cuadrícula de la ficha, anclada en su esquina superior izquierda. */
function bloqueDe(m, origen, p) {
    const { ancho, alto } = huellaDe(m);
    return { x: Math.floor((p.x - origen.x) / ancho), y: Math.floor((p.y - origen.y) / alto) };
}
function origenDelBloque(m, origen, bloque) {
    const { ancho, alto } = huellaDe(m);
    return { x: origen.x + bloque.x * ancho, y: origen.y + bloque.y * alto };
}
function distanciaAtaque(a, pa, b, pb) {
    if (!pa || !pb)
        return Infinity;
    const { ancho, alto } = huellaDe(b), min = bloqueDe(a, pa, pb);
    const max = bloqueDe(a, pa, { x: pb.x + ancho - 1, y: pb.y + alto - 1 });
    return Math.max(0, min.x, -max.x) + Math.max(0, min.y, -max.y);
}
function cabeHuella(m, p, c, bloqueada) {
    return !!p && Number.isInteger(p.x) && Number.isInteger(p.y) && casillasHuella(m, p).every(q => q.x >= 0 && q.y >= 0 && q.x < c.columnas && q.y < c.filas && !bloqueada(q));
}
function distanciaHuellas(a, pa, b, pb) {
    if (!pa || !pb)
        return Infinity;
    const h = huellaDe(a), j = huellaDe(b);
    return Math.max(0, pa.x - pb.x - j.ancho + 1, pb.x - pa.x - h.ancho + 1) + Math.max(0, pa.y - pb.y - j.alto + 1, pb.y - pa.y - h.alto + 1);
}

return { validarHuella };
})();
const EMPUJE_HUELLA_INICIAL = { cantidad: 1, caras: 4 };
function validarEmpujeHuella(valor) {
    if (valor === undefined)
        return null;
    if (!valor || typeof valor !== 'object')
        return 'Configura el empuje del crecimiento.';
    const { cantidad, caras } = valor;
    if (!Number.isInteger(cantidad) || cantidad < 0 || cantidad > 20)
        return 'El empuje admite de 0 a 20 dados de daño.';
    if (!Number.isInteger(caras) || caras < 2 || caras > 100)
        return 'Los dados del empuje deben tener entre 2 y 100 caras.';
    return null;
}
function maxVidaForma(stats) {
    return Math.max(1, Math.trunc(stats.vida ?? stats.hp ?? 1));
}
function comprobarEtapa(d, id) {
    const e = d.etapas.find(e => e.id === id);
    if (!e)
        throw Error('La etapa no pertenece a esta transformación.');
    const error = validarHuella(e.huella) || validarEmpujeHuella(e.empuje_huella);
    if (error)
        throw Error(error);
    return e;
}
function activarTransformacion(actor, def, etapaId = def.etapas[0]?.id) {
    if (!etapaId)
        throw Error('La transformación necesita al menos una etapa.');
    if (actor.transformacion)
        throw Error('Ya hay una transformación activa.');
    if (actor.transformaciones_usadas?.includes(def.id))
        throw Error('Esta transformación ya se utilizó en la partida.');
    const etapa = comprobarEtapa(def, etapaId);
    if (etapa.descontrolada)
        throw Error('La etapa descontrolada solo se activa mediante la posesión.');
    const coste = Math.max(0, def.coste_ph ?? 0);
    if (actor.ph < coste)
        throw Error('PH insuficiente.');
    const original = { ...actor.stats };
    const stats = { ...original, ...etapa.stats };
    const forma = def.tipo === 'forma';
    const activa = {
        definicion_id: def.id, tipo: def.tipo, etapa_id: etapa.id, imagen_etapa: etapa.imagen_url || undefined, vfx: etapa.vfx, huella: etapa.huella, empuje_huella: etapa.empuje_huella,
        stats_originales: original, vida_original: actor.vida,
        vida_forma: forma ? maxVidaForma(stats) : actor.vida,
        turnos_restantes: def.duracion_turnos && def.duracion_turnos > 0 ? def.duracion_turnos : null
    };
    return { ...actor, stats, vida: forma ? activa.vida_forma : actor.vida, ph: actor.ph - coste,
        transformacion: activa, transformaciones_usadas: [...(actor.transformaciones_usadas ?? []), def.id] };
}
function cambiarEtapaTransformacion(actor, def, etapaId) {
    const activa = actor.transformacion;
    if (!activa || activa.definicion_id !== def.id)
        throw Error('Esta transformación no está activa.');
    const etapa = comprobarEtapa(def, etapaId);
    if (etapa.descontrolada)
        throw Error('La posesión no puede activarse manualmente.');
    const stats = { ...activa.stats_originales, ...etapa.stats };
    // El avance de etapa no regenera HP. En forma, la vida restante se limita
    // al nuevo máximo; en poder, la vida real permanece intacta.
    const vida = activa.tipo === 'forma' ? Math.min(actor.vida, maxVidaForma(stats)) : actor.vida;
    return { ...actor, stats, vida, transformacion: { ...activa, etapa_id: etapaId, imagen_etapa: etapa.imagen_url || undefined, vfx: etapa.vfx, huella: etapa.huella, empuje_huella: etapa.empuje_huella, vida_forma: vida } };
}
/** Activación automática y forzada por una salvación fallida; ignora el límite
 * de uso manual y los costes, pero no hace que el jugador pierda su ficha base. */
function forzarPosesion(actor, def, etapaId) {
    const etapa = comprobarEtapa(def, etapaId);
    if (!etapa.descontrolada)
        throw Error('La etapa elegida no es descontrolada.');
    const originales = { ...(actor.transformacion?.stats_originales || actor.stats) };
    const stats = { ...originales, ...etapa.stats };
    if (etapa.vida_maxima_posesion !== undefined)
        stats.vida = etapa.vida_maxima_posesion;
    const max = Math.max(1, Math.trunc(stats.vida ?? stats.hp ?? 1));
    const curacion = Math.max(0, Math.trunc(etapa.curacion_entrada || 0));
    const vida = Math.max(1, Math.min(max, actor.vida + curacion));
    const activa = {
        definicion_id: def.id, tipo: 'poder', etapa_id: etapa.id, imagen_etapa: etapa.imagen_url || undefined, vfx: etapa.vfx, huella: etapa.huella, empuje_huella: etapa.empuje_huella,
        descontrolada: true, vida_maxima_alterada: true,
        stats_originales: originales, vida_original: actor.transformacion?.vida_original ?? actor.vida,
        vida_forma: vida, turnos_restantes: null
    };
    const usadas = new Set([...(actor.transformaciones_usadas || []), def.id]);
    return { ...actor, stats, vida, transformacion: activa, transformaciones_usadas: [...usadas] };
}
function terminarTransformacion(actor) {
    const activa = actor.transformacion;
    if (!activa)
        return actor;
    const vida = activa.tipo === 'forma' ? activa.vida_original : actor.vida;
    return { ...actor, stats: { ...activa.stats_originales }, vida, transformacion: null };
}
function danarTransformado(actor, dano) {
    const cantidad = Math.max(0, Math.trunc(dano));
    const vida = Math.max(0, actor.vida - cantidad);
    const nuevo = { ...actor, vida };
    if (vida > 0)
        return { actor: nuevo, muerto: false, forma_rota: false };
    if (actor.transformacion?.tipo === 'forma')
        return { actor: terminarTransformacion(nuevo), muerto: false, forma_rota: true };
    return { actor: nuevo, muerto: true, forma_rota: false };
}
function avanzarTurnoTransformacion(actor) {
    const activa = actor.transformacion;
    if (!activa || activa.turnos_restantes === null)
        return actor;
    if (activa.turnos_restantes <= 1)
        return terminarTransformacion(actor);
    return { ...actor, transformacion: { ...activa, turnos_restantes: activa.turnos_restantes - 1 } };
}

return { activarTransformacion, cambiarEtapaTransformacion, terminarTransformacion, avanzarTurnoTransformacion, danarTransformado, forzarPosesion };
})();
const { ID_REALIDAD, formasAlcanzables, transicionEntre } = (() => {
/** Id reservado de la realidad (el cuerpo original). `slugForma` nunca lo produce. */
const ID_REALIDAD = '_realidad';
function slugForma(nombre) {
    const base = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48);
    return /^[a-z_]/.test(base) ? base : 'forma' + (base ? '_' + base : '');
}
function idLibre(usados, base) {
    const set = new Set(usados);
    if (!set.has(base))
        return base;
    let n = 2;
    while (set.has(`${base}_${n}`))
        n++;
    return `${base}_${n}`;
}
function crearForma(grafo, datos) {
    const nombre = datos.nombre?.trim();
    if (!nombre)
        return { ok: false, error: 'La forma necesita un nombre.' };
    const id = idLibre(grafo.formas.map(f => f.id), slugForma(nombre));
    const forma = { id, nombre, estadisticas: { ...(datos.estadisticas || {}) }, poderes: [], ...(datos.es_realidad ? { es_realidad: true } : {}) };
    return { ok: true, id, grafo: { ...grafo, formas: [...grafo.formas, forma] } };
}
function renombrarForma(grafo, id, nombre) {
    const limpio = nombre?.trim();
    if (!limpio)
        return { ok: false, error: 'La forma necesita un nombre.' };
    if (!grafo.formas.some(f => f.id === id))
        return { ok: false, error: 'La forma no existe.' };
    return { ok: true, grafo: { ...grafo, formas: grafo.formas.map(f => f.id === id ? { ...f, nombre: limpio } : f) } };
}
function conectar(grafo, desde, hasta, sentido) {
    if (desde === hasta)
        return { ok: false, error: 'Una forma no puede conectarse consigo misma.' };
    if (!grafo.formas.some(f => f.id === desde) || !grafo.formas.some(f => f.id === hasta))
        return { ok: false, error: 'Las dos formas deben existir.' };
    if (sentido !== 'ambos' && sentido !== 'uno')
        return { ok: false, error: 'Sentido de transición inválido.' };
    const repetida = grafo.transiciones.some(t => (t.desde === desde && t.hasta === hasta) || (t.sentido === 'ambos' && t.desde === hasta && t.hasta === desde));
    if (repetida)
        return { ok: false, error: 'Esas formas ya están conectadas.' };
    // Conectar al revés un paso de cadena lo convierte en cambio libre, sin un segundo cable.
    const inversa = grafo.transiciones.find(t => t.desde === hasta && t.hasta === desde);
    if (inversa)
        return { ok: true, id: inversa.id, grafo: { ...grafo, transiciones: grafo.transiciones.map(t => t === inversa ? { ...t, sentido: 'ambos' } : t) } };
    const id = idLibre(grafo.transiciones.map(t => t.id), `${desde}__${hasta}`);
    return { ok: true, id, grafo: { ...grafo, transiciones: [...grafo.transiciones, { id, desde, hasta, sentido }] } };
}
/** Formas a las que se llega desde la realidad siguiendo transiciones. */
/** Las formas que toman el control se alcanzan solas (posesión), sin cable; y desde
 * ellas no se sigue avanzando, porque el jugador no puede actuar mientras dominan. */
function alcanzablesDesdeRealidad(grafo, realidad) {
    const control = new Set(grafo.formas.filter(f => f.control).map(f => f.id));
    const vistos = new Set([realidad, ...control]), cola = [realidad];
    while (cola.length) {
        const actual = cola.shift();
        for (const siguiente of salidas(grafo, actual))
            if (!vistos.has(siguiente)) {
                vistos.add(siguiente);
                if (!control.has(siguiente))
                    cola.push(siguiente);
            }
    }
    return vistos;
}
/** Ids de las formas a las que no se puede llegar desde la realidad (todas). */
function formasHuerfanas(grafo) {
    const realidad = grafo.formas.find(f => f.es_realidad);
    if (!realidad)
        return [];
    const alcanzables = alcanzablesDesdeRealidad(grafo, realidad.id);
    return grafo.formas.filter(f => !alcanzables.has(f.id)).map(f => f.id);
}
/** Destinos directos de una forma según las transiciones dibujadas. */
function salidas(grafo, desde) {
    return grafo.transiciones.flatMap(t => t.desde === desde ? [t.hasta] : t.sentido === 'ambos' && t.hasta === desde ? [t.desde] : []);
}
/** Devuelve un mensaje de error o `null`. La vuelta a la realidad es implícita,
 * así que ninguna forma queda sin salida; lo que sí falla es una forma a la que
 * no se puede llegar (huérfana), o un grafo sin una única realidad. */
function validarGrafo(grafo) {
    if (!grafo || !Array.isArray(grafo.formas) || !Array.isArray(grafo.transiciones))
        return 'Transformación sin formas.';
    const ids = new Set(grafo.formas.map(f => f.id));
    if (ids.size !== grafo.formas.length || grafo.formas.some(f => !f.id))
        return 'Cada forma necesita un identificador distinto.';
    const realidades = grafo.formas.filter(f => f.es_realidad);
    if (realidades.length !== 1)
        return realidades.length ? 'Solo puede haber una forma de realidad.' : 'Marca una forma como realidad (la forma base).';
    for (const t of grafo.transiciones) {
        if (!ids.has(t.desde) || !ids.has(t.hasta))
            return 'Una transición apunta a una forma que no existe.';
        if (t.desde === t.hasta)
            return 'Una forma no puede conectarse consigo misma.';
        if (t.sentido !== 'ambos' && t.sentido !== 'uno')
            return 'Sentido de transición inválido.';
        const coste = t.coste;
        if (coste !== undefined && (!coste || typeof coste !== 'object' || ['ph', 'fatiga'].some(k => coste[k] !== undefined && (!Number.isInteger(coste[k]) || coste[k] < 0 || coste[k] > 1000))))
            return 'El coste de una transición va de 0 a 1000 PH o fatiga.';
    }
    if (grafo.transiciones.length > 100)
        return 'Máximo 100 transiciones por transformación.';
    const huerfanas = formasHuerfanas(grafo).map(id => grafo.formas.find(f => f.id === id).nombre);
    if (huerfanas.length)
        return `${huerfanas.join(', ')}: no hay ninguna transición que lleve a ${huerfanas.length === 1 ? 'esta forma' : 'estas formas'}.`;
    return null;
}
/** Formas a las que se puede ir en un paso desde `desde`. Las cadenas no se
 * saltan pasos. Incluye siempre la realidad (vuelta implícita), también desde
 * una forma que toma el control: quién puede activarla lo decide el motor. */
function formasAlcanzables(grafo, desde) {
    const realidad = grafo.formas.find(f => f.es_realidad)?.id;
    const destinos = new Set(salidas(grafo, desde));
    if (realidad && desde !== realidad)
        destinos.add(realidad);
    destinos.delete(desde);
    return [...destinos].filter(id => grafo.formas.some(f => f.id === id));
}
/** Transición directa entre dos formas (para leer su coste), si existe. */
function transicionEntre(grafo, desde, hasta) {
    return grafo.transiciones.find(t => (t.desde === desde && t.hasta === hasta) || (t.sentido === 'ambos' && t.desde === hasta && t.hasta === desde));
}
function quitarForma(grafo, id) {
    const forma = grafo.formas.find(f => f.id === id);
    if (!forma)
        return { ok: false, error: 'La forma no existe.' };
    if (forma.es_realidad)
        return { ok: false, error: 'La forma base no se puede quitar: siempre hay vuelta a la realidad.' };
    const transiciones = grafo.transiciones.filter(t => t.desde !== id && t.hasta !== id);
    // Un eslabón de cadena (una entrada y una salida «uno») se quita cerrando el hueco.
    const entradas = grafo.transiciones.filter(t => t.hasta === id || (t.sentido === 'ambos' && t.desde === id));
    const salen = grafo.transiciones.filter(t => t.desde === id || (t.sentido === 'ambos' && t.hasta === id));
    if (entradas.length === 1 && salen.length === 1 && entradas[0].sentido === 'uno' && salen[0].sentido === 'uno') {
        const desde = entradas[0].desde, hasta = salen[0].hasta;
        if (desde !== hasta && !transiciones.some(t => t.desde === desde && t.hasta === hasta))
            transiciones.push({ id: idLibre(transiciones.map(t => t.id), `${desde}__${hasta}`), desde, hasta, sentido: 'uno' });
    }
    return { ok: true, grafo: { formas: grafo.formas.filter(f => f.id !== id), transiciones } };
}
function quitarTransicion(grafo, id) {
    if (!grafo.transiciones.some(t => t.id === id))
        return { ok: false, error: 'La conexión no existe.' };
    return { ok: true, grafo: { ...grafo, transiciones: grafo.transiciones.filter(t => t.id !== id) } };
}
/** Cambia sentido o coste de una transición. Un coste vacío (o a cero) se elimina. */
function actualizarTransicion(grafo, id, cambio) {
    if (!grafo.transiciones.some(t => t.id === id))
        return { ok: false, error: 'La conexión no existe.' };
    return { ok: true, grafo: { ...grafo, transiciones: grafo.transiciones.map(t => {
                if (t.id !== id)
                    return t;
                const siguiente = { ...t, ...cambio };
                const coste = Object.fromEntries(Object.entries(siguiente.coste || {}).filter(([, v]) => typeof v === 'number' && v > 0));
                if (Object.keys(coste).length)
                    siguiente.coste = coste;
                else
                    delete siguiente.coste;
                return siguiente;
            }) } };
}
/** Celda de cada forma en el lienzo: columna = pasos desde la realidad; las que no
 * se alcanzan van a una columna final. Ninguna celda se repite. */
function disposicion(grafo) {
    const realidad = grafo.formas.find(f => f.es_realidad)?.id;
    const nivel = new Map();
    if (realidad) {
        nivel.set(realidad, 0);
        const cola = [realidad];
        while (cola.length) {
            const actual = cola.shift();
            for (const s of salidas(grafo, actual))
                if (!nivel.has(s)) {
                    nivel.set(s, nivel.get(actual) + 1);
                    cola.push(s);
                }
        }
    }
    const ultima = Math.max(0, ...nivel.values()) + 1;
    const filas = new Map(), celdas = {};
    for (const f of grafo.formas) {
        const columna = nivel.get(f.id) ?? ultima, fila = filas.get(columna) ?? 0;
        filas.set(columna, fila + 1);
        celdas[f.id] = { columna, fila };
    }
    return celdas;
}

return { ID_REALIDAD, formasAlcanzables, transicionEntre };
})();
const { migrarTransformacion } = (() => {
/**
 * Conversión entre la definición guardada (`etapas`) y el grafo de formas.
 * Las etapas son las formas; la realidad es el cuerpo original (no se guarda).
 * Sin `transiciones` guardadas, una definición es la cadena lineal de siempre.
 */
const { ID_REALIDAD, idLibre } = (() => {
/** Id reservado de la realidad (el cuerpo original). `slugForma` nunca lo produce. */
const ID_REALIDAD = '_realidad';
function slugForma(nombre) {
    const base = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48);
    return /^[a-z_]/.test(base) ? base : 'forma' + (base ? '_' + base : '');
}
function idLibre(usados, base) {
    const set = new Set(usados);
    if (!set.has(base))
        return base;
    let n = 2;
    while (set.has(`${base}_${n}`))
        n++;
    return `${base}_${n}`;
}
function crearForma(grafo, datos) {
    const nombre = datos.nombre?.trim();
    if (!nombre)
        return { ok: false, error: 'La forma necesita un nombre.' };
    const id = idLibre(grafo.formas.map(f => f.id), slugForma(nombre));
    const forma = { id, nombre, estadisticas: { ...(datos.estadisticas || {}) }, poderes: [], ...(datos.es_realidad ? { es_realidad: true } : {}) };
    return { ok: true, id, grafo: { ...grafo, formas: [...grafo.formas, forma] } };
}
function renombrarForma(grafo, id, nombre) {
    const limpio = nombre?.trim();
    if (!limpio)
        return { ok: false, error: 'La forma necesita un nombre.' };
    if (!grafo.formas.some(f => f.id === id))
        return { ok: false, error: 'La forma no existe.' };
    return { ok: true, grafo: { ...grafo, formas: grafo.formas.map(f => f.id === id ? { ...f, nombre: limpio } : f) } };
}
function conectar(grafo, desde, hasta, sentido) {
    if (desde === hasta)
        return { ok: false, error: 'Una forma no puede conectarse consigo misma.' };
    if (!grafo.formas.some(f => f.id === desde) || !grafo.formas.some(f => f.id === hasta))
        return { ok: false, error: 'Las dos formas deben existir.' };
    if (sentido !== 'ambos' && sentido !== 'uno')
        return { ok: false, error: 'Sentido de transición inválido.' };
    const repetida = grafo.transiciones.some(t => (t.desde === desde && t.hasta === hasta) || (t.sentido === 'ambos' && t.desde === hasta && t.hasta === desde));
    if (repetida)
        return { ok: false, error: 'Esas formas ya están conectadas.' };
    // Conectar al revés un paso de cadena lo convierte en cambio libre, sin un segundo cable.
    const inversa = grafo.transiciones.find(t => t.desde === hasta && t.hasta === desde);
    if (inversa)
        return { ok: true, id: inversa.id, grafo: { ...grafo, transiciones: grafo.transiciones.map(t => t === inversa ? { ...t, sentido: 'ambos' } : t) } };
    const id = idLibre(grafo.transiciones.map(t => t.id), `${desde}__${hasta}`);
    return { ok: true, id, grafo: { ...grafo, transiciones: [...grafo.transiciones, { id, desde, hasta, sentido }] } };
}
/** Formas a las que se llega desde la realidad siguiendo transiciones. */
/** Las formas que toman el control se alcanzan solas (posesión), sin cable; y desde
 * ellas no se sigue avanzando, porque el jugador no puede actuar mientras dominan. */
function alcanzablesDesdeRealidad(grafo, realidad) {
    const control = new Set(grafo.formas.filter(f => f.control).map(f => f.id));
    const vistos = new Set([realidad, ...control]), cola = [realidad];
    while (cola.length) {
        const actual = cola.shift();
        for (const siguiente of salidas(grafo, actual))
            if (!vistos.has(siguiente)) {
                vistos.add(siguiente);
                if (!control.has(siguiente))
                    cola.push(siguiente);
            }
    }
    return vistos;
}
/** Ids de las formas a las que no se puede llegar desde la realidad (todas). */
function formasHuerfanas(grafo) {
    const realidad = grafo.formas.find(f => f.es_realidad);
    if (!realidad)
        return [];
    const alcanzables = alcanzablesDesdeRealidad(grafo, realidad.id);
    return grafo.formas.filter(f => !alcanzables.has(f.id)).map(f => f.id);
}
/** Destinos directos de una forma según las transiciones dibujadas. */
function salidas(grafo, desde) {
    return grafo.transiciones.flatMap(t => t.desde === desde ? [t.hasta] : t.sentido === 'ambos' && t.hasta === desde ? [t.desde] : []);
}
/** Devuelve un mensaje de error o `null`. La vuelta a la realidad es implícita,
 * así que ninguna forma queda sin salida; lo que sí falla es una forma a la que
 * no se puede llegar (huérfana), o un grafo sin una única realidad. */
function validarGrafo(grafo) {
    if (!grafo || !Array.isArray(grafo.formas) || !Array.isArray(grafo.transiciones))
        return 'Transformación sin formas.';
    const ids = new Set(grafo.formas.map(f => f.id));
    if (ids.size !== grafo.formas.length || grafo.formas.some(f => !f.id))
        return 'Cada forma necesita un identificador distinto.';
    const realidades = grafo.formas.filter(f => f.es_realidad);
    if (realidades.length !== 1)
        return realidades.length ? 'Solo puede haber una forma de realidad.' : 'Marca una forma como realidad (la forma base).';
    for (const t of grafo.transiciones) {
        if (!ids.has(t.desde) || !ids.has(t.hasta))
            return 'Una transición apunta a una forma que no existe.';
        if (t.desde === t.hasta)
            return 'Una forma no puede conectarse consigo misma.';
        if (t.sentido !== 'ambos' && t.sentido !== 'uno')
            return 'Sentido de transición inválido.';
        const coste = t.coste;
        if (coste !== undefined && (!coste || typeof coste !== 'object' || ['ph', 'fatiga'].some(k => coste[k] !== undefined && (!Number.isInteger(coste[k]) || coste[k] < 0 || coste[k] > 1000))))
            return 'El coste de una transición va de 0 a 1000 PH o fatiga.';
    }
    if (grafo.transiciones.length > 100)
        return 'Máximo 100 transiciones por transformación.';
    const huerfanas = formasHuerfanas(grafo).map(id => grafo.formas.find(f => f.id === id).nombre);
    if (huerfanas.length)
        return `${huerfanas.join(', ')}: no hay ninguna transición que lleve a ${huerfanas.length === 1 ? 'esta forma' : 'estas formas'}.`;
    return null;
}
/** Formas a las que se puede ir en un paso desde `desde`. Las cadenas no se
 * saltan pasos. Incluye siempre la realidad (vuelta implícita), también desde
 * una forma que toma el control: quién puede activarla lo decide el motor. */
function formasAlcanzables(grafo, desde) {
    const realidad = grafo.formas.find(f => f.es_realidad)?.id;
    const destinos = new Set(salidas(grafo, desde));
    if (realidad && desde !== realidad)
        destinos.add(realidad);
    destinos.delete(desde);
    return [...destinos].filter(id => grafo.formas.some(f => f.id === id));
}
/** Transición directa entre dos formas (para leer su coste), si existe. */
function transicionEntre(grafo, desde, hasta) {
    return grafo.transiciones.find(t => (t.desde === desde && t.hasta === hasta) || (t.sentido === 'ambos' && t.desde === hasta && t.hasta === desde));
}
function quitarForma(grafo, id) {
    const forma = grafo.formas.find(f => f.id === id);
    if (!forma)
        return { ok: false, error: 'La forma no existe.' };
    if (forma.es_realidad)
        return { ok: false, error: 'La forma base no se puede quitar: siempre hay vuelta a la realidad.' };
    const transiciones = grafo.transiciones.filter(t => t.desde !== id && t.hasta !== id);
    // Un eslabón de cadena (una entrada y una salida «uno») se quita cerrando el hueco.
    const entradas = grafo.transiciones.filter(t => t.hasta === id || (t.sentido === 'ambos' && t.desde === id));
    const salen = grafo.transiciones.filter(t => t.desde === id || (t.sentido === 'ambos' && t.hasta === id));
    if (entradas.length === 1 && salen.length === 1 && entradas[0].sentido === 'uno' && salen[0].sentido === 'uno') {
        const desde = entradas[0].desde, hasta = salen[0].hasta;
        if (desde !== hasta && !transiciones.some(t => t.desde === desde && t.hasta === hasta))
            transiciones.push({ id: idLibre(transiciones.map(t => t.id), `${desde}__${hasta}`), desde, hasta, sentido: 'uno' });
    }
    return { ok: true, grafo: { formas: grafo.formas.filter(f => f.id !== id), transiciones } };
}
function quitarTransicion(grafo, id) {
    if (!grafo.transiciones.some(t => t.id === id))
        return { ok: false, error: 'La conexión no existe.' };
    return { ok: true, grafo: { ...grafo, transiciones: grafo.transiciones.filter(t => t.id !== id) } };
}
/** Cambia sentido o coste de una transición. Un coste vacío (o a cero) se elimina. */
function actualizarTransicion(grafo, id, cambio) {
    if (!grafo.transiciones.some(t => t.id === id))
        return { ok: false, error: 'La conexión no existe.' };
    return { ok: true, grafo: { ...grafo, transiciones: grafo.transiciones.map(t => {
                if (t.id !== id)
                    return t;
                const siguiente = { ...t, ...cambio };
                const coste = Object.fromEntries(Object.entries(siguiente.coste || {}).filter(([, v]) => typeof v === 'number' && v > 0));
                if (Object.keys(coste).length)
                    siguiente.coste = coste;
                else
                    delete siguiente.coste;
                return siguiente;
            }) } };
}
/** Celda de cada forma en el lienzo: columna = pasos desde la realidad; las que no
 * se alcanzan van a una columna final. Ninguna celda se repite. */
function disposicion(grafo) {
    const realidad = grafo.formas.find(f => f.es_realidad)?.id;
    const nivel = new Map();
    if (realidad) {
        nivel.set(realidad, 0);
        const cola = [realidad];
        while (cola.length) {
            const actual = cola.shift();
            for (const s of salidas(grafo, actual))
                if (!nivel.has(s)) {
                    nivel.set(s, nivel.get(actual) + 1);
                    cola.push(s);
                }
        }
    }
    const ultima = Math.max(0, ...nivel.values()) + 1;
    const filas = new Map(), celdas = {};
    for (const f of grafo.formas) {
        const columna = nivel.get(f.id) ?? ultima, fila = filas.get(columna) ?? 0;
        filas.set(columna, fila + 1);
        celdas[f.id] = { columna, fila };
    }
    return celdas;
}

return { ID_REALIDAD, idLibre };
})();
/** Copia profunda de datos guardados (JSON): no depende de `structuredClone`. */
const copiar = (v) => JSON.parse(JSON.stringify(v));
const realidad = () => ({ id: ID_REALIDAD, nombre: 'Forma base', es_realidad: true, estadisticas: {}, poderes: [] });
/** La cadena lineal implícita de una definición sin transiciones. */
function cadenaLineal(ids) {
    return ids.map((id, i) => {
        const desde = i ? ids[i - 1] : ID_REALIDAD;
        return { id: `${desde}__${id}`, desde, hasta: id, sentido: 'uno' };
    });
}
function formaDeEtapa(etapa, id) {
    const { id: _id, nombre, stats, habilidades, imagen_url, descontrolada, ...extra } = etapa;
    return {
        id, nombre: nombre || id, estadisticas: { ...(stats || {}) }, poderes: [...(habilidades || [])],
        ...(imagen_url ? { apariencia: { imagen_url } } : {}),
        ...(descontrolada ? { control: true } : {}),
        ...(Object.keys(extra).length ? { extra: copiar(extra) } : {}),
    };
}
/** Convierte una transformación guardada en grafo. Nunca falla: sin etapas
 * devuelve solo la realidad; ids repetidos reciben sufijo sin perder datos. */
function migrarTransformacion(antigua) {
    const formas = [realidad()];
    const renombres = new Map();
    for (const etapa of antigua?.etapas || []) {
        const id = idLibre(formas.map(f => f.id), etapa.id || 'forma');
        if (!renombres.has(etapa.id))
            renombres.set(etapa.id, id);
        formas.push(formaDeEtapa(etapa, id));
    }
    const ids = formas.slice(1).map(f => f.id);
    const guardadas = antigua?.transiciones;
    const transiciones = guardadas?.length
        ? guardadas.map((t, i) => ({ ...t, id: t.id || `t${i + 1}` }))
        : cadenaLineal(ids);
    const posesion = antigua?.posesion ? { ...antigua.posesion, etapa_id: renombres.get(antigua.posesion.etapa_id) ?? antigua.posesion.etapa_id } : undefined;
    return { formas, transiciones, ...(posesion ? { posesion } : {}) };
}
function etapaDeForma(f) {
    return {
        ...copiar(f.extra || {}),
        id: f.id, nombre: f.nombre, stats: { ...f.estadisticas },
        ...(f.poderes.length ? { habilidades: [...f.poderes] } : {}),
        ...(f.apariencia?.imagen_url ? { imagen_url: f.apariencia.imagen_url } : {}),
        ...(f.control ? { descontrolada: true } : {}),
    };
}
const mismaCadena = (a, b) => a.length === b.length && a.every((t, i) => t.desde === b[i].desde && t.hasta === b[i].hasta && t.sentido === b[i].sentido && !t.coste && t.condicion === undefined);
/** Vuelve a la definición guardada. Si el grafo es la cadena lineal de sus
 * formas, no se guardan transiciones: los datos antiguos quedan idénticos. */
function grafoADefinicion(grafo, base) {
    const formas = grafo.formas.filter(f => !f.es_realidad);
    const etapas = formas.map(etapaDeForma);
    const { transiciones: _t, posesion: _p, ...resto } = base;
    const lineal = mismaCadena(grafo.transiciones, cadenaLineal(formas.map(f => f.id)));
    const posesion = grafo.posesion ?? base.posesion;
    return {
        ...resto, etapas,
        ...(lineal ? {} : { transiciones: grafo.transiciones.map(t => ({ ...t })) }),
        ...(posesion ? { posesion: { ...posesion } } : {}),
    };
}

return { migrarTransformacion };
})();
const { proyectarVista, desproyectar, proyectarRespuesta, reflejarRumbo } = (() => {
const reflejar = (p, d, ancho = 1) => ({ ...p, x: d.columnas - ancho - p.x });
const clave = (k, d) => { const [x, y] = k.split(',').map(Number); return `${d.columnas - 1 - x},${y}`; };
const OTRO = { jugador: 'enemigo', enemigo: 'jugador' };
/** Vista proyectada para `propio`. Nunca muta la entrada. */
function proyectarVista(vista, propio, o) {
    const v = JSON.parse(JSON.stringify(vista));
    const d = v.tablero || { columnas: v.mapa?.columnas || 10, filas: v.mapa?.filas || 10 };
    const yo = v.objetivos?.find(x => x.id === propio);
    for (const x of v.objetivos || []) {
        if (o.espejar && x.posicion)
            x.posicion = reflejar(x.posicion, d, x.huella?.ancho);
        if (o.espejar && x.rumbo)
            x.rumbo = reflejarRumbo(x.rumbo);
        if (x.id === propio)
            continue;
        if (o.intercambiar && yo && OTRO[x.bando])
            x.bando = OTRO[x.bando];
        if (o.ocultar) {
            x.nombre = '???';
            delete x.imagen_url;
        }
    }
    if (o.espejar) {
        const ancho = yo?.huella?.ancho ?? 1;
        if (v.alcanzables)
            v.alcanzables = Object.fromEntries(Object.entries(v.alcanzables).map(([k, n]) => { const [x, y] = k.split(',').map(Number), p = reflejar({ x, y }, d, ancho); return [p.x + ',' + p.y, n]; }));
        if (v.niebla)
            v.niebla.casillas = v.niebla.casillas.map(k => clave(k, d));
        if (v.niebla?.penumbra)
            v.niebla.penumbra = v.niebla.penumbra.map(k => clave(k, d));
        if (v.luz) {
            for (const x of v.luz.sombras || [])
                x.posicion = reflejar(x.posicion, d, x.huella?.ancho);
            for (const x of v.luz.ondas || [])
                x.celdas = x.celdas.map(k => clave(k, d));
            if (v.luz.focos)
                v.luz.focos = v.luz.focos.map(p => ({ ...p, ...reflejar(p, d) }));
            for (const x of v.luz.antorchas || [])
                x.posicion = reflejar(x.posicion, d);
        }
        if (v.tablero?.zonas)
            for (const z of v.tablero.zonas)
                z.celdas = z.celdas.map(k => clave(k, d));
        if (v.mapa?.celdas)
            v.mapa.celdas = Object.fromEntries(Object.entries(v.mapa.celdas).map(([k, t]) => [clave(k, d), t]));
        for (const evento of [v.evento_visual, v.recibo?.evento]) {
            if (evento?.activaciones)
                evento.activaciones = evento.activaciones.map(a => ({ ...a, posicion: reflejar(a.posicion, d) }));
            const g = evento?.geometria_vfx;
            if (g) {
                g.origen = reflejar(g.origen, d);
                if (g.objetivo)
                    g.objetivo = reflejar(g.objetivo, d);
                g.area = g.area?.map(p => reflejar(p, d));
                g.impactos = g.impactos.map(huella => huella.map(p => reflejar(p, d)));
                g.espejo = !g.espejo;
            }
        }
        const ev = v.evento_visual;
        if (ev) {
            if (ev.desde)
                ev.desde = reflejar(ev.desde, d);
            if (ev.hasta)
                ev.hasta = reflejar(ev.hasta, d);
            if (ev.area)
                ev.area = ev.area.map(p => reflejar(p, d));
            if (ev.movimientos)
                ev.movimientos = ev.movimientos.map(m => { const ancho = v.objetivos?.find(x => x.id === m.id)?.huella?.ancho; return { ...m, desde: reflejar(m.desde, d, ancho), hasta: reflejar(m.hasta, d, ancho) }; });
        }
    }
    return v;
}
/** Casilla real de un clic reflejado: el movimiento usa el ancho de la ficha, un área usa 1. */
function desproyectar(p, o, d, ancho = 1) { return o.espejar ? { ...p, ...reflejar(p, d, ancho) } : { ...p }; }
const AVISO_ESPEJO = 'Tu mente se confunde';
const ESPEJO_DIRECCION = { e: 'o', o: 'e', ne: 'no', no: 'ne', se: 'so', so: 'se', n: 'n', s: 's' };
const reflejarRumbo = (rumbo) => ESPEJO_DIRECCION[rumbo] || rumbo;
/**
 * Respuesta completa para el jugador afectado: proyecta la vista, la vista ocular y todo lo que lleve nombres o
 * bandos reales (registro, turno, quién decide una reacción). Sin espejo devuelve la respuesta tal cual.
 */
function proyectarRespuesta(real, propio, e) {
    if (!e)
        return real;
    const v = proyectarVista(real, propio, e);
    const d = v.tablero || { columnas: 10, filas: 10 };
    if (v.ocular) {
        const o = v.ocular;
        if (e.espejar) {
            if (o.amenaza)
                o.amenaza = o.amenaza.map(k => clave(k, d));
            for (const x of Object.values(o.objetivos || {}))
                if (x.puntos)
                    x.puntos = x.puntos.map(p => ESPEJO_DIRECCION[p] || p);
        }
        if (e.intercambiar)
            o.objetivos = {};
    }
    const confunde = e.ocultar || e.intercambiar;
    return { ...v, ...(confunde ? { registro: ['Tu mente se confunde: no distingues lo que ocurre.'], actual: real.actual_id === propio ? real.actual : '???', ...(real.reaccion_esperando !== undefined ? { reaccion_esperando: '???' } : {}) } : {}),
        espejo: { aviso: e.aviso ? AVISO_ESPEJO : undefined, confirmar: !!e.confirmar, ...(e.espejar ? { reflejado: true } : {}) } };
}

return { proyectarVista, desproyectar, proyectarRespuesta, reflejarRumbo };
})();
const { activarVoz, avanzarVoz, vozNiega } = (() => {
const NOMBRE_VOZ = { pregunta: 'Pregunta', comentario: 'Comentario', negativa: 'Negativa' };
const entero = (v, min, max) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const texto = (v, max = 300) => typeof v === 'string' && !!v.trim() && v.length <= max;
function validarVoces(v) {
    if (!v || typeof v !== 'object')
        return 'Configuración de voces inválida.';
    const x = v;
    if (!entero(x.cd, 1, 40))
        return 'CD de la salvación de 1 a 40.';
    if (!/^[a-z_][a-z0-9_]{0,63}$/.test(x.atributo || ''))
        return 'Atributo de la salvación inválido.';
    if (!entero(x.duracion, 1, 20))
        return 'Duración de la voz de 1 a 20 turnos.';
    if (!Array.isArray(x.voces) || !x.voces.length || x.voces.length > 30)
        return 'Escribe entre 1 y 30 voces.';
    const ids = new Set();
    for (const [i, z] of x.voces.entries()) {
        if (!z || !texto(z.id, 60) || ids.has(z.id))
            return `Voz ${i + 1}: identificador repetido o vacío.`;
        ids.add(z.id);
        if (!['pregunta', 'comentario', 'negativa'].includes(z.tipo))
            return `Voz ${i + 1}: tipo desconocido.`;
        if (!texto(z.texto))
            return `Voz ${i + 1}: escribe lo que dice.`;
        if (z.tipo === 'pregunta' && (!Array.isArray(z.opciones) || z.opciones.length < 2 || z.opciones.length > 6 || z.opciones.some(o => !texto(o, 120))))
            return `Voz ${i + 1}: una pregunta necesita de 2 a 6 opciones.`;
        if (z.tipo === 'negativa' && !texto(z.habilidad, 120))
            return `Voz ${i + 1}: indica la habilidad que niega.`;
    }
    return null;
}
const vocesBase = () => ({ cd: 14, atributo: 'salvacion', duracion: 3, voces: [
        { id: 'hambre', tipo: 'pregunta', texto: '¿A quién devoramos primero?', opciones: ['Al más fuerte', 'Al más débil'] },
        { id: 'desprecio', tipo: 'comentario', texto: 'Tus manos tiemblan. Qué decepción.' },
    ] });
function activarVoz(config, vozId) {
    const v = config.voces.find(z => z.id === vozId);
    if (!v)
        throw Error('Esa voz no existe en el artefacto.');
    return { ...JSON.parse(JSON.stringify(v)), estado: 'activa', restantes: config.duracion };
}
/** Un turno del portador: la voz pierde uno; devuelve undefined cuando calla. */
function avanzarVoz(e) {
    if (!e || e.estado !== 'activa')
        return e;
    return e.restantes <= 1 ? undefined : { ...e, restantes: e.restantes - 1 };
}
/** ¿Niega la voz esta acción? Compara con el id o el nombre del efecto. */
function vozNiega(e, accion) {
    if (!e || e.estado !== 'activa' || e.tipo !== 'negativa' || !e.habilidad)
        return false;
    const h = e.habilidad.trim().toLowerCase();
    return [accion.efecto.id, accion.efecto.nombre, accion.nombre, accion.id].some(x => String(x || '').trim().toLowerCase() === h);
}

return { activarVoz, avanzarVoz, vozNiega };
})();
const { normalizarReaccion, disparadorDe, lineaCosteReaccion, CON_ALCANCE } = (() => {
const DISPARADORES = ['antes_ser_atacado', 'despues_ser_atacado', 'tras_fallar_ataque', 'tras_fallar_prueba', 'aliado_atacado', 'aliado_ataca', 'aliado_cae', 'apuntado_por_area', 'fin_de_turno', 'declaracion_energetica'];
const NOMBRE_DISPARADOR = {
    antes_ser_atacado: 'Antes de que me ataquen',
    despues_ser_atacado: 'Al recibir un golpe',
    tras_fallar_ataque: 'Tras fallar un ataque',
    tras_fallar_prueba: 'Tras fallar una salvación',
    aliado_atacado: 'Cuando atacan a un aliado cercano',
    aliado_ataca: 'Cuando un aliado golpea',
    aliado_cae: 'Cuando cae un aliado',
    apuntado_por_area: 'Al quedar dentro de un área',
    fin_de_turno: 'Al terminar el turno de un enemigo cercano',
    declaracion_energetica: 'Al percibir una declaración energética',
};
const RESULTADOS_POR_DISPARADOR = {
    antes_ser_atacado: ['reducir', 'contraatacar', 'intercambiar', 'salvacion', 'animacion'],
    despues_ser_atacado: ['reducir', 'devolver', 'reservar', 'salvacion', 'animacion', 'contraatacar', 'esquiva_opuesta', 'seguimiento'],
    tras_fallar_ataque: ['repetir_tirada'],
    tras_fallar_prueba: ['repetir_tirada'],
    aliado_atacado: ['interponerse', 'reducir', 'salvacion', 'animacion'],
    aliado_ataca: ['contraatacar', 'animacion'],
    aliado_cae: ['contraatacar', 'animacion'],
    apuntado_por_area: ['reducir', 'salvacion', 'animacion'],
    fin_de_turno: ['contraatacar', 'animacion'],
    declaracion_energetica: ['animacion'],
};
const ACOMPANANTES = ['salvacion', 'animacion'];
/** Los disparadores que miran a otro combatiente usan un alcance (casillas); por defecto, adyacente. */
const CON_ALCANCE = ['aliado_atacado', 'aliado_ataca', 'aliado_cae', 'fin_de_turno', 'declaracion_energetica'];
const disparadorDe = (r) => r.disparador || 'despues_ser_atacado';
/**
 * Plantillas de reacción: datos listos para rellenar el editor. Las cinco primeras reproducen las defensas de Kion;
 * el motor no las conoce por su nombre: una creación antigua con `defensa` se normaliza al cargarla.
 */
const PLANTILLAS_REACCION = {
    inercia: { prioridad: 10, principal: { salvacion: { cd: 14, atributo: 'salvacion' }, reducir: { modo: 'mitad' }, animacion: 'axioma-defensa', permite_seguimiento: true } },
    absorcion: { naturaleza: 'magica', principal: { reducir: { modo: 'fijo', valor: 6 }, reservar: { recurso: 'Energía absorbida', proporcion: 0.5, maximo: 10 }, animacion: 'axioma-conservacion' }, seguimiento: { reservar: { recurso: 'Energía absorbida', proporcion: 0.5, maximo: 10 } } },
    reflejo: { naturaleza: 'fisica', forma: 'limitless', principal: { reducir: { modo: 'fijo', valor: 4 }, devolver: {}, animacion: 'axioma-reaccion' }, seguimiento: { devolver: { maximo: 10 } } },
    reciproco: { naturaleza: 'fisica', sin_forma: 'limitless', seguimiento: { devolver: { maximo: 6 } } },
    ancla: { naturaleza: 'fisica', sin_forma: 'limitless', principal: { reducir: { modo: 'fijo', valor: 4 }, animacion: 'axioma-reaccion' } },
};
/**
 * Convierte la `defensa` de una creación antigua en `reaccion` usando su plantilla. Se aplica al cargar
 * (motor, Yunque): devuelve una copia y nunca reescribe el efecto guardado. Una reacción propia gana.
 */
function normalizarReaccion(e) {
    if (e.defensa === undefined)
        return e;
    const { defensa, ...resto } = e;
    const plantilla = PLANTILLAS_REACCION[defensa];
    return { ...resto, reaccion: e.reaccion ?? (plantilla ? JSON.parse(JSON.stringify(plantilla)) : undefined) };
}
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
/**
 * Línea de coste siempre visible (tarjeta del Yunque, menú de decisión y ficha): PH, usos y enfriamiento.
 * `costeAccion` es el coste de PH de la acción cuando la reacción no tiene uno propio; `restantes`, los usos que quedan.
 */
function lineaCosteReaccion(r, costeAccion = 0, restantes) {
    const coste = r.coste ?? costeAccion ?? 0;
    const limites = [];
    if (r.usos && r.usos.tipo !== 'ilimitado')
        limites.push(`${plural(r.usos.maximo || 1, 'uso', 'usos')} por ${r.usos.tipo === 'encuentro' ? 'encuentro' : 'ronda'}${restantes != null ? ` (quedan ${restantes})` : ''}`);
    else if (r.una_por_ronda)
        limites.push('1 uso por ronda');
    if (r.enfriamiento)
        limites.push(`enfriamiento ${plural(r.enfriamiento, 'ronda', 'rondas')}`);
    if (!coste && !limites.length)
        return 'Sin coste';
    return [coste ? `${coste} PH` : 'Sin coste de PH', ...limites].join(' · ');
}

return { normalizarReaccion, disparadorDe, lineaCosteReaccion, CON_ALCANCE };
})();
const { comprobarInmunidad, norm } = (() => {
const TIPOS_INMUNIDAD = ['dano', 'estado', 'categoria'];
const MODOS_INMUNIDAD = ['bloquear_dano', 'bloquear_aplicacion', 'bloquear_todo', 'resistir'];
const SUBCATEGORIAS_MENTALES = ['control', 'miedo', 'ilusion', 'confusion', 'memoria', 'posesion'];
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, '_');
const NOMBRE_ELEMENTO = { fuego: 'al fuego', agua: 'al agua', electricidad: 'al rayo', hielo: 'al hielo', luz_sagrada: 'a la luz sagrada', veneno: 'al veneno', fisico: 'al daño físico', magica: 'a la magia', magico: 'a la magia' };
const capital = (t) => t ? t[0].toUpperCase() + t.slice(1).replace(/_/g, ' ') : t;
function validarInmunidades(lista) {
    if (lista === undefined)
        return null;
    if (!Array.isArray(lista) || lista.length > 40)
        return 'Configura hasta 40 inmunidades.';
    for (const i of lista) {
        if (!i || typeof i !== 'object' || !TIPOS_INMUNIDAD.includes(i.tipo) || !MODOS_INMUNIDAD.includes(i.modo))
            return 'Cada inmunidad necesita tipo y modo válidos.';
        if (typeof i.valor !== 'string' || !/^[a-z_][a-z0-9_:]{0,63}$/.test(norm(i.valor)))
            return 'Cada inmunidad necesita un daño, estado o categoría.';
        if (i.tipo === 'estado' && i.modo === 'bloquear_dano')
            return 'Un estado no causa daño propio: usa «impedir que se aplique».';
        if (i.duracion !== undefined && !['permanente', 'equipada', 'turnos'].includes(i.duracion))
            return 'Duración de inmunidad inválida.';
        if (i.duracion === 'turnos' && (!Number.isInteger(i.turnos) || i.turnos < 1 || i.turnos > 99))
            return 'Indica de 1 a 99 turnos.';
    }
    return null;
}
/** `ignora`: entradas `dano:fuego`, `estado:quemadura`, `categoria:mental` o `categoria:mental:control`. */
function ignoraInmunidad(i, ignora = []) {
    const v = norm(i.valor);
    return ignora.map(norm).some(x => {
        const [t, ...resto] = x.split(':');
        const valor = resto.join(':');
        if (t !== i.tipo)
            return false;
        return valor === v || (i.tipo === 'categoria' && (v.startsWith(valor + ':') || valor.startsWith(v + ':')));
    });
}
function coincideCategoria(valor, c) {
    if (!c.categoria)
        return false;
    const cat = norm(c.categoria), sub = c.subcategoria ? norm(c.subcategoria) : '';
    const [vc, vs] = valor.split(':');
    return vc === cat && (!vs || vs === sub);
}
/** Comprueba si un objetivo bloquea o resiste el candidato. Sin inmunidades nunca bloquea (regresión). */
function comprobarInmunidad(objetivo, c, ignora = []) {
    const lista = (Array.isArray(objetivo) ? objetivo : objetivo?.inmunidades) || [];
    let resistido;
    for (const i of lista) {
        if (ignoraInmunidad(i, ignora))
            continue;
        const v = norm(i.valor);
        let aplica = false;
        if (c.clase === 'dano') {
            const tipos = (c.tipos || []).map(norm);
            if (i.tipo === 'dano')
                aplica = tipos.includes(v) && ['bloquear_dano', 'bloquear_todo', 'resistir'].includes(i.modo);
            else if (i.tipo === 'categoria')
                aplica = coincideCategoria(v, c) && ['bloquear_dano', 'bloquear_todo', 'resistir'].includes(i.modo);
        }
        else {
            if (i.tipo === 'estado')
                aplica = !!c.estado && norm(c.estado) === v && i.modo !== 'bloquear_dano';
            else if (i.tipo === 'categoria')
                aplica = coincideCategoria(v, c) && i.modo !== 'bloquear_dano';
            else if (i.tipo === 'dano')
                aplica = !!c.origen && norm(c.origen) === v && (i.modo === 'bloquear_todo' || i.modo === 'resistir');
        }
        if (!aplica)
            continue;
        if (i.modo === 'resistir') {
            resistido ??= i;
            continue;
        }
        return { bloqueado: true, resistido: false, motivo: `inmune ${describirValor(i)}${i.origen ? ` (${i.origen})` : ''}` };
    }
    return resistido ? { bloqueado: false, resistido: true, motivo: `resiste ${describirValor(resistido)}${resistido.origen ? ` (${resistido.origen})` : ''}` } : { bloqueado: false, resistido: false, motivo: '' };
}
function describirValor(i) {
    const v = norm(i.valor);
    if (i.tipo === 'dano')
        return NOMBRE_ELEMENTO[v] || `al daño de ${v.replace(/_/g, ' ')}`;
    if (i.tipo === 'estado')
        return `a ${capital(v)}`;
    const [c, s] = v.split(':');
    const SUB = { ilusion: 'ilusión', confusion: 'confusión', posesion: 'posesión' };
    return s ? `a efectos ${c === 'mental' ? 'mentales' : c} de ${SUB[s] || s.replace(/_/g, ' ')}` : `a efectos ${c === 'mental' ? 'mentales' : c}`;
}
/** Frase para la vista previa del Yunque: «Inmune al fuego; no a Quemadura». */
function describirInmunidades(lista) {
    if (!lista.length)
        return 'Sin inmunidades.';
    const partes = lista.map(i => {
        const base = `${i.modo === 'resistir' ? 'Resiste' : 'Inmune'} ${describirValor(i)}`;
        const modo = i.modo === 'bloquear_aplicacion' && i.tipo !== 'estado' ? ' (no se le aplican sus estados)' : i.modo === 'bloquear_todo' && i.tipo === 'dano' ? ' (daño y estados de ese origen)' : '';
        const dura = i.duracion === 'equipada' ? ' mientras esté equipada' : i.duracion === 'turnos' ? ` durante ${i.turnos} turnos` : '';
        return base + modo + dura;
    });
    // Aclara el caso clásico: inmune al daño de un elemento pero no a su estado.
    const fuego = lista.find(i => i.tipo === 'dano' && norm(i.valor) === 'fuego' && i.modo === 'bloquear_dano');
    if (fuego && !lista.some(i => i.tipo === 'estado' && norm(i.valor) === 'quemadura'))
        partes.push('no a Quemadura');
    return capital(partes.join('; ')) + '.';
}

return { comprobarInmunidad, norm };
})();
const { definicionElemento } = (() => {
/**
 * Elementos configurables. Lo que antes estaba escrito a mano en el motor (1d4 elemental, el rayo ignora 3 ARM,
 * el fuego quema, el agua moja…) es ahora una DEFINICIÓN DE DATOS. El catálogo base reproduce exactamente el
 * comportamiento anterior.
 *
 * Un elemento creado en el grimorio es una VARIANTE de un elemento base (`base`): las inmunidades, resistencias,
 * reacciones de Mojado y validaciones de la base de datos lo tratan como su base; lo que cambia es su nombre, su
 * aspecto y lo que hace al golpear. Al usarlo, la habilidad guarda `elemento` = base y una copia en `elemento_def`.
 * Módulo puro (el motor Edge lo incrusta).
 */
const { validarDefinicionEstado, definicionBase } = (() => {
const { validarInmunidades } = (() => {
const TIPOS_INMUNIDAD = ['dano', 'estado', 'categoria'];
const MODOS_INMUNIDAD = ['bloquear_dano', 'bloquear_aplicacion', 'bloquear_todo', 'resistir'];
const SUBCATEGORIAS_MENTALES = ['control', 'miedo', 'ilusion', 'confusion', 'memoria', 'posesion'];
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, '_');
const NOMBRE_ELEMENTO = { fuego: 'al fuego', agua: 'al agua', electricidad: 'al rayo', hielo: 'al hielo', luz_sagrada: 'a la luz sagrada', veneno: 'al veneno', fisico: 'al daño físico', magica: 'a la magia', magico: 'a la magia' };
const capital = (t) => t ? t[0].toUpperCase() + t.slice(1).replace(/_/g, ' ') : t;
function validarInmunidades(lista) {
    if (lista === undefined)
        return null;
    if (!Array.isArray(lista) || lista.length > 40)
        return 'Configura hasta 40 inmunidades.';
    for (const i of lista) {
        if (!i || typeof i !== 'object' || !TIPOS_INMUNIDAD.includes(i.tipo) || !MODOS_INMUNIDAD.includes(i.modo))
            return 'Cada inmunidad necesita tipo y modo válidos.';
        if (typeof i.valor !== 'string' || !/^[a-z_][a-z0-9_:]{0,63}$/.test(norm(i.valor)))
            return 'Cada inmunidad necesita un daño, estado o categoría.';
        if (i.tipo === 'estado' && i.modo === 'bloquear_dano')
            return 'Un estado no causa daño propio: usa «impedir que se aplique».';
        if (i.duracion !== undefined && !['permanente', 'equipada', 'turnos'].includes(i.duracion))
            return 'Duración de inmunidad inválida.';
        if (i.duracion === 'turnos' && (!Number.isInteger(i.turnos) || i.turnos < 1 || i.turnos > 99))
            return 'Indica de 1 a 99 turnos.';
    }
    return null;
}
/** `ignora`: entradas `dano:fuego`, `estado:quemadura`, `categoria:mental` o `categoria:mental:control`. */
function ignoraInmunidad(i, ignora = []) {
    const v = norm(i.valor);
    return ignora.map(norm).some(x => {
        const [t, ...resto] = x.split(':');
        const valor = resto.join(':');
        if (t !== i.tipo)
            return false;
        return valor === v || (i.tipo === 'categoria' && (v.startsWith(valor + ':') || valor.startsWith(v + ':')));
    });
}
function coincideCategoria(valor, c) {
    if (!c.categoria)
        return false;
    const cat = norm(c.categoria), sub = c.subcategoria ? norm(c.subcategoria) : '';
    const [vc, vs] = valor.split(':');
    return vc === cat && (!vs || vs === sub);
}
/** Comprueba si un objetivo bloquea o resiste el candidato. Sin inmunidades nunca bloquea (regresión). */
function comprobarInmunidad(objetivo, c, ignora = []) {
    const lista = (Array.isArray(objetivo) ? objetivo : objetivo?.inmunidades) || [];
    let resistido;
    for (const i of lista) {
        if (ignoraInmunidad(i, ignora))
            continue;
        const v = norm(i.valor);
        let aplica = false;
        if (c.clase === 'dano') {
            const tipos = (c.tipos || []).map(norm);
            if (i.tipo === 'dano')
                aplica = tipos.includes(v) && ['bloquear_dano', 'bloquear_todo', 'resistir'].includes(i.modo);
            else if (i.tipo === 'categoria')
                aplica = coincideCategoria(v, c) && ['bloquear_dano', 'bloquear_todo', 'resistir'].includes(i.modo);
        }
        else {
            if (i.tipo === 'estado')
                aplica = !!c.estado && norm(c.estado) === v && i.modo !== 'bloquear_dano';
            else if (i.tipo === 'categoria')
                aplica = coincideCategoria(v, c) && i.modo !== 'bloquear_dano';
            else if (i.tipo === 'dano')
                aplica = !!c.origen && norm(c.origen) === v && (i.modo === 'bloquear_todo' || i.modo === 'resistir');
        }
        if (!aplica)
            continue;
        if (i.modo === 'resistir') {
            resistido ??= i;
            continue;
        }
        return { bloqueado: true, resistido: false, motivo: `inmune ${describirValor(i)}${i.origen ? ` (${i.origen})` : ''}` };
    }
    return resistido ? { bloqueado: false, resistido: true, motivo: `resiste ${describirValor(resistido)}${resistido.origen ? ` (${resistido.origen})` : ''}` } : { bloqueado: false, resistido: false, motivo: '' };
}
function describirValor(i) {
    const v = norm(i.valor);
    if (i.tipo === 'dano')
        return NOMBRE_ELEMENTO[v] || `al daño de ${v.replace(/_/g, ' ')}`;
    if (i.tipo === 'estado')
        return `a ${capital(v)}`;
    const [c, s] = v.split(':');
    const SUB = { ilusion: 'ilusión', confusion: 'confusión', posesion: 'posesión' };
    return s ? `a efectos ${c === 'mental' ? 'mentales' : c} de ${SUB[s] || s.replace(/_/g, ' ')}` : `a efectos ${c === 'mental' ? 'mentales' : c}`;
}
/** Frase para la vista previa del Yunque: «Inmune al fuego; no a Quemadura». */
function describirInmunidades(lista) {
    if (!lista.length)
        return 'Sin inmunidades.';
    const partes = lista.map(i => {
        const base = `${i.modo === 'resistir' ? 'Resiste' : 'Inmune'} ${describirValor(i)}`;
        const modo = i.modo === 'bloquear_aplicacion' && i.tipo !== 'estado' ? ' (no se le aplican sus estados)' : i.modo === 'bloquear_todo' && i.tipo === 'dano' ? ' (daño y estados de ese origen)' : '';
        const dura = i.duracion === 'equipada' ? ' mientras esté equipada' : i.duracion === 'turnos' ? ` durante ${i.turnos} turnos` : '';
        return base + modo + dura;
    });
    // Aclara el caso clásico: inmune al daño de un elemento pero no a su estado.
    const fuego = lista.find(i => i.tipo === 'dano' && norm(i.valor) === 'fuego' && i.modo === 'bloquear_dano');
    if (fuego && !lista.some(i => i.tipo === 'estado' && norm(i.valor) === 'quemadura'))
        partes.push('no a Quemadura');
    return capital(partes.join('; ')) + '.';
}

return { validarInmunidades };
})();
const { etiquetaClave } = (() => {
// Etiquetas legibles de las claves de atributo. Sin dependencias: la usan el motor y la interfaz.
/** Atributos de combate que entiende el motor. Una sola etiqueta por clave. */
const ATRIBUTOS_COMBATE = [
    { clave: 'vida', nombre: 'Vida máxima', corto: 'Vida' },
    { clave: 'vida_actual', nombre: 'Vida actual', corto: 'Vida act.' },
    { clave: 'ph', nombre: 'PH máximos', corto: 'PH' },
    { clave: 'ph_actual', nombre: 'PH actuales', corto: 'PH act.' },
    { clave: 'fatiga', nombre: 'Límite de fatiga', corto: 'Fatiga' },
    { clave: 'fatiga_actual', nombre: 'Fatiga actual', corto: 'Fatiga act.' },
    { clave: 'armadura', nombre: 'Armadura', corto: 'ARM' },
    { clave: 'dano', nombre: 'Daño adicional', corto: 'Daño' },
    { clave: 'bono_impacto', nombre: 'Precisión (bono al impacto)', corto: 'Precisión' },
    { clave: 'salvacion', nombre: 'Salvación', corto: 'Salvación' },
    { clave: 'iniciativa', nombre: 'Iniciativa', corto: 'Iniciativa' },
    { clave: 'movimiento', nombre: 'Movimiento', corto: 'Movim.' },
];
const POR_CLAVE = new Map(ATRIBUTOS_COMBATE.map(a => [a.clave, a]));
const nombreAtributo = (clave) => POR_CLAVE.get(clave)?.nombre ?? clave.replace(/_/g, ' ');
const cortoAtributo = (clave) => POR_CLAVE.get(clave)?.corto ?? clave.replace(/_/g, ' ');
/** Etiqueta para frases («+2 armadura», «precisión +1»): nunca muestra «bono_impacto» ni guiones bajos. */
function etiquetaClave(clave) {
    const n = POR_CLAVE.get(clave)?.nombre.replace(/\s*\(.*\)$/, '');
    if (!n)
        return clave.replace(/_/g, ' ');
    return /^.[a-záéíóúñ]/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n;
}

return { etiquetaClave };
})();
const CAPAS_ESTADO = ['aire', 'subsuelo', 'agua', 'plano'];
const NOMBRE_CAPA = { aire: 'En el aire', subsuelo: 'Bajo tierra', agua: 'Bajo el agua', plano: 'En otro plano' };
const ICONO_CAPA = { aire: 'ala', subsuelo: 'subsuelo', agua: 'agua', plano: 'portal' };
const ASPECTOS_OCULARES = {
    asustado: { etiqueta: 'Asustado', recurso: 'trance-ocular', color: '#fbbf65', prioridad: 3 },
    hipnotizado: { etiqueta: 'Hipnosis', recurso: 'ilusion-ocular', color: '#d8a7ff', prioridad: 4 },
    disonancia_perceptiva: { etiqueta: 'Disonancia', recurso: 'falsa-percepcion', color: '#76dcff', prioridad: 4 },
    control_mental: { etiqueta: 'Control mental', recurso: 'dominacion-ocular', color: '#ff8dbb', prioridad: 1 },
    dominio_ocular: { etiqueta: 'Dominio ocular', recurso: 'dominio-marchito', color: '#ff747d', prioridad: 1 },
    colapso_energetico: { etiqueta: 'Colapso', recurso: 'colapso-energetico', color: '#6cf5db', prioridad: 2 },
    sueno_eterno: { etiqueta: 'Sueño eterno', recurso: 'sueno-eterno', color: '#a7baff', prioridad: 0 },
    llama_negra: { etiqueta: 'Llama negra', recurso: 'llama-objetivo', color: '#c3a0f5', prioridad: 2 },
};
function aspectoEstadoOcular(clave) {
    return clave && Object.hasOwn(ASPECTOS_OCULARES, clave) ? ASPECTOS_OCULARES[clave] : undefined;
}
const NOMBRE_PRIMITIVA = { perder_turno: 'Perder turno', movimiento_forzado: 'Movimiento forzado', cesion_control: 'Cesión de control', percepcion_alterada: 'Percepción alterada', dano_periodico: 'Daño periódico', curacion_periodica: 'Curación periódica', modificador_movimiento: 'Modificador de movimiento', vulnerabilidad_elemental: 'Vulnerabilidad elemental', bonos: 'Bonos y penalizaciones', inmunidad: 'Inmunidad temporal', capa: 'Capa del tablero', anular_ataques: 'Anular ataques' };
const ICONO_PRIMITIVA = { perder_turno: 'alma', movimiento_forzado: 'ojo', cesion_control: 'alma', percepcion_alterada: 'ojo', dano_periodico: 'fuego', curacion_periodica: 'vida', modificador_movimiento: 'escudo', vulnerabilidad_elemental: 'agua', bonos: 'escudo', inmunidad: 'escudo', capa: 'ala', anular_ataques: 'escudo' };
const CATEGORIAS_ESTADO = ['mental', 'fisico', 'elemental', 'narrativo'];
const SALV = { cd: 12, atributo: 'salvacion' };
/** Catálogo base. Los estados del motor antiguo son ahora definiciones; sus resultados no cambian. */
const CATALOGO_ESTADOS = [
    { id: 'congelado', nombre: 'Congelado', icono: 'hielo', categoria: 'elemental', origen: 'hielo', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'perder_turno', consumir: true }], descripcion: 'Pierde su siguiente turno.' },
    { id: 'aturdido', nombre: 'Aturdido', icono: 'estrellas', categoria: 'fisico', duracion: { tipo: 'turnos', turnos: 1 }, efectos: [{ tipo: 'perder_turno', consumir: true }], descripcion: 'Pierde su siguiente turno.' },
    { id: 'mojado', nombre: 'Mojado', icono: 'agua', categoria: 'elemental', origen: 'agua', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'vulnerabilidad_elemental', consume: true, reacciones: [
                    { elemento: 'electricidad', nombre: 'Superconducción', multiplicador: 2, mensaje: 'Superconducción: daño principal × 2.' },
                    { elemento: 'luz_sagrada', nombre: 'Agua bendita', dados: { cantidad: 1, caras: 6 }, multiplicador: 2, solo_corruptos: true, mensaje: 'Agua bendita contra oscuridad/corrupción: daño sagrado × 2.' },
                    { elemento: 'hielo', nombre: 'Congelación', aplica_estado: 'congelado' },
                    { elemento: 'fuego', nombre: 'Onda de vapor', dados: { cantidad: 1, caras: 4 }, aplica_estado: 'ciego' }
                ] }], descripcion: 'El agua amplifica el siguiente elemento que lo toque.' },
    { id: 'quemadura', nombre: 'Quemadura', icono: 'fuego', categoria: 'elemental', origen: 'fuego', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'dano_periodico', cantidad: 1, caras: 4, tipo_dano: 'fuego', momento: 'inicio', salvacion_termina: SALV }] },
    { id: 'veneno', nombre: 'Envenenado', icono: 'calavera', categoria: 'fisico', origen: 'veneno', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'dano_periodico', cantidad: 1, caras: 4, tipo_dano: 'veneno', momento: 'inicio' }] },
    { id: 'regeneracion', nombre: 'Regeneración', icono: 'vida', categoria: 'fisico', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'curacion_periodica', cantidad: 1, caras: 4, momento: 'inicio' }] },
    { id: 'dominado', nombre: 'Dominado', icono: 'cadenas', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'cesion_control', controlador: 'gm' }], descripcion: 'El GM decide sus actos.' },
    { id: 'control_mental', nombre: 'Control mental', icono: 'alma', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [{ tipo: 'cesion_control', controlador: 'fuente' }], descripcion: 'Quien lo controla decide sus actos; el GM puede cortarlo.' },
    { id: 'asustado', nombre: 'Asustado', icono: 'miedo', categoria: 'mental', subcategoria: 'miedo', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'movimiento_forzado', sentido: 'alejar', min: 1, max: 2, no_ataca_fuente: true }] },
    { id: 'hipnotizado', nombre: 'Hipnotizado', icono: 'espiral', categoria: 'mental', subcategoria: 'ilusion', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'percepcion_alterada', probabilidad: 50 }] },
    { id: 'dormido', nombre: 'Dormido', icono: 'sueno', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'perder_turno', permite_reacciones: false }, { tipo: 'modificador_movimiento', modo: 'cero' }], despertar: { recibir_dano: true } },
    { id: 'paralizado', nombre: 'Paralizado', icono: 'cadenas', categoria: 'fisico', duracion: { tipo: 'salvacion', salvacion: SALV }, efectos: [{ tipo: 'perder_turno', primer_turno: true, permite_reacciones: true }, { tipo: 'modificador_movimiento', modo: 'cero' }], despertar: { salvacion: SALV } },
    { id: 'en_trance', nombre: 'En trance', icono: 'espiral', categoria: 'mental', subcategoria: 'confusion', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [{ tipo: 'perder_turno', permite_reacciones: false }, { tipo: 'modificador_movimiento', modo: 'cero' }] },
    { id: 'guardia', nombre: 'Guardia', icono: 'escudo', categoria: 'fisico', duracion: { tipo: 'hasta_su_turno' }, efectos: [{ tipo: 'bonos', bonos: { armadura: 2 } }] },
    { id: 'ciego', nombre: 'Ceguera: -4 al próximo ataque', icono: 'ojo_cerrado', categoria: 'elemental', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'bonos', bonos: { bono_impacto: -4 } }], descripcion: 'Se consume en su próximo ataque.' },
    { id: 'escarcha', nombre: 'Escarcha: ARM a la mitad hasta el próximo ataque', icono: 'hielo', categoria: 'elemental', origen: 'hielo', duracion: { tipo: 'combate' }, efectos: [], descripcion: 'ARM a la mitad contra el próximo ataque.' },
    { id: 'luminoso', nombre: 'Luminoso: brilla y todos lo ven', icono: 'corona', categoria: 'elemental', origen: 'luz_sagrada', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [], descripcion: 'Con iluminación, emite luz a su alrededor: no puede esconderse en la oscuridad.' },
    { id: 'marca_luz', nombre: 'Marcado por la Luz', icono: 'corona', categoria: 'elemental', origen: 'luz_sagrada', duracion: { tipo: 'combate' }, efectos: [], descripcion: 'El próximo golpe estalla con 1d6.' },
];
const POR_ID = new Map(CATALOGO_ESTADOS.map(d => [d.id, d]));
const definicionBase = (id) => id ? POR_ID.get(id) : undefined;
/** Definición de una instancia activa: la copia que lleva (estado creado en el Yunque) o la del catálogo. */
function definicionDe(inst) {
    return inst.def || definicionBase(inst.tipo || inst.id);
}
const primitivas = (d, tipo) => (d?.efectos || []).filter((p) => p.tipo === tipo);
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const salvValida = (s) => !s || (entero(s.cd, 1, 100) && /^[a-z_][a-z0-9_]*$/.test(s.atributo || ''));
/** Forma de un efecto visual suelto sin consultar el catálogo (este módulo lo incrusta el motor Edge). */
function animacionSueltaValida(a) {
    if (a === undefined)
        return true;
    if (!a || typeof a !== 'object' || Array.isArray(a))
        return false;
    const { id, escala } = a;
    return typeof id === 'string' && /^[a-z0-9_-]{1,100}$/.test(id) && (escala === undefined || typeof escala === 'number' && Number.isFinite(escala) && escala >= 0.5 && escala <= 4);
}
function validarDefinicionEstado(d) {
    if (!d || typeof d !== 'object')
        return 'Estado sin definir.';
    if (!/^[a-z_][a-z0-9_]{0,63}$/.test(d.id || ''))
        return 'El estado necesita un identificador (letras minúsculas y guiones bajos).';
    if (typeof d.nombre !== 'string' || !d.nombre.trim() || d.nombre.length > 120)
        return 'El estado necesita un nombre.';
    if (!CATEGORIAS_ESTADO.includes(d.categoria))
        return 'Categoría de estado inválida.';
    const du = d.duracion;
    if (!du || !['turnos', 'combate', 'salvacion', 'hasta_su_turno'].includes(du.tipo))
        return 'Elige una duración.';
    if (du.tipo === 'turnos' && !entero(du.turnos, 1, 99))
        return 'La duración va de 1 a 99 turnos.';
    if (du.tipo === 'salvacion' && (!du.salvacion || !salvValida(du.salvacion)))
        return 'Configura la salvación que termina el estado.';
    if (!Array.isArray(d.efectos) || d.efectos.length > 8)
        return 'Hasta 8 primitivas por estado.';
    if (d.despertar && !salvValida(d.despertar.salvacion))
        return 'Salvación de despertar inválida.';
    if (d.origen !== undefined && !/^[a-z_][a-z0-9_]{0,63}$/.test(d.origen))
        return 'Origen inválido.';
    if (!animacionSueltaValida(d.animacion))
        return `${d.nombre}: animación inválida (tamaño de 0.5 a 4 casillas).`;
    for (const p of d.efectos) {
        if (!p || !(p.tipo in NOMBRE_PRIMITIVA))
            return 'Primitiva desconocida.';
        if (p.tipo === 'movimiento_forzado' && (!['alejar', 'acercar'].includes(p.sentido) || !entero(p.min, 0, 12) || !entero(p.max, 1, 12) || p.min > p.max))
            return 'Movimiento forzado: de 0 a 12 casillas (mínimo ≤ máximo).';
        if (p.tipo === 'cesion_control' && !['gm', 'fuente'].includes(p.controlador))
            return 'Elige quién controla.';
        if (p.tipo === 'percepcion_alterada' && !entero(p.probabilidad, 0, 100))
            return 'Probabilidad de 0 a 100.';
        if ((p.tipo === 'dano_periodico' || p.tipo === 'curacion_periodica') && (!entero(p.cantidad, 1, 20) || !entero(p.caras, 2, 100) || !['inicio', 'fin'].includes(p.momento)))
            return 'Dados periódicos de 1 a 20 y de 2 a 100 caras.';
        if (p.tipo === 'dano_periodico' && (!/^[a-z_][a-z0-9_]{0,63}$/.test(p.tipo_dano || '') || !salvValida(p.salvacion_termina)))
            return 'Indica el tipo de daño periódico.';
        if (p.tipo === 'modificador_movimiento' && (!['cero', 'mitad', 'restar'].includes(p.modo) || (p.modo === 'restar' && !entero(p.valor, 1, 30))))
            return 'Modificador de movimiento inválido.';
        if (p.tipo === 'vulnerabilidad_elemental' && (!Array.isArray(p.reacciones) || !p.reacciones.length || p.reacciones.some(r => !r || !r.elemento || !r.nombre || (r.dados && (!entero(r.dados.cantidad, 1, 20) || !entero(r.dados.caras, 2, 100))) || (r.multiplicador !== undefined && !(r.multiplicador > 0 && r.multiplicador <= 5)))))
            return 'Cada reacción elemental necesita elemento, nombre y valores válidos.';
        if (p.tipo === 'bonos' && (!p.bonos || Object.entries(p.bonos).some(([k, v]) => !/^[a-z_][a-z0-9_]*$/.test(k) || !Number.isFinite(v) || Math.abs(v) > 1000)))
            return 'Bonos inválidos.';
        if (p.tipo === 'capa' && !CAPAS_ESTADO.includes(p.capa))
            return 'Elige la capa del tablero.';
        if (p.tipo === 'anular_ataques' && (!entero(p.cargas, 1, 10) || !['intento', 'impacto'].includes(p.consume)))
            return 'Anular ataques: de 1 a 10 cargas que se gastan al intento o al impacto.';
        if (p.tipo === 'inmunidad') {
            const e = validarInmunidades(p.inmunidades);
            if (e)
                return e;
            if (!p.inmunidades?.length)
                return 'Añade al menos una inmunidad.';
        }
    }
    return null;
}
/** Bonos que suma la definición (además de los bonos propios de la instancia). */
function bonosDefinicion(d) {
    const r = {};
    for (const p of primitivas(d, 'bonos'))
        for (const [k, v] of Object.entries(p.bonos))
            r[k] = (r[k] || 0) + v;
    return r;
}
/** Turnos iniciales de una instancia. 0 = hasta que se consuma o termine el combate. */
function turnosIniciales(d, pedidos) {
    if (d.duracion.tipo === 'turnos')
        return Math.max(1, pedidos || d.duracion.turnos);
    if (d.duracion.tipo === 'hasta_su_turno')
        return 1;
    return pedidos && pedidos > 0 && d.duracion.tipo !== 'salvacion' ? pedidos : 0;
}
function movimientoPermitido(defs, base) {
    let v = base;
    for (const d of defs)
        for (const p of primitivas(d, 'modificador_movimiento'))
            v = p.modo === 'cero' ? 0 : p.modo === 'mitad' ? Math.floor(v / 2) : Math.max(0, v - (p.valor || 0));
    return v;
}
const permiteReacciones = (defs) => !defs.some(d => primitivas(d, 'perder_turno').some(p => p.permite_reacciones === false));
const SUJETO_TIPO = { fuego: 'fuego', veneno: 'veneno', agua: 'agua', hielo: 'hielo', electricidad: 'rayo', luz_sagrada: 'luz sagrada' };
/** Frase en lenguaje claro: la misma en el editor del Yunque y en el tooltip de combate. */
function describirEstado(d) {
    const partes = [];
    for (const p of d.efectos) {
        if (p.tipo === 'perder_turno')
            partes.push((p.primer_turno ? 'pierde siempre su primer turno' : 'pierde su turno') + (p.consumir ? ' (una vez)' : '') + (p.permite_reacciones === false ? ', sin reacciones' : ''));
        if (p.tipo === 'movimiento_forzado')
            partes.push(`${p.sentido === 'alejar' ? 'se aleja' : 'se acerca'} ${p.min === p.max ? p.max : `${p.min}–${p.max}`} casillas de su fuente cada turno${p.no_ataca_fuente ? ' y no puede atacarla' : ''}`);
        if (p.tipo === 'cesion_control')
            partes.push(p.controlador === 'gm' ? 'el GM decide sus actos' : 'quien lo lanzó decide sus actos (el GM puede cortarlo)');
        if (p.tipo === 'percepcion_alterada')
            partes.push(`ve los bandos invertidos (${p.probabilidad} % cada turno)`);
        if (p.tipo === 'dano_periodico')
            partes.push(`recibe ${p.cantidad}d${p.caras} de ${SUJETO_TIPO[p.tipo_dano] || p.tipo_dano.replace(/_/g, ' ')} al ${p.momento} de su turno${p.salvacion_termina ? ` (salvación CD ${p.salvacion_termina.cd} para apagarlo)` : ''}`);
        if (p.tipo === 'curacion_periodica')
            partes.push(`recupera ${p.cantidad}d${p.caras} de vida al ${p.momento} de su turno`);
        if (p.tipo === 'modificador_movimiento')
            partes.push(p.modo === 'cero' ? 'no puede moverse' : p.modo === 'mitad' ? 'se mueve a la mitad' : `pierde ${p.valor} casillas de movimiento`);
        if (p.tipo === 'vulnerabilidad_elemental')
            partes.push(`reacciona con ${p.reacciones.map(r => `${SUJETO_TIPO[r.elemento] || r.elemento} (${r.nombre})`).join(', ')}${p.consume ? ' y se consume' : ''}`);
        if (p.tipo === 'bonos')
            partes.push(Object.entries(p.bonos).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${etiquetaClave(k)}`).join(', '));
        if (p.tipo === 'capa')
            partes.push(NOMBRE_CAPA[p.capa].toLowerCase().replace(/^en /, 'pasa a estar en ').replace(/^bajo /, 'pasa a estar bajo '));
        if (p.tipo === 'anular_ataques')
            partes.push(`anula ${p.cargas === 1 ? 'el siguiente ataque' : `los siguientes ${p.cargas} ataques`} que ${p.consume === 'intento' ? 'reciba' : 'le impacten'}`);
        if (p.tipo === 'inmunidad')
            partes.push(`inmune a ${p.inmunidades.map(i => i.valor.replace(/_/g, ' ')).join(', ')}`);
    }
    if (d.despertar?.recibir_dano)
        partes.push('despierta al recibir daño');
    if (d.despertar?.salvacion)
        partes.push(`salvación CD ${d.despertar.salvacion.cd} al inicio de cada turno para terminarlo`);
    const du = d.duracion;
    const dura = du.tipo === 'turnos' ? `dura ${du.turnos} ${du.turnos === 1 ? 'turno' : 'turnos'}` : du.tipo === 'combate' ? 'dura hasta que se consuma o acabe el combate' : du.tipo === 'salvacion' ? `dura hasta superar CD ${du.salvacion.cd}` : 'dura hasta el inicio de su siguiente turno';
    return `${d.nombre}: ${[...partes, dura].filter(Boolean).join('; ')}.`;
}
/** Nueva definición vacía para el editor. */
const estadoVacio = (id = 'estado_nuevo') => ({ id, nombre: 'Nuevo estado', categoria: 'narrativo', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [] });
/** Estados antiguos sin primitiva «Capa»: la capa se deducía del nombre. Solo se usa como respaldo. */
const CAPA_POR_NOMBRE = [
    ['aire', /\b(en vuelo|vuelo|volando|levitando|levita)\b/i],
    ['subsuelo', /\b(bajo tierra|enterrad[oa]|excavando|subsuelo)\b/i],
    ['agua', /\b(sumergid[oa]|bajo el agua|nadando)\b/i],
    ['plano', /\b(otro plano|et[eé]re[oa]|plano astral|desplazad[oa] de plano)\b/i],
];
const capaPorNombre = (texto) => CAPA_POR_NOMBRE.find(([, p]) => p.test(texto))?.[0];
/**
 * Capa del tablero de quien lleva estos estados. Manda la primitiva «Capa»; luego el vuelo del motor; y solo los
 * estados antiguos sin definición se deducen por su nombre.
 */
function capaDeEstados(estados) {
    for (const e of estados) {
        const p = primitivas(definicionDe(e), 'capa')[0];
        if (p)
            return p.capa;
    }
    if (estados.some(e => (e.tipo || e.id) === 'vuelo'))
        return 'aire';
    for (const e of estados) {
        if (definicionDe(e))
            continue;
        const c = capaPorNombre(`${e.nombre || ''} ${e.tipo || ''}`);
        if (c)
            return c;
    }
    return 'suelo';
}
const ICONO_CATEGORIA = { mental: 'alma', fisico: 'espada', elemental: 'fuego', narrativo: 'libro' };
/** Icono automático (sin elegir uno): el de su primera primitiva o, si no tiene, el de su categoría. */
function iconoAutomatico(d) {
    const p = d?.efectos?.[0];
    if (p)
        return p.tipo === 'capa' ? ICONO_CAPA[p.capa] || 'ala' : ICONO_PRIMITIVA[p.tipo] || 'yugen';
    return d ? ICONO_CATEGORIA[d.categoria] || 'yugen' : 'yugen';
}
/** Icono que se muestra: el elegido por el GM o el automático. Todo estado tiene uno. */
const iconoEstado = (d) => d?.icono || iconoAutomatico(d);
/** Tipos antiguos que el motor resuelve con los turnos de la acción, no con su definición. */
const TIPOS_ESTADO_LEGADO = ['narrativo', 'veneno', 'regeneracion', 'aturdido', 'quemadura'];
/**
 * La definición tal como la aplica una acción: los turnos que pide la acción sustituyen a los del estado cuando el
 * motor los usa (ver `turnosIniciales` y el camino «legado» de resolverEfecto). Así la frase dice la duración real.
 */
function definicionAplicada(d, pedidos, legado = false) {
    if (legado)
        return { ...d, duracion: { tipo: 'turnos', turnos: Math.max(1, pedidos || 1) } };
    if (pedidos > 0 && (d.duracion.tipo === 'turnos' || d.duracion.tipo === 'combate'))
        return { ...d, duracion: { tipo: 'turnos', turnos: pedidos } };
    return d;
}

return { validarDefinicionEstado, definicionBase };
})();
const BASES_ELEMENTO = ['fuego', 'agua', 'electricidad', 'hielo', 'luz_sagrada'];
const SALV = { cd: 12, atributo: 'salvacion' };
const D4 = { cantidad: 1, caras: 4 };
/** Catálogo base: el comportamiento histórico del motor, sin cambios. */
const CATALOGO_ELEMENTOS = [
    { id: 'fuego', nombre: 'Fuego', icono: 'fuego', color: '#e8643c', base: 'fuego', dados_extra: D4, al_impactar: [{ estado: 'quemadura', salvacion: SALV }], descripcion: 'Puede causar Quemadura.' },
    { id: 'agua', nombre: 'Agua', icono: 'agua', color: '#4fa3e0', base: 'agua', dados_extra: D4, al_impactar: [{ estado: 'mojado', salvacion: null }], descripcion: 'Moja al objetivo: el siguiente elemento reacciona.' },
    { id: 'electricidad', nombre: 'Rayo', icono: 'rayo', color: '#f2d74a', base: 'electricidad', dados_extra: D4, ignora_armadura: 3, cadena: { dano: 3 }, descripcion: 'Ignora 3 ARM y salta a quien esté en contacto.' },
    { id: 'hielo', nombre: 'Hielo', icono: 'hielo', color: '#9fe3f2', base: 'hielo', dados_extra: D4, al_impactar: [{ estado: 'escarcha', salvacion: SALV }], descripcion: 'Puede dejar Escarcha (ARM a la mitad).' },
    { id: 'luz_sagrada', nombre: 'Luz sagrada', icono: 'corona', color: '#f4dfae', base: 'luz_sagrada', dados_extra: D4, ignora_armadura: 5, al_impactar: [{ estado: 'marca_luz', salvacion: SALV }], descripcion: 'Ignora 5 ARM y marca al objetivo.' },
];
const POR_ID = new Map(CATALOGO_ELEMENTOS.map(d => [d.id, d]));
const elementoBase = (id) => id ? POR_ID.get(id) : undefined;
/** Definición que rige un golpe de `elemento`: la copia propia si es variante de ese mismo elemento, o la base. */
function definicionElemento(elemento, propia) {
    if (!elemento || elemento === 'ninguno')
        return undefined;
    return propia && propia.base === elemento ? propia : elementoBase(elemento);
}
/** Nombre visible: el de la variante o el de la base. */
const nombreElemento = (elemento, propia) => definicionElemento(elemento, propia)?.nombre || 'físico';
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
function validarDefinicionElemento(d) {
    if (!d || typeof d !== 'object')
        return 'Elemento sin definir.';
    if (!/^[a-z_][a-z0-9_]{0,63}$/.test(d.id || ''))
        return 'El elemento necesita un identificador (letras minúsculas y guiones bajos).';
    if (typeof d.nombre !== 'string' || !d.nombre.trim() || d.nombre.length > 120)
        return 'El elemento necesita un nombre.';
    if (!BASES_ELEMENTO.includes(d.base))
        return 'Elige en qué elemento base se apoya.';
    if (d.color !== undefined && !/^#[0-9a-fA-F]{6}$/.test(d.color))
        return 'Color inválido.';
    if (d.dados_extra && (!entero(d.dados_extra.cantidad, 1, 20) || !entero(d.dados_extra.caras, 2, 100)))
        return 'Dados extra de 1 a 20 y de 2 a 100 caras.';
    if (d.ignora_armadura !== undefined && !entero(d.ignora_armadura, 0, 50))
        return 'La armadura ignorada va de 0 a 50.';
    if (d.cadena && !entero(d.cadena.dano, 1, 100))
        return 'El daño en cadena va de 1 a 100.';
    if (d.al_impactar !== undefined && (!Array.isArray(d.al_impactar) || d.al_impactar.length > 4))
        return 'Hasta 4 estados al impactar.';
    for (const x of d.al_impactar || []) {
        if (!x || typeof x.estado !== 'string')
            return 'Estado al impactar inválido.';
        if (x.estado_def) {
            const e = validarDefinicionEstado(x.estado_def);
            if (e)
                return `Estado al impactar: ${e}`;
            if (x.estado_def.id !== x.estado)
                return 'Estado al impactar inválido.';
        }
        else if (!definicionBase(x.estado))
            return 'Estado al impactar desconocido.';
        if (x.salvacion && (!entero(x.salvacion.cd, 1, 100) || !/^[a-z_][a-z0-9_]*$/.test(x.salvacion.atributo || '')))
            return 'Salvación al impactar inválida.';
    }
    return null;
}
/** Frase en lenguaje claro (editor, tooltip y cartas). */
function describirElemento(d) {
    const partes = [];
    if (d.dados_extra)
        partes.push(`+${d.dados_extra.cantidad}d${d.dados_extra.caras} de daño`);
    if (d.ignora_armadura)
        partes.push(`ignora ${d.ignora_armadura} ARM`);
    for (const x of d.al_impactar || []) {
        const n = (x.estado_def?.nombre || definicionBase(x.estado)?.nombre || x.estado).split(':')[0];
        partes.push(x.salvacion ? `puede causar ${n} (salvación CD ${x.salvacion.cd})` : `aplica ${n}`);
    }
    if (d.cadena)
        partes.push(`salta ${d.cadena.dano} de daño a quien esté en contacto`);
    const base = elementoBase(d.base)?.nombre || d.base;
    return `${d.nombre}${d.id !== d.base ? ` (de ${base.toLowerCase()})` : ''}: ${partes.length ? partes.join('; ') : 'sin efectos extra'}.`;
}
const elementoVacio = (id = 'elemento_nuevo', base = 'fuego') => { const b = elementoBase(base); return { ...structuredClone(b), id, nombre: 'Nuevo elemento', descripcion: undefined }; };

return { definicionElemento };
})();
const { TIPOS_ESTADO_LEGADO, iconoEstado, capaDeEstados, describirEstado, definicionDe, definicionBase, primitivas, bonosDefinicion, turnosIniciales, movimientoPermitido, permiteReacciones, aspectoEstadoOcular } = (() => {
const { validarInmunidades } = (() => {
const TIPOS_INMUNIDAD = ['dano', 'estado', 'categoria'];
const MODOS_INMUNIDAD = ['bloquear_dano', 'bloquear_aplicacion', 'bloquear_todo', 'resistir'];
const SUBCATEGORIAS_MENTALES = ['control', 'miedo', 'ilusion', 'confusion', 'memoria', 'posesion'];
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, '_');
const NOMBRE_ELEMENTO = { fuego: 'al fuego', agua: 'al agua', electricidad: 'al rayo', hielo: 'al hielo', luz_sagrada: 'a la luz sagrada', veneno: 'al veneno', fisico: 'al daño físico', magica: 'a la magia', magico: 'a la magia' };
const capital = (t) => t ? t[0].toUpperCase() + t.slice(1).replace(/_/g, ' ') : t;
function validarInmunidades(lista) {
    if (lista === undefined)
        return null;
    if (!Array.isArray(lista) || lista.length > 40)
        return 'Configura hasta 40 inmunidades.';
    for (const i of lista) {
        if (!i || typeof i !== 'object' || !TIPOS_INMUNIDAD.includes(i.tipo) || !MODOS_INMUNIDAD.includes(i.modo))
            return 'Cada inmunidad necesita tipo y modo válidos.';
        if (typeof i.valor !== 'string' || !/^[a-z_][a-z0-9_:]{0,63}$/.test(norm(i.valor)))
            return 'Cada inmunidad necesita un daño, estado o categoría.';
        if (i.tipo === 'estado' && i.modo === 'bloquear_dano')
            return 'Un estado no causa daño propio: usa «impedir que se aplique».';
        if (i.duracion !== undefined && !['permanente', 'equipada', 'turnos'].includes(i.duracion))
            return 'Duración de inmunidad inválida.';
        if (i.duracion === 'turnos' && (!Number.isInteger(i.turnos) || i.turnos < 1 || i.turnos > 99))
            return 'Indica de 1 a 99 turnos.';
    }
    return null;
}
/** `ignora`: entradas `dano:fuego`, `estado:quemadura`, `categoria:mental` o `categoria:mental:control`. */
function ignoraInmunidad(i, ignora = []) {
    const v = norm(i.valor);
    return ignora.map(norm).some(x => {
        const [t, ...resto] = x.split(':');
        const valor = resto.join(':');
        if (t !== i.tipo)
            return false;
        return valor === v || (i.tipo === 'categoria' && (v.startsWith(valor + ':') || valor.startsWith(v + ':')));
    });
}
function coincideCategoria(valor, c) {
    if (!c.categoria)
        return false;
    const cat = norm(c.categoria), sub = c.subcategoria ? norm(c.subcategoria) : '';
    const [vc, vs] = valor.split(':');
    return vc === cat && (!vs || vs === sub);
}
/** Comprueba si un objetivo bloquea o resiste el candidato. Sin inmunidades nunca bloquea (regresión). */
function comprobarInmunidad(objetivo, c, ignora = []) {
    const lista = (Array.isArray(objetivo) ? objetivo : objetivo?.inmunidades) || [];
    let resistido;
    for (const i of lista) {
        if (ignoraInmunidad(i, ignora))
            continue;
        const v = norm(i.valor);
        let aplica = false;
        if (c.clase === 'dano') {
            const tipos = (c.tipos || []).map(norm);
            if (i.tipo === 'dano')
                aplica = tipos.includes(v) && ['bloquear_dano', 'bloquear_todo', 'resistir'].includes(i.modo);
            else if (i.tipo === 'categoria')
                aplica = coincideCategoria(v, c) && ['bloquear_dano', 'bloquear_todo', 'resistir'].includes(i.modo);
        }
        else {
            if (i.tipo === 'estado')
                aplica = !!c.estado && norm(c.estado) === v && i.modo !== 'bloquear_dano';
            else if (i.tipo === 'categoria')
                aplica = coincideCategoria(v, c) && i.modo !== 'bloquear_dano';
            else if (i.tipo === 'dano')
                aplica = !!c.origen && norm(c.origen) === v && (i.modo === 'bloquear_todo' || i.modo === 'resistir');
        }
        if (!aplica)
            continue;
        if (i.modo === 'resistir') {
            resistido ??= i;
            continue;
        }
        return { bloqueado: true, resistido: false, motivo: `inmune ${describirValor(i)}${i.origen ? ` (${i.origen})` : ''}` };
    }
    return resistido ? { bloqueado: false, resistido: true, motivo: `resiste ${describirValor(resistido)}${resistido.origen ? ` (${resistido.origen})` : ''}` } : { bloqueado: false, resistido: false, motivo: '' };
}
function describirValor(i) {
    const v = norm(i.valor);
    if (i.tipo === 'dano')
        return NOMBRE_ELEMENTO[v] || `al daño de ${v.replace(/_/g, ' ')}`;
    if (i.tipo === 'estado')
        return `a ${capital(v)}`;
    const [c, s] = v.split(':');
    const SUB = { ilusion: 'ilusión', confusion: 'confusión', posesion: 'posesión' };
    return s ? `a efectos ${c === 'mental' ? 'mentales' : c} de ${SUB[s] || s.replace(/_/g, ' ')}` : `a efectos ${c === 'mental' ? 'mentales' : c}`;
}
/** Frase para la vista previa del Yunque: «Inmune al fuego; no a Quemadura». */
function describirInmunidades(lista) {
    if (!lista.length)
        return 'Sin inmunidades.';
    const partes = lista.map(i => {
        const base = `${i.modo === 'resistir' ? 'Resiste' : 'Inmune'} ${describirValor(i)}`;
        const modo = i.modo === 'bloquear_aplicacion' && i.tipo !== 'estado' ? ' (no se le aplican sus estados)' : i.modo === 'bloquear_todo' && i.tipo === 'dano' ? ' (daño y estados de ese origen)' : '';
        const dura = i.duracion === 'equipada' ? ' mientras esté equipada' : i.duracion === 'turnos' ? ` durante ${i.turnos} turnos` : '';
        return base + modo + dura;
    });
    // Aclara el caso clásico: inmune al daño de un elemento pero no a su estado.
    const fuego = lista.find(i => i.tipo === 'dano' && norm(i.valor) === 'fuego' && i.modo === 'bloquear_dano');
    if (fuego && !lista.some(i => i.tipo === 'estado' && norm(i.valor) === 'quemadura'))
        partes.push('no a Quemadura');
    return capital(partes.join('; ')) + '.';
}

return { validarInmunidades };
})();
const { etiquetaClave } = (() => {
// Etiquetas legibles de las claves de atributo. Sin dependencias: la usan el motor y la interfaz.
/** Atributos de combate que entiende el motor. Una sola etiqueta por clave. */
const ATRIBUTOS_COMBATE = [
    { clave: 'vida', nombre: 'Vida máxima', corto: 'Vida' },
    { clave: 'vida_actual', nombre: 'Vida actual', corto: 'Vida act.' },
    { clave: 'ph', nombre: 'PH máximos', corto: 'PH' },
    { clave: 'ph_actual', nombre: 'PH actuales', corto: 'PH act.' },
    { clave: 'fatiga', nombre: 'Límite de fatiga', corto: 'Fatiga' },
    { clave: 'fatiga_actual', nombre: 'Fatiga actual', corto: 'Fatiga act.' },
    { clave: 'armadura', nombre: 'Armadura', corto: 'ARM' },
    { clave: 'dano', nombre: 'Daño adicional', corto: 'Daño' },
    { clave: 'bono_impacto', nombre: 'Precisión (bono al impacto)', corto: 'Precisión' },
    { clave: 'salvacion', nombre: 'Salvación', corto: 'Salvación' },
    { clave: 'iniciativa', nombre: 'Iniciativa', corto: 'Iniciativa' },
    { clave: 'movimiento', nombre: 'Movimiento', corto: 'Movim.' },
];
const POR_CLAVE = new Map(ATRIBUTOS_COMBATE.map(a => [a.clave, a]));
const nombreAtributo = (clave) => POR_CLAVE.get(clave)?.nombre ?? clave.replace(/_/g, ' ');
const cortoAtributo = (clave) => POR_CLAVE.get(clave)?.corto ?? clave.replace(/_/g, ' ');
/** Etiqueta para frases («+2 armadura», «precisión +1»): nunca muestra «bono_impacto» ni guiones bajos. */
function etiquetaClave(clave) {
    const n = POR_CLAVE.get(clave)?.nombre.replace(/\s*\(.*\)$/, '');
    if (!n)
        return clave.replace(/_/g, ' ');
    return /^.[a-záéíóúñ]/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n;
}

return { etiquetaClave };
})();
const CAPAS_ESTADO = ['aire', 'subsuelo', 'agua', 'plano'];
const NOMBRE_CAPA = { aire: 'En el aire', subsuelo: 'Bajo tierra', agua: 'Bajo el agua', plano: 'En otro plano' };
const ICONO_CAPA = { aire: 'ala', subsuelo: 'subsuelo', agua: 'agua', plano: 'portal' };
const ASPECTOS_OCULARES = {
    asustado: { etiqueta: 'Asustado', recurso: 'trance-ocular', color: '#fbbf65', prioridad: 3 },
    hipnotizado: { etiqueta: 'Hipnosis', recurso: 'ilusion-ocular', color: '#d8a7ff', prioridad: 4 },
    disonancia_perceptiva: { etiqueta: 'Disonancia', recurso: 'falsa-percepcion', color: '#76dcff', prioridad: 4 },
    control_mental: { etiqueta: 'Control mental', recurso: 'dominacion-ocular', color: '#ff8dbb', prioridad: 1 },
    dominio_ocular: { etiqueta: 'Dominio ocular', recurso: 'dominio-marchito', color: '#ff747d', prioridad: 1 },
    colapso_energetico: { etiqueta: 'Colapso', recurso: 'colapso-energetico', color: '#6cf5db', prioridad: 2 },
    sueno_eterno: { etiqueta: 'Sueño eterno', recurso: 'sueno-eterno', color: '#a7baff', prioridad: 0 },
    llama_negra: { etiqueta: 'Llama negra', recurso: 'llama-objetivo', color: '#c3a0f5', prioridad: 2 },
};
function aspectoEstadoOcular(clave) {
    return clave && Object.hasOwn(ASPECTOS_OCULARES, clave) ? ASPECTOS_OCULARES[clave] : undefined;
}
const NOMBRE_PRIMITIVA = { perder_turno: 'Perder turno', movimiento_forzado: 'Movimiento forzado', cesion_control: 'Cesión de control', percepcion_alterada: 'Percepción alterada', dano_periodico: 'Daño periódico', curacion_periodica: 'Curación periódica', modificador_movimiento: 'Modificador de movimiento', vulnerabilidad_elemental: 'Vulnerabilidad elemental', bonos: 'Bonos y penalizaciones', inmunidad: 'Inmunidad temporal', capa: 'Capa del tablero', anular_ataques: 'Anular ataques' };
const ICONO_PRIMITIVA = { perder_turno: 'alma', movimiento_forzado: 'ojo', cesion_control: 'alma', percepcion_alterada: 'ojo', dano_periodico: 'fuego', curacion_periodica: 'vida', modificador_movimiento: 'escudo', vulnerabilidad_elemental: 'agua', bonos: 'escudo', inmunidad: 'escudo', capa: 'ala', anular_ataques: 'escudo' };
const CATEGORIAS_ESTADO = ['mental', 'fisico', 'elemental', 'narrativo'];
const SALV = { cd: 12, atributo: 'salvacion' };
/** Catálogo base. Los estados del motor antiguo son ahora definiciones; sus resultados no cambian. */
const CATALOGO_ESTADOS = [
    { id: 'congelado', nombre: 'Congelado', icono: 'hielo', categoria: 'elemental', origen: 'hielo', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'perder_turno', consumir: true }], descripcion: 'Pierde su siguiente turno.' },
    { id: 'aturdido', nombre: 'Aturdido', icono: 'estrellas', categoria: 'fisico', duracion: { tipo: 'turnos', turnos: 1 }, efectos: [{ tipo: 'perder_turno', consumir: true }], descripcion: 'Pierde su siguiente turno.' },
    { id: 'mojado', nombre: 'Mojado', icono: 'agua', categoria: 'elemental', origen: 'agua', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'vulnerabilidad_elemental', consume: true, reacciones: [
                    { elemento: 'electricidad', nombre: 'Superconducción', multiplicador: 2, mensaje: 'Superconducción: daño principal × 2.' },
                    { elemento: 'luz_sagrada', nombre: 'Agua bendita', dados: { cantidad: 1, caras: 6 }, multiplicador: 2, solo_corruptos: true, mensaje: 'Agua bendita contra oscuridad/corrupción: daño sagrado × 2.' },
                    { elemento: 'hielo', nombre: 'Congelación', aplica_estado: 'congelado' },
                    { elemento: 'fuego', nombre: 'Onda de vapor', dados: { cantidad: 1, caras: 4 }, aplica_estado: 'ciego' }
                ] }], descripcion: 'El agua amplifica el siguiente elemento que lo toque.' },
    { id: 'quemadura', nombre: 'Quemadura', icono: 'fuego', categoria: 'elemental', origen: 'fuego', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'dano_periodico', cantidad: 1, caras: 4, tipo_dano: 'fuego', momento: 'inicio', salvacion_termina: SALV }] },
    { id: 'veneno', nombre: 'Envenenado', icono: 'calavera', categoria: 'fisico', origen: 'veneno', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'dano_periodico', cantidad: 1, caras: 4, tipo_dano: 'veneno', momento: 'inicio' }] },
    { id: 'regeneracion', nombre: 'Regeneración', icono: 'vida', categoria: 'fisico', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'curacion_periodica', cantidad: 1, caras: 4, momento: 'inicio' }] },
    { id: 'dominado', nombre: 'Dominado', icono: 'cadenas', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'cesion_control', controlador: 'gm' }], descripcion: 'El GM decide sus actos.' },
    { id: 'control_mental', nombre: 'Control mental', icono: 'alma', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [{ tipo: 'cesion_control', controlador: 'fuente' }], descripcion: 'Quien lo controla decide sus actos; el GM puede cortarlo.' },
    { id: 'asustado', nombre: 'Asustado', icono: 'miedo', categoria: 'mental', subcategoria: 'miedo', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'movimiento_forzado', sentido: 'alejar', min: 1, max: 2, no_ataca_fuente: true }] },
    { id: 'hipnotizado', nombre: 'Hipnotizado', icono: 'espiral', categoria: 'mental', subcategoria: 'ilusion', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'percepcion_alterada', probabilidad: 50 }] },
    { id: 'dormido', nombre: 'Dormido', icono: 'sueno', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'perder_turno', permite_reacciones: false }, { tipo: 'modificador_movimiento', modo: 'cero' }], despertar: { recibir_dano: true } },
    { id: 'paralizado', nombre: 'Paralizado', icono: 'cadenas', categoria: 'fisico', duracion: { tipo: 'salvacion', salvacion: SALV }, efectos: [{ tipo: 'perder_turno', primer_turno: true, permite_reacciones: true }, { tipo: 'modificador_movimiento', modo: 'cero' }], despertar: { salvacion: SALV } },
    { id: 'en_trance', nombre: 'En trance', icono: 'espiral', categoria: 'mental', subcategoria: 'confusion', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [{ tipo: 'perder_turno', permite_reacciones: false }, { tipo: 'modificador_movimiento', modo: 'cero' }] },
    { id: 'guardia', nombre: 'Guardia', icono: 'escudo', categoria: 'fisico', duracion: { tipo: 'hasta_su_turno' }, efectos: [{ tipo: 'bonos', bonos: { armadura: 2 } }] },
    { id: 'ciego', nombre: 'Ceguera: -4 al próximo ataque', icono: 'ojo_cerrado', categoria: 'elemental', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'bonos', bonos: { bono_impacto: -4 } }], descripcion: 'Se consume en su próximo ataque.' },
    { id: 'escarcha', nombre: 'Escarcha: ARM a la mitad hasta el próximo ataque', icono: 'hielo', categoria: 'elemental', origen: 'hielo', duracion: { tipo: 'combate' }, efectos: [], descripcion: 'ARM a la mitad contra el próximo ataque.' },
    { id: 'luminoso', nombre: 'Luminoso: brilla y todos lo ven', icono: 'corona', categoria: 'elemental', origen: 'luz_sagrada', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [], descripcion: 'Con iluminación, emite luz a su alrededor: no puede esconderse en la oscuridad.' },
    { id: 'marca_luz', nombre: 'Marcado por la Luz', icono: 'corona', categoria: 'elemental', origen: 'luz_sagrada', duracion: { tipo: 'combate' }, efectos: [], descripcion: 'El próximo golpe estalla con 1d6.' },
];
const POR_ID = new Map(CATALOGO_ESTADOS.map(d => [d.id, d]));
const definicionBase = (id) => id ? POR_ID.get(id) : undefined;
/** Definición de una instancia activa: la copia que lleva (estado creado en el Yunque) o la del catálogo. */
function definicionDe(inst) {
    return inst.def || definicionBase(inst.tipo || inst.id);
}
const primitivas = (d, tipo) => (d?.efectos || []).filter((p) => p.tipo === tipo);
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const salvValida = (s) => !s || (entero(s.cd, 1, 100) && /^[a-z_][a-z0-9_]*$/.test(s.atributo || ''));
/** Forma de un efecto visual suelto sin consultar el catálogo (este módulo lo incrusta el motor Edge). */
function animacionSueltaValida(a) {
    if (a === undefined)
        return true;
    if (!a || typeof a !== 'object' || Array.isArray(a))
        return false;
    const { id, escala } = a;
    return typeof id === 'string' && /^[a-z0-9_-]{1,100}$/.test(id) && (escala === undefined || typeof escala === 'number' && Number.isFinite(escala) && escala >= 0.5 && escala <= 4);
}
function validarDefinicionEstado(d) {
    if (!d || typeof d !== 'object')
        return 'Estado sin definir.';
    if (!/^[a-z_][a-z0-9_]{0,63}$/.test(d.id || ''))
        return 'El estado necesita un identificador (letras minúsculas y guiones bajos).';
    if (typeof d.nombre !== 'string' || !d.nombre.trim() || d.nombre.length > 120)
        return 'El estado necesita un nombre.';
    if (!CATEGORIAS_ESTADO.includes(d.categoria))
        return 'Categoría de estado inválida.';
    const du = d.duracion;
    if (!du || !['turnos', 'combate', 'salvacion', 'hasta_su_turno'].includes(du.tipo))
        return 'Elige una duración.';
    if (du.tipo === 'turnos' && !entero(du.turnos, 1, 99))
        return 'La duración va de 1 a 99 turnos.';
    if (du.tipo === 'salvacion' && (!du.salvacion || !salvValida(du.salvacion)))
        return 'Configura la salvación que termina el estado.';
    if (!Array.isArray(d.efectos) || d.efectos.length > 8)
        return 'Hasta 8 primitivas por estado.';
    if (d.despertar && !salvValida(d.despertar.salvacion))
        return 'Salvación de despertar inválida.';
    if (d.origen !== undefined && !/^[a-z_][a-z0-9_]{0,63}$/.test(d.origen))
        return 'Origen inválido.';
    if (!animacionSueltaValida(d.animacion))
        return `${d.nombre}: animación inválida (tamaño de 0.5 a 4 casillas).`;
    for (const p of d.efectos) {
        if (!p || !(p.tipo in NOMBRE_PRIMITIVA))
            return 'Primitiva desconocida.';
        if (p.tipo === 'movimiento_forzado' && (!['alejar', 'acercar'].includes(p.sentido) || !entero(p.min, 0, 12) || !entero(p.max, 1, 12) || p.min > p.max))
            return 'Movimiento forzado: de 0 a 12 casillas (mínimo ≤ máximo).';
        if (p.tipo === 'cesion_control' && !['gm', 'fuente'].includes(p.controlador))
            return 'Elige quién controla.';
        if (p.tipo === 'percepcion_alterada' && !entero(p.probabilidad, 0, 100))
            return 'Probabilidad de 0 a 100.';
        if ((p.tipo === 'dano_periodico' || p.tipo === 'curacion_periodica') && (!entero(p.cantidad, 1, 20) || !entero(p.caras, 2, 100) || !['inicio', 'fin'].includes(p.momento)))
            return 'Dados periódicos de 1 a 20 y de 2 a 100 caras.';
        if (p.tipo === 'dano_periodico' && (!/^[a-z_][a-z0-9_]{0,63}$/.test(p.tipo_dano || '') || !salvValida(p.salvacion_termina)))
            return 'Indica el tipo de daño periódico.';
        if (p.tipo === 'modificador_movimiento' && (!['cero', 'mitad', 'restar'].includes(p.modo) || (p.modo === 'restar' && !entero(p.valor, 1, 30))))
            return 'Modificador de movimiento inválido.';
        if (p.tipo === 'vulnerabilidad_elemental' && (!Array.isArray(p.reacciones) || !p.reacciones.length || p.reacciones.some(r => !r || !r.elemento || !r.nombre || (r.dados && (!entero(r.dados.cantidad, 1, 20) || !entero(r.dados.caras, 2, 100))) || (r.multiplicador !== undefined && !(r.multiplicador > 0 && r.multiplicador <= 5)))))
            return 'Cada reacción elemental necesita elemento, nombre y valores válidos.';
        if (p.tipo === 'bonos' && (!p.bonos || Object.entries(p.bonos).some(([k, v]) => !/^[a-z_][a-z0-9_]*$/.test(k) || !Number.isFinite(v) || Math.abs(v) > 1000)))
            return 'Bonos inválidos.';
        if (p.tipo === 'capa' && !CAPAS_ESTADO.includes(p.capa))
            return 'Elige la capa del tablero.';
        if (p.tipo === 'anular_ataques' && (!entero(p.cargas, 1, 10) || !['intento', 'impacto'].includes(p.consume)))
            return 'Anular ataques: de 1 a 10 cargas que se gastan al intento o al impacto.';
        if (p.tipo === 'inmunidad') {
            const e = validarInmunidades(p.inmunidades);
            if (e)
                return e;
            if (!p.inmunidades?.length)
                return 'Añade al menos una inmunidad.';
        }
    }
    return null;
}
/** Bonos que suma la definición (además de los bonos propios de la instancia). */
function bonosDefinicion(d) {
    const r = {};
    for (const p of primitivas(d, 'bonos'))
        for (const [k, v] of Object.entries(p.bonos))
            r[k] = (r[k] || 0) + v;
    return r;
}
/** Turnos iniciales de una instancia. 0 = hasta que se consuma o termine el combate. */
function turnosIniciales(d, pedidos) {
    if (d.duracion.tipo === 'turnos')
        return Math.max(1, pedidos || d.duracion.turnos);
    if (d.duracion.tipo === 'hasta_su_turno')
        return 1;
    return pedidos && pedidos > 0 && d.duracion.tipo !== 'salvacion' ? pedidos : 0;
}
function movimientoPermitido(defs, base) {
    let v = base;
    for (const d of defs)
        for (const p of primitivas(d, 'modificador_movimiento'))
            v = p.modo === 'cero' ? 0 : p.modo === 'mitad' ? Math.floor(v / 2) : Math.max(0, v - (p.valor || 0));
    return v;
}
const permiteReacciones = (defs) => !defs.some(d => primitivas(d, 'perder_turno').some(p => p.permite_reacciones === false));
const SUJETO_TIPO = { fuego: 'fuego', veneno: 'veneno', agua: 'agua', hielo: 'hielo', electricidad: 'rayo', luz_sagrada: 'luz sagrada' };
/** Frase en lenguaje claro: la misma en el editor del Yunque y en el tooltip de combate. */
function describirEstado(d) {
    const partes = [];
    for (const p of d.efectos) {
        if (p.tipo === 'perder_turno')
            partes.push((p.primer_turno ? 'pierde siempre su primer turno' : 'pierde su turno') + (p.consumir ? ' (una vez)' : '') + (p.permite_reacciones === false ? ', sin reacciones' : ''));
        if (p.tipo === 'movimiento_forzado')
            partes.push(`${p.sentido === 'alejar' ? 'se aleja' : 'se acerca'} ${p.min === p.max ? p.max : `${p.min}–${p.max}`} casillas de su fuente cada turno${p.no_ataca_fuente ? ' y no puede atacarla' : ''}`);
        if (p.tipo === 'cesion_control')
            partes.push(p.controlador === 'gm' ? 'el GM decide sus actos' : 'quien lo lanzó decide sus actos (el GM puede cortarlo)');
        if (p.tipo === 'percepcion_alterada')
            partes.push(`ve los bandos invertidos (${p.probabilidad} % cada turno)`);
        if (p.tipo === 'dano_periodico')
            partes.push(`recibe ${p.cantidad}d${p.caras} de ${SUJETO_TIPO[p.tipo_dano] || p.tipo_dano.replace(/_/g, ' ')} al ${p.momento} de su turno${p.salvacion_termina ? ` (salvación CD ${p.salvacion_termina.cd} para apagarlo)` : ''}`);
        if (p.tipo === 'curacion_periodica')
            partes.push(`recupera ${p.cantidad}d${p.caras} de vida al ${p.momento} de su turno`);
        if (p.tipo === 'modificador_movimiento')
            partes.push(p.modo === 'cero' ? 'no puede moverse' : p.modo === 'mitad' ? 'se mueve a la mitad' : `pierde ${p.valor} casillas de movimiento`);
        if (p.tipo === 'vulnerabilidad_elemental')
            partes.push(`reacciona con ${p.reacciones.map(r => `${SUJETO_TIPO[r.elemento] || r.elemento} (${r.nombre})`).join(', ')}${p.consume ? ' y se consume' : ''}`);
        if (p.tipo === 'bonos')
            partes.push(Object.entries(p.bonos).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${etiquetaClave(k)}`).join(', '));
        if (p.tipo === 'capa')
            partes.push(NOMBRE_CAPA[p.capa].toLowerCase().replace(/^en /, 'pasa a estar en ').replace(/^bajo /, 'pasa a estar bajo '));
        if (p.tipo === 'anular_ataques')
            partes.push(`anula ${p.cargas === 1 ? 'el siguiente ataque' : `los siguientes ${p.cargas} ataques`} que ${p.consume === 'intento' ? 'reciba' : 'le impacten'}`);
        if (p.tipo === 'inmunidad')
            partes.push(`inmune a ${p.inmunidades.map(i => i.valor.replace(/_/g, ' ')).join(', ')}`);
    }
    if (d.despertar?.recibir_dano)
        partes.push('despierta al recibir daño');
    if (d.despertar?.salvacion)
        partes.push(`salvación CD ${d.despertar.salvacion.cd} al inicio de cada turno para terminarlo`);
    const du = d.duracion;
    const dura = du.tipo === 'turnos' ? `dura ${du.turnos} ${du.turnos === 1 ? 'turno' : 'turnos'}` : du.tipo === 'combate' ? 'dura hasta que se consuma o acabe el combate' : du.tipo === 'salvacion' ? `dura hasta superar CD ${du.salvacion.cd}` : 'dura hasta el inicio de su siguiente turno';
    return `${d.nombre}: ${[...partes, dura].filter(Boolean).join('; ')}.`;
}
/** Nueva definición vacía para el editor. */
const estadoVacio = (id = 'estado_nuevo') => ({ id, nombre: 'Nuevo estado', categoria: 'narrativo', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [] });
/** Estados antiguos sin primitiva «Capa»: la capa se deducía del nombre. Solo se usa como respaldo. */
const CAPA_POR_NOMBRE = [
    ['aire', /\b(en vuelo|vuelo|volando|levitando|levita)\b/i],
    ['subsuelo', /\b(bajo tierra|enterrad[oa]|excavando|subsuelo)\b/i],
    ['agua', /\b(sumergid[oa]|bajo el agua|nadando)\b/i],
    ['plano', /\b(otro plano|et[eé]re[oa]|plano astral|desplazad[oa] de plano)\b/i],
];
const capaPorNombre = (texto) => CAPA_POR_NOMBRE.find(([, p]) => p.test(texto))?.[0];
/**
 * Capa del tablero de quien lleva estos estados. Manda la primitiva «Capa»; luego el vuelo del motor; y solo los
 * estados antiguos sin definición se deducen por su nombre.
 */
function capaDeEstados(estados) {
    for (const e of estados) {
        const p = primitivas(definicionDe(e), 'capa')[0];
        if (p)
            return p.capa;
    }
    if (estados.some(e => (e.tipo || e.id) === 'vuelo'))
        return 'aire';
    for (const e of estados) {
        if (definicionDe(e))
            continue;
        const c = capaPorNombre(`${e.nombre || ''} ${e.tipo || ''}`);
        if (c)
            return c;
    }
    return 'suelo';
}
const ICONO_CATEGORIA = { mental: 'alma', fisico: 'espada', elemental: 'fuego', narrativo: 'libro' };
/** Icono automático (sin elegir uno): el de su primera primitiva o, si no tiene, el de su categoría. */
function iconoAutomatico(d) {
    const p = d?.efectos?.[0];
    if (p)
        return p.tipo === 'capa' ? ICONO_CAPA[p.capa] || 'ala' : ICONO_PRIMITIVA[p.tipo] || 'yugen';
    return d ? ICONO_CATEGORIA[d.categoria] || 'yugen' : 'yugen';
}
/** Icono que se muestra: el elegido por el GM o el automático. Todo estado tiene uno. */
const iconoEstado = (d) => d?.icono || iconoAutomatico(d);
/** Tipos antiguos que el motor resuelve con los turnos de la acción, no con su definición. */
const TIPOS_ESTADO_LEGADO = ['narrativo', 'veneno', 'regeneracion', 'aturdido', 'quemadura'];
/**
 * La definición tal como la aplica una acción: los turnos que pide la acción sustituyen a los del estado cuando el
 * motor los usa (ver `turnosIniciales` y el camino «legado» de resolverEfecto). Así la frase dice la duración real.
 */
function definicionAplicada(d, pedidos, legado = false) {
    if (legado)
        return { ...d, duracion: { tipo: 'turnos', turnos: Math.max(1, pedidos || 1) } };
    if (pedidos > 0 && (d.duracion.tipo === 'turnos' || d.duracion.tipo === 'combate'))
        return { ...d, duracion: { tipo: 'turnos', turnos: pedidos } };
    return d;
}

return { TIPOS_ESTADO_LEGADO, iconoEstado, capaDeEstados, describirEstado, definicionDe, definicionBase, primitivas, bonosDefinicion, turnosIniciales, movimientoPermitido, permiteReacciones, aspectoEstadoOcular };
})();
const { potenciar, potenciadoresPara, etiquetasDe, describirPotenciado } = (() => {
const { validarRecurso } = (() => {
const EVENTOS_RECURSO = { inicio_combate: 'Al empezar el combate', inicio_turno: 'Al iniciar su turno', fin_turno: 'Al terminar su turno', causar_dano: 'Al causar daño', recibir_dano: 'Al recibir daño', usar_etiqueta: 'Al usar una técnica con etiqueta' };
const ID = /^[a-z_][a-z0-9_]{0,40}$/;
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
function validarRecurso(r) {
    if (!r || typeof r !== 'object')
        return 'Recurso sin definir.';
    if (!ID.test(r.id || ''))
        return 'El recurso necesita un identificador (minúsculas y guiones bajos).';
    if (typeof r.nombre !== 'string' || !r.nombre.trim() || r.nombre.length > 60)
        return 'El recurso necesita un nombre.';
    const t = r.tope;
    if (!t || (t.tipo === 'fijo' ? !entero(t.valor, 1, 1000) : t.tipo === 'atributo' ? !/^[a-z_][a-z0-9_]*$/.test(t.atributo || '') || !(t.multiplicador > 0 && t.multiplicador <= 100) : true))
        return 'Configura el tope (fijo de 1 a 1000 o por atributo).';
    if (!entero(r.inicial, 0, 1000))
        return 'Valor inicial de 0 a 1000.';
    if (!Array.isArray(r.generacion) || r.generacion.length > 8)
        return 'Hasta 8 formas de generarlo.';
    for (const g of r.generacion) {
        if (!g || !(g.evento in EVENTOS_RECURSO) || !entero(g.cantidad, -100, 100) || g.cantidad === 0)
            return 'Cada generación necesita un evento y una cantidad distinta de 0.';
        if (g.evento === 'usar_etiqueta' && !g.etiqueta)
            return 'Elige la etiqueta que lo genera.';
    }
    if (r.consumo?.maximo_por_uso !== undefined && !entero(r.consumo.maximo_por_uso, 1, 1000))
        return 'Máximo por uso de 1 a 1000.';
    if (r.recuperacion && !['vaciar', 'conservar', 'inicial'].includes(r.recuperacion))
        return 'Recuperación inválida.';
    if (r.visible && !['todos', 'propio', 'gm'].includes(r.visible))
        return 'Visibilidad inválida.';
    return null;
}
function topeRecurso(r, stats) {
    if (r.tope.tipo === 'fijo')
        return r.tope.valor;
    return Math.max(r.tope.minimo ?? 1, Math.floor((stats[r.tope.atributo] || 0) * r.tope.multiplicador));
}
/** Nuevo saldo tras un evento. Nunca supera el tope ni baja de 0. Sin generación para el evento: igual. */
function generarRecurso(r, saldo, evento, stats, etiquetas = []) {
    const tope = topeRecurso(r, stats);
    let v = saldo;
    for (const g of r.generacion)
        if (g.evento === evento && (g.evento !== 'usar_etiqueta' || etiquetas.includes(g.etiqueta || '')))
            v += g.cantidad;
    return Math.max(0, Math.min(tope, v));
}
/** Gasta del saldo. Lanza un error si no alcanza o supera el máximo por uso: el motor nunca gasta de más. */
function gastarRecurso(r, saldo, cantidad) {
    if (!Number.isInteger(cantidad) || cantidad < 0)
        throw Error(`${r.nombre}: cantidad inválida.`);
    if (r.consumo?.maximo_por_uso && cantidad > r.consumo.maximo_por_uso)
        throw Error(`${r.nombre}: como máximo ${r.consumo.maximo_por_uso} por uso.`);
    if (cantidad > saldo)
        throw Error(`${r.nombre}: saldo insuficiente (${saldo}).`);
    return saldo - cantidad;
}
/** Ejemplo de laboratorio (propuesta Kuro, no aprobada): se crea desde el Yunque como cualquier otro recurso. */
const EJEMPLO_CB = { id: 'carga_bioelectrica', nombre: 'Carga Bioeléctrica', tope: { tipo: 'fijo', valor: 6 }, inicial: 1, generacion: [{ evento: 'inicio_turno', cantidad: 1 }, { evento: 'recibir_dano', cantidad: 1 }], recuperacion: 'inicial', visible: 'todos', color: '#6cc8ff' };
const recursoVacio = (id = 'recurso_nuevo') => ({ id, nombre: 'Nuevo recurso', tope: { tipo: 'fijo', valor: 5 }, inicial: 0, generacion: [{ evento: 'inicio_turno', cantidad: 1 }], recuperacion: 'inicial', visible: 'todos', color: '#d6a84a' });

return { validarRecurso };
})();
/** Lista cerrada de etiquetas de técnica (el editor no admite texto libre). */
const ETIQUETAS = ['ataque', 'area', 'proyectil', 'cuerpo_a_cuerpo', 'distancia', 'fisica', 'magica', 'natural', 'fuego', 'agua', 'electricidad', 'hielo', 'luz_sagrada', 'curacion', 'estado'];
const NOMBRE_ETIQUETA = { ataque: 'Ataque', area: 'Área', proyectil: 'Proyectil', cuerpo_a_cuerpo: 'Cuerpo a cuerpo', distancia: 'Distancia', fisica: 'Física', magica: 'Mágica', natural: 'Natural', fuego: 'Fuego', agua: 'Agua', electricidad: 'Rayo', hielo: 'Hielo', luz_sagrada: 'Luz sagrada', curacion: 'Curación', estado: 'Estado' };
const MOMENTOS_CAPA = { lanzar: 'Al lanzar', impacto: 'En cada golpe' };
/** Tamaño de la capa con el gasto mínimo; con el máximo crece hasta un 60 % más (tope: 4 casillas). */
const ESCALA_CAPA = 1.5, CRECIMIENTO_CAPA = .6;
function escalaCapa(base, unidades, recurso) {
    const b = base ?? ESCALA_CAPA;
    const t = recurso && recurso.max > recurso.min ? Math.max(0, Math.min(1, (unidades - recurso.min) / (recurso.max - recurso.min))) : 0;
    return Math.min(4, Math.round(b * (1 + CRECIMIENTO_CAPA * t) * 100) / 100);
}
const MAX_COMPONENTES = 3;
const ELEMENTOS_VALIDOS = ['ninguno', 'fuego', 'agua', 'electricidad', 'hielo', 'luz_sagrada'];
const NOMBRE_ELEMENTO = { ninguno: 'físico', fuego: 'fuego', agua: 'agua', electricidad: 'electricidad', hielo: 'hielo', luz_sagrada: 'luz sagrada' };
const ID = /^[a-z_][a-z0-9_]{0,40}$/;
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
function elementoBase(e) {
    if (e.elemento)
        return e.elemento;
    const t = (e.tipo_dano || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    return t === 'fuego' ? 'fuego' : t === 'agua' ? 'agua' : ['electrico', 'electricidad'].includes(t) ? 'electricidad' : ['hielo', 'frio'].includes(t) ? 'hielo' : ['luz sagrada', 'luz_sagrada'].includes(t) ? 'luz_sagrada' : 'ninguno';
}
/** Etiquetas de una técnica: las declaradas y las derivadas (naturaleza, elemento, área, distancia). */
function etiquetasDe(e) {
    const r = new Set(e.etiquetas || []);
    if (e.efecto === 'dano')
        r.add('ataque');
    if (e.efecto === 'curacion')
        r.add('curacion');
    if (e.efecto === 'estado')
        r.add('estado');
    const nat = e.naturaleza && e.naturaleza !== 'automatica' ? e.naturaleza : (e.coste_ph || 0) > 0 ? 'magica' : (e.coste_fatiga || 0) > 0 ? 'natural' : 'fisica';
    r.add(nat);
    for (const c of e.componentes?.length ? e.componentes : [{ elemento: elementoBase(e) }])
        if (c.elemento !== 'ninguno')
            r.add(c.elemento);
    const t = e.tablero;
    if (t && t.forma !== 'individual')
        r.add('area');
    if (t && t.alcance > 1) {
        r.add('distancia');
        if (e.efecto === 'dano')
            r.add('proyectil');
    }
    else if (e.efecto === 'dano')
        r.add('cuerpo_a_cuerpo');
    return [...r];
}
function validarPotenciador(p, recursos = []) {
    if (!p || !ID.test(p.id || ''))
        return 'El potenciador necesita un identificador.';
    if (typeof p.nombre !== 'string' || !p.nombre.trim() || p.nombre.length > 80)
        return 'El potenciador necesita un nombre.';
    if (!Array.isArray(p.acepta) || !p.acepta.length || p.acepta.some(x => !ETIQUETAS.includes(x)))
        return 'Un potenciador acepta al menos una etiqueta de la lista.';
    if (!Array.isArray(p.componentes_anadidos) || p.componentes_anadidos.length > 2)
        return 'Hasta 2 componentes por potenciador.';
    if (!p.componentes_anadidos.length && !p.efectos_extra?.estado)
        return 'Un potenciador añade al menos un componente o un efecto.';
    for (const c of p.componentes_anadidos)
        if (!ELEMENTOS_VALIDOS.includes(c.elemento) || !entero(c.cantidad, 1, 20) || !entero(c.caras, 2, 100))
            return 'Cada componente necesita elemento y dados válidos.';
    const k = p.coste || {};
    if (k.ph !== undefined && !entero(k.ph, 0, 999) || k.fatiga !== undefined && !entero(k.fatiga, 0, 999))
        return 'Coste de PH o Fatiga inválido.';
    if (k.recurso) {
        if (!recursos.some(r => r.id === k.recurso.id))
            return 'El coste usa un recurso que el rasgo no define.';
        if (!entero(k.recurso.min, 0, 100) || !entero(k.recurso.max, 1, 100) || k.recurso.min > k.recurso.max)
            return 'Unidades de recurso: mínimo ≤ máximo (1 a 100).';
    }
    if (p.componentes_anadidos.some(c => c.por_unidad) && !k.recurso)
        return 'Los dados por unidad necesitan un coste de recurso.';
    if (p.limite_por_uso !== 1)
        return 'Un potenciador se aplica una vez por ejecución.';
    if (p.animacion !== undefined) {
        if (!p.animacion || typeof p.animacion !== 'object' || Array.isArray(p.animacion) || Object.keys(p.animacion).some(k => !(k in MOMENTOS_CAPA)))
            return 'Animación del potenciador inválida.';
        for (const a of Object.values(p.animacion))
            if (a !== undefined && (!a || typeof a.id !== 'string' || !/^[a-z0-9_-]{1,100}$/.test(a.id) || a.escala !== undefined && (typeof a.escala !== 'number' || !Number.isFinite(a.escala) || a.escala < .5 || a.escala > 4)))
                return 'Animación del potenciador inválida (tamaño de 0.5 a 4 casillas).';
    }
    return null;
}
function validarRasgo(r) {
    if (!r || typeof r !== 'object')
        return 'Rasgo sin definir.';
    if (!ID.test(r.id || ''))
        return 'El rasgo necesita un identificador.';
    if (typeof r.nombre !== 'string' || !r.nombre.trim() || r.nombre.length > 80)
        return 'El rasgo necesita un nombre.';
    if (!['clan', 'linaje', 'adquirido'].includes(r.origen))
        return 'Origen del rasgo inválido.';
    if (!Array.isArray(r.recursos) || r.recursos.length > 4 || !Array.isArray(r.potenciadores) || r.potenciadores.length > 6)
        return 'Hasta 4 recursos y 6 potenciadores por rasgo.';
    if (new Set(r.recursos.map(x => x.id)).size !== r.recursos.length || new Set(r.potenciadores.map(x => x.id)).size !== r.potenciadores.length)
        return 'Identificadores repetidos en el rasgo.';
    for (const x of r.recursos) {
        const e = validarRecurso(x);
        if (e)
            return `${x.nombre || 'Recurso'}: ${e}`;
    }
    for (const p of r.potenciadores) {
        const e = validarPotenciador(p, r.recursos);
        if (e)
            return `${p.nombre || 'Potenciador'}: ${e}`;
    }
    return null;
}
const compatible = (p, e) => { const et = etiquetasDe(e); return p.acepta.some(x => et.includes(x)); };
/** Potenciadores que una técnica acepta, por rasgo. */
function potenciadoresPara(rasgos, e) {
    return rasgos.flatMap(r => r.potenciadores.filter(p => compatible(p, e)).map(potenciador => ({ rasgo: r, potenciador })));
}
/**
 * Aplica los potenciadores elegidos: el coste se paga UNA vez, un mismo rasgo no aplica dos potenciadores, y dos
 * componentes del mismo elemento y dado suman sus dados (máximo de componentes: MAX_COMPONENTES).
 */
function potenciar(e, rasgos, elecciones) {
    if (!Array.isArray(elecciones) || elecciones.length > 4)
        throw Error('Elige hasta 4 potenciadores.');
    const usados = new Set(), coste = { ph: 0, fatiga: 0, recursos: [] }, estados = [], capas = [];
    const comps = (e.componentes?.length ? e.componentes : [{ id: 'base', elemento: elementoBase(e), cantidad: e.cantidad, caras: e.caras, origen: 'base' }]).map(c => ({ ...c }));
    for (const el of elecciones) {
        const r = rasgos.find(x => x.id === el.rasgo), p = r?.potenciadores.find(x => x.id === el.potenciador);
        if (!r || !p)
            throw Error('Ese potenciador no está disponible.');
        if (usados.has(r.id))
            throw Error(`${r.nombre}: un rasgo aplica un solo potenciador por ejecución.`);
        usados.add(r.id);
        if (!compatible(p, e))
            throw Error(`${p.nombre} no es compatible con ${e.nombre}.`);
        const k = p.coste.recurso, unidades = k ? el.unidades ?? k.min : 1;
        if (k && (!Number.isInteger(unidades) || unidades < k.min || unidades > k.max))
            throw Error(`${p.nombre}: gasta de ${k.min} a ${k.max}.`);
        coste.ph += p.coste.ph || 0;
        coste.fatiga += p.coste.fatiga || 0;
        if (k && unidades > 0) {
            const def = r.recursos.find(x => x.id === k.id);
            const previo = coste.recursos.find(x => x.id === k.id);
            if (previo)
                previo.cantidad += unidades;
            else
                coste.recursos.push({ id: k.id, nombre: def.nombre, cantidad: unidades });
        }
        for (const c of p.componentes_anadidos) {
            const cantidad = c.cantidad * (c.por_unidad ? unidades : 1);
            if (!cantidad)
                continue;
            const mismo = comps.find(x => x.elemento === c.elemento && x.caras === c.caras && x.origen === 'potenciador');
            if (mismo)
                mismo.cantidad += cantidad;
            else
                comps.push({ id: `${r.id}:${p.id}`, elemento: c.elemento, cantidad, caras: c.caras, origen: 'potenciador', nombre: p.nombre });
        }
        if (p.efectos_extra?.estado)
            estados.push(p.efectos_extra.estado);
        for (const momento of Object.keys(MOMENTOS_CAPA)) {
            const impacto = momento === 'impacto' ? e.vfx?.impacto_potenciado?.[`${r.id}:${p.id}`] : undefined;
            const a = impacto ? { ...p.animacion?.impacto, id: impacto } : p.animacion?.[momento];
            if (a?.id)
                capas.push({ id: a.id, escala: escalaCapa(a.escala, unidades, k), momento });
        }
    }
    if (comps.length > MAX_COMPONENTES)
        throw Error(`Una técnica combina como máximo ${MAX_COMPONENTES} componentes.`);
    return { efecto: { ...e, componentes: comps }, coste, estados, capas };
}
function sigla(nombre) {
    const explicita = nombre.match(/\(([A-ZÁÉÍÓÚÜÑ0-9]{1,6})\)\s*$/)?.[1];
    return explicita || nombre.split(/\s+/).filter(p => p.length > 2).map(p => p[0].toUpperCase()).join('') || nombre.slice(0, 3);
}
const formula = (c) => `${c.cantidad}d${c.caras} ${NOMBRE_ELEMENTO[c.elemento] || c.elemento}`;
/** «Bola de fuego 2d6 fuego + 2d6 electricidad por 2 CB». */
function describirPotenciado(nombre, e, coste) {
    const comps = e.componentes || [];
    const pago = [...coste.recursos.map(r => `${r.cantidad} ${sigla(r.nombre)}`), ...(coste.ph ? [`${coste.ph} PH`] : []), ...(coste.fatiga ? [`${coste.fatiga} Fatiga`] : [])];
    return `${nombre} ${comps.map(formula).join(' + ')}${pago.length ? ` por ${pago.join(' y ')}` : ''}`;
}
/** Ejemplo de laboratorio (propuesta Kuro, no aprobada): se crea en el Yunque, no está en el motor. */
const EJEMPLO_BIOELECTRICIDAD = (cb) => ({ id: 'bioelectricidad', nombre: 'Bioelectricidad', origen: 'linaje', recursos: [cb],
    potenciadores: [{ id: 'carga_electrica', nombre: 'Carga eléctrica', acepta: ['ataque'], coste: { recurso: { id: cb.id, min: 1, max: 3 } }, componentes_anadidos: [{ elemento: 'electricidad', cantidad: 1, caras: 6, por_unidad: true }], limite_por_uso: 1 }] });

return { potenciar, potenciadoresPara, etiquetasDe, describirPotenciado };
})();
const { generarRecurso, gastarRecurso, topeRecurso } = (() => {
const EVENTOS_RECURSO = { inicio_combate: 'Al empezar el combate', inicio_turno: 'Al iniciar su turno', fin_turno: 'Al terminar su turno', causar_dano: 'Al causar daño', recibir_dano: 'Al recibir daño', usar_etiqueta: 'Al usar una técnica con etiqueta' };
const ID = /^[a-z_][a-z0-9_]{0,40}$/;
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
function validarRecurso(r) {
    if (!r || typeof r !== 'object')
        return 'Recurso sin definir.';
    if (!ID.test(r.id || ''))
        return 'El recurso necesita un identificador (minúsculas y guiones bajos).';
    if (typeof r.nombre !== 'string' || !r.nombre.trim() || r.nombre.length > 60)
        return 'El recurso necesita un nombre.';
    const t = r.tope;
    if (!t || (t.tipo === 'fijo' ? !entero(t.valor, 1, 1000) : t.tipo === 'atributo' ? !/^[a-z_][a-z0-9_]*$/.test(t.atributo || '') || !(t.multiplicador > 0 && t.multiplicador <= 100) : true))
        return 'Configura el tope (fijo de 1 a 1000 o por atributo).';
    if (!entero(r.inicial, 0, 1000))
        return 'Valor inicial de 0 a 1000.';
    if (!Array.isArray(r.generacion) || r.generacion.length > 8)
        return 'Hasta 8 formas de generarlo.';
    for (const g of r.generacion) {
        if (!g || !(g.evento in EVENTOS_RECURSO) || !entero(g.cantidad, -100, 100) || g.cantidad === 0)
            return 'Cada generación necesita un evento y una cantidad distinta de 0.';
        if (g.evento === 'usar_etiqueta' && !g.etiqueta)
            return 'Elige la etiqueta que lo genera.';
    }
    if (r.consumo?.maximo_por_uso !== undefined && !entero(r.consumo.maximo_por_uso, 1, 1000))
        return 'Máximo por uso de 1 a 1000.';
    if (r.recuperacion && !['vaciar', 'conservar', 'inicial'].includes(r.recuperacion))
        return 'Recuperación inválida.';
    if (r.visible && !['todos', 'propio', 'gm'].includes(r.visible))
        return 'Visibilidad inválida.';
    return null;
}
function topeRecurso(r, stats) {
    if (r.tope.tipo === 'fijo')
        return r.tope.valor;
    return Math.max(r.tope.minimo ?? 1, Math.floor((stats[r.tope.atributo] || 0) * r.tope.multiplicador));
}
/** Nuevo saldo tras un evento. Nunca supera el tope ni baja de 0. Sin generación para el evento: igual. */
function generarRecurso(r, saldo, evento, stats, etiquetas = []) {
    const tope = topeRecurso(r, stats);
    let v = saldo;
    for (const g of r.generacion)
        if (g.evento === evento && (g.evento !== 'usar_etiqueta' || etiquetas.includes(g.etiqueta || '')))
            v += g.cantidad;
    return Math.max(0, Math.min(tope, v));
}
/** Gasta del saldo. Lanza un error si no alcanza o supera el máximo por uso: el motor nunca gasta de más. */
function gastarRecurso(r, saldo, cantidad) {
    if (!Number.isInteger(cantidad) || cantidad < 0)
        throw Error(`${r.nombre}: cantidad inválida.`);
    if (r.consumo?.maximo_por_uso && cantidad > r.consumo.maximo_por_uso)
        throw Error(`${r.nombre}: como máximo ${r.consumo.maximo_por_uso} por uso.`);
    if (cantidad > saldo)
        throw Error(`${r.nombre}: saldo insuficiente (${saldo}).`);
    return saldo - cantidad;
}
/** Ejemplo de laboratorio (propuesta Kuro, no aprobada): se crea desde el Yunque como cualquier otro recurso. */
const EJEMPLO_CB = { id: 'carga_bioelectrica', nombre: 'Carga Bioeléctrica', tope: { tipo: 'fijo', valor: 6 }, inicial: 1, generacion: [{ evento: 'inicio_turno', cantidad: 1 }, { evento: 'recibir_dano', cantidad: 1 }], recuperacion: 'inicial', visible: 'todos', color: '#6cc8ff' };
const recursoVacio = (id = 'recurso_nuevo') => ({ id, nombre: 'Nuevo recurso', tope: { tipo: 'fijo', valor: 5 }, inicial: 0, generacion: [{ evento: 'inicio_turno', cantidad: 1 }], recuperacion: 'inicial', visible: 'todos', color: '#d6a84a' });

return { generarRecurso, gastarRecurso, topeRecurso };
})();
const { DESARMADO_BASE, GUARDIA_BASE, describirConcepto } = (() => {
const { validarDefinicionEstado } = (() => {
const { validarInmunidades } = (() => {
const TIPOS_INMUNIDAD = ['dano', 'estado', 'categoria'];
const MODOS_INMUNIDAD = ['bloquear_dano', 'bloquear_aplicacion', 'bloquear_todo', 'resistir'];
const SUBCATEGORIAS_MENTALES = ['control', 'miedo', 'ilusion', 'confusion', 'memoria', 'posesion'];
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, '_');
const NOMBRE_ELEMENTO = { fuego: 'al fuego', agua: 'al agua', electricidad: 'al rayo', hielo: 'al hielo', luz_sagrada: 'a la luz sagrada', veneno: 'al veneno', fisico: 'al daño físico', magica: 'a la magia', magico: 'a la magia' };
const capital = (t) => t ? t[0].toUpperCase() + t.slice(1).replace(/_/g, ' ') : t;
function validarInmunidades(lista) {
    if (lista === undefined)
        return null;
    if (!Array.isArray(lista) || lista.length > 40)
        return 'Configura hasta 40 inmunidades.';
    for (const i of lista) {
        if (!i || typeof i !== 'object' || !TIPOS_INMUNIDAD.includes(i.tipo) || !MODOS_INMUNIDAD.includes(i.modo))
            return 'Cada inmunidad necesita tipo y modo válidos.';
        if (typeof i.valor !== 'string' || !/^[a-z_][a-z0-9_:]{0,63}$/.test(norm(i.valor)))
            return 'Cada inmunidad necesita un daño, estado o categoría.';
        if (i.tipo === 'estado' && i.modo === 'bloquear_dano')
            return 'Un estado no causa daño propio: usa «impedir que se aplique».';
        if (i.duracion !== undefined && !['permanente', 'equipada', 'turnos'].includes(i.duracion))
            return 'Duración de inmunidad inválida.';
        if (i.duracion === 'turnos' && (!Number.isInteger(i.turnos) || i.turnos < 1 || i.turnos > 99))
            return 'Indica de 1 a 99 turnos.';
    }
    return null;
}
/** `ignora`: entradas `dano:fuego`, `estado:quemadura`, `categoria:mental` o `categoria:mental:control`. */
function ignoraInmunidad(i, ignora = []) {
    const v = norm(i.valor);
    return ignora.map(norm).some(x => {
        const [t, ...resto] = x.split(':');
        const valor = resto.join(':');
        if (t !== i.tipo)
            return false;
        return valor === v || (i.tipo === 'categoria' && (v.startsWith(valor + ':') || valor.startsWith(v + ':')));
    });
}
function coincideCategoria(valor, c) {
    if (!c.categoria)
        return false;
    const cat = norm(c.categoria), sub = c.subcategoria ? norm(c.subcategoria) : '';
    const [vc, vs] = valor.split(':');
    return vc === cat && (!vs || vs === sub);
}
/** Comprueba si un objetivo bloquea o resiste el candidato. Sin inmunidades nunca bloquea (regresión). */
function comprobarInmunidad(objetivo, c, ignora = []) {
    const lista = (Array.isArray(objetivo) ? objetivo : objetivo?.inmunidades) || [];
    let resistido;
    for (const i of lista) {
        if (ignoraInmunidad(i, ignora))
            continue;
        const v = norm(i.valor);
        let aplica = false;
        if (c.clase === 'dano') {
            const tipos = (c.tipos || []).map(norm);
            if (i.tipo === 'dano')
                aplica = tipos.includes(v) && ['bloquear_dano', 'bloquear_todo', 'resistir'].includes(i.modo);
            else if (i.tipo === 'categoria')
                aplica = coincideCategoria(v, c) && ['bloquear_dano', 'bloquear_todo', 'resistir'].includes(i.modo);
        }
        else {
            if (i.tipo === 'estado')
                aplica = !!c.estado && norm(c.estado) === v && i.modo !== 'bloquear_dano';
            else if (i.tipo === 'categoria')
                aplica = coincideCategoria(v, c) && i.modo !== 'bloquear_dano';
            else if (i.tipo === 'dano')
                aplica = !!c.origen && norm(c.origen) === v && (i.modo === 'bloquear_todo' || i.modo === 'resistir');
        }
        if (!aplica)
            continue;
        if (i.modo === 'resistir') {
            resistido ??= i;
            continue;
        }
        return { bloqueado: true, resistido: false, motivo: `inmune ${describirValor(i)}${i.origen ? ` (${i.origen})` : ''}` };
    }
    return resistido ? { bloqueado: false, resistido: true, motivo: `resiste ${describirValor(resistido)}${resistido.origen ? ` (${resistido.origen})` : ''}` } : { bloqueado: false, resistido: false, motivo: '' };
}
function describirValor(i) {
    const v = norm(i.valor);
    if (i.tipo === 'dano')
        return NOMBRE_ELEMENTO[v] || `al daño de ${v.replace(/_/g, ' ')}`;
    if (i.tipo === 'estado')
        return `a ${capital(v)}`;
    const [c, s] = v.split(':');
    const SUB = { ilusion: 'ilusión', confusion: 'confusión', posesion: 'posesión' };
    return s ? `a efectos ${c === 'mental' ? 'mentales' : c} de ${SUB[s] || s.replace(/_/g, ' ')}` : `a efectos ${c === 'mental' ? 'mentales' : c}`;
}
/** Frase para la vista previa del Yunque: «Inmune al fuego; no a Quemadura». */
function describirInmunidades(lista) {
    if (!lista.length)
        return 'Sin inmunidades.';
    const partes = lista.map(i => {
        const base = `${i.modo === 'resistir' ? 'Resiste' : 'Inmune'} ${describirValor(i)}`;
        const modo = i.modo === 'bloquear_aplicacion' && i.tipo !== 'estado' ? ' (no se le aplican sus estados)' : i.modo === 'bloquear_todo' && i.tipo === 'dano' ? ' (daño y estados de ese origen)' : '';
        const dura = i.duracion === 'equipada' ? ' mientras esté equipada' : i.duracion === 'turnos' ? ` durante ${i.turnos} turnos` : '';
        return base + modo + dura;
    });
    // Aclara el caso clásico: inmune al daño de un elemento pero no a su estado.
    const fuego = lista.find(i => i.tipo === 'dano' && norm(i.valor) === 'fuego' && i.modo === 'bloquear_dano');
    if (fuego && !lista.some(i => i.tipo === 'estado' && norm(i.valor) === 'quemadura'))
        partes.push('no a Quemadura');
    return capital(partes.join('; ')) + '.';
}

return { validarInmunidades };
})();
const { etiquetaClave } = (() => {
// Etiquetas legibles de las claves de atributo. Sin dependencias: la usan el motor y la interfaz.
/** Atributos de combate que entiende el motor. Una sola etiqueta por clave. */
const ATRIBUTOS_COMBATE = [
    { clave: 'vida', nombre: 'Vida máxima', corto: 'Vida' },
    { clave: 'vida_actual', nombre: 'Vida actual', corto: 'Vida act.' },
    { clave: 'ph', nombre: 'PH máximos', corto: 'PH' },
    { clave: 'ph_actual', nombre: 'PH actuales', corto: 'PH act.' },
    { clave: 'fatiga', nombre: 'Límite de fatiga', corto: 'Fatiga' },
    { clave: 'fatiga_actual', nombre: 'Fatiga actual', corto: 'Fatiga act.' },
    { clave: 'armadura', nombre: 'Armadura', corto: 'ARM' },
    { clave: 'dano', nombre: 'Daño adicional', corto: 'Daño' },
    { clave: 'bono_impacto', nombre: 'Precisión (bono al impacto)', corto: 'Precisión' },
    { clave: 'salvacion', nombre: 'Salvación', corto: 'Salvación' },
    { clave: 'iniciativa', nombre: 'Iniciativa', corto: 'Iniciativa' },
    { clave: 'movimiento', nombre: 'Movimiento', corto: 'Movim.' },
];
const POR_CLAVE = new Map(ATRIBUTOS_COMBATE.map(a => [a.clave, a]));
const nombreAtributo = (clave) => POR_CLAVE.get(clave)?.nombre ?? clave.replace(/_/g, ' ');
const cortoAtributo = (clave) => POR_CLAVE.get(clave)?.corto ?? clave.replace(/_/g, ' ');
/** Etiqueta para frases («+2 armadura», «precisión +1»): nunca muestra «bono_impacto» ni guiones bajos. */
function etiquetaClave(clave) {
    const n = POR_CLAVE.get(clave)?.nombre.replace(/\s*\(.*\)$/, '');
    if (!n)
        return clave.replace(/_/g, ' ');
    return /^.[a-záéíóúñ]/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n;
}

return { etiquetaClave };
})();
const CAPAS_ESTADO = ['aire', 'subsuelo', 'agua', 'plano'];
const NOMBRE_CAPA = { aire: 'En el aire', subsuelo: 'Bajo tierra', agua: 'Bajo el agua', plano: 'En otro plano' };
const ICONO_CAPA = { aire: 'ala', subsuelo: 'subsuelo', agua: 'agua', plano: 'portal' };
const ASPECTOS_OCULARES = {
    asustado: { etiqueta: 'Asustado', recurso: 'trance-ocular', color: '#fbbf65', prioridad: 3 },
    hipnotizado: { etiqueta: 'Hipnosis', recurso: 'ilusion-ocular', color: '#d8a7ff', prioridad: 4 },
    disonancia_perceptiva: { etiqueta: 'Disonancia', recurso: 'falsa-percepcion', color: '#76dcff', prioridad: 4 },
    control_mental: { etiqueta: 'Control mental', recurso: 'dominacion-ocular', color: '#ff8dbb', prioridad: 1 },
    dominio_ocular: { etiqueta: 'Dominio ocular', recurso: 'dominio-marchito', color: '#ff747d', prioridad: 1 },
    colapso_energetico: { etiqueta: 'Colapso', recurso: 'colapso-energetico', color: '#6cf5db', prioridad: 2 },
    sueno_eterno: { etiqueta: 'Sueño eterno', recurso: 'sueno-eterno', color: '#a7baff', prioridad: 0 },
    llama_negra: { etiqueta: 'Llama negra', recurso: 'llama-objetivo', color: '#c3a0f5', prioridad: 2 },
};
function aspectoEstadoOcular(clave) {
    return clave && Object.hasOwn(ASPECTOS_OCULARES, clave) ? ASPECTOS_OCULARES[clave] : undefined;
}
const NOMBRE_PRIMITIVA = { perder_turno: 'Perder turno', movimiento_forzado: 'Movimiento forzado', cesion_control: 'Cesión de control', percepcion_alterada: 'Percepción alterada', dano_periodico: 'Daño periódico', curacion_periodica: 'Curación periódica', modificador_movimiento: 'Modificador de movimiento', vulnerabilidad_elemental: 'Vulnerabilidad elemental', bonos: 'Bonos y penalizaciones', inmunidad: 'Inmunidad temporal', capa: 'Capa del tablero', anular_ataques: 'Anular ataques' };
const ICONO_PRIMITIVA = { perder_turno: 'alma', movimiento_forzado: 'ojo', cesion_control: 'alma', percepcion_alterada: 'ojo', dano_periodico: 'fuego', curacion_periodica: 'vida', modificador_movimiento: 'escudo', vulnerabilidad_elemental: 'agua', bonos: 'escudo', inmunidad: 'escudo', capa: 'ala', anular_ataques: 'escudo' };
const CATEGORIAS_ESTADO = ['mental', 'fisico', 'elemental', 'narrativo'];
const SALV = { cd: 12, atributo: 'salvacion' };
/** Catálogo base. Los estados del motor antiguo son ahora definiciones; sus resultados no cambian. */
const CATALOGO_ESTADOS = [
    { id: 'congelado', nombre: 'Congelado', icono: 'hielo', categoria: 'elemental', origen: 'hielo', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'perder_turno', consumir: true }], descripcion: 'Pierde su siguiente turno.' },
    { id: 'aturdido', nombre: 'Aturdido', icono: 'estrellas', categoria: 'fisico', duracion: { tipo: 'turnos', turnos: 1 }, efectos: [{ tipo: 'perder_turno', consumir: true }], descripcion: 'Pierde su siguiente turno.' },
    { id: 'mojado', nombre: 'Mojado', icono: 'agua', categoria: 'elemental', origen: 'agua', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'vulnerabilidad_elemental', consume: true, reacciones: [
                    { elemento: 'electricidad', nombre: 'Superconducción', multiplicador: 2, mensaje: 'Superconducción: daño principal × 2.' },
                    { elemento: 'luz_sagrada', nombre: 'Agua bendita', dados: { cantidad: 1, caras: 6 }, multiplicador: 2, solo_corruptos: true, mensaje: 'Agua bendita contra oscuridad/corrupción: daño sagrado × 2.' },
                    { elemento: 'hielo', nombre: 'Congelación', aplica_estado: 'congelado' },
                    { elemento: 'fuego', nombre: 'Onda de vapor', dados: { cantidad: 1, caras: 4 }, aplica_estado: 'ciego' }
                ] }], descripcion: 'El agua amplifica el siguiente elemento que lo toque.' },
    { id: 'quemadura', nombre: 'Quemadura', icono: 'fuego', categoria: 'elemental', origen: 'fuego', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'dano_periodico', cantidad: 1, caras: 4, tipo_dano: 'fuego', momento: 'inicio', salvacion_termina: SALV }] },
    { id: 'veneno', nombre: 'Envenenado', icono: 'calavera', categoria: 'fisico', origen: 'veneno', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'dano_periodico', cantidad: 1, caras: 4, tipo_dano: 'veneno', momento: 'inicio' }] },
    { id: 'regeneracion', nombre: 'Regeneración', icono: 'vida', categoria: 'fisico', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'curacion_periodica', cantidad: 1, caras: 4, momento: 'inicio' }] },
    { id: 'dominado', nombre: 'Dominado', icono: 'cadenas', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'cesion_control', controlador: 'gm' }], descripcion: 'El GM decide sus actos.' },
    { id: 'control_mental', nombre: 'Control mental', icono: 'alma', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [{ tipo: 'cesion_control', controlador: 'fuente' }], descripcion: 'Quien lo controla decide sus actos; el GM puede cortarlo.' },
    { id: 'asustado', nombre: 'Asustado', icono: 'miedo', categoria: 'mental', subcategoria: 'miedo', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'movimiento_forzado', sentido: 'alejar', min: 1, max: 2, no_ataca_fuente: true }] },
    { id: 'hipnotizado', nombre: 'Hipnotizado', icono: 'espiral', categoria: 'mental', subcategoria: 'ilusion', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'percepcion_alterada', probabilidad: 50 }] },
    { id: 'dormido', nombre: 'Dormido', icono: 'sueno', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'perder_turno', permite_reacciones: false }, { tipo: 'modificador_movimiento', modo: 'cero' }], despertar: { recibir_dano: true } },
    { id: 'paralizado', nombre: 'Paralizado', icono: 'cadenas', categoria: 'fisico', duracion: { tipo: 'salvacion', salvacion: SALV }, efectos: [{ tipo: 'perder_turno', primer_turno: true, permite_reacciones: true }, { tipo: 'modificador_movimiento', modo: 'cero' }], despertar: { salvacion: SALV } },
    { id: 'en_trance', nombre: 'En trance', icono: 'espiral', categoria: 'mental', subcategoria: 'confusion', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [{ tipo: 'perder_turno', permite_reacciones: false }, { tipo: 'modificador_movimiento', modo: 'cero' }] },
    { id: 'guardia', nombre: 'Guardia', icono: 'escudo', categoria: 'fisico', duracion: { tipo: 'hasta_su_turno' }, efectos: [{ tipo: 'bonos', bonos: { armadura: 2 } }] },
    { id: 'ciego', nombre: 'Ceguera: -4 al próximo ataque', icono: 'ojo_cerrado', categoria: 'elemental', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'bonos', bonos: { bono_impacto: -4 } }], descripcion: 'Se consume en su próximo ataque.' },
    { id: 'escarcha', nombre: 'Escarcha: ARM a la mitad hasta el próximo ataque', icono: 'hielo', categoria: 'elemental', origen: 'hielo', duracion: { tipo: 'combate' }, efectos: [], descripcion: 'ARM a la mitad contra el próximo ataque.' },
    { id: 'luminoso', nombre: 'Luminoso: brilla y todos lo ven', icono: 'corona', categoria: 'elemental', origen: 'luz_sagrada', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [], descripcion: 'Con iluminación, emite luz a su alrededor: no puede esconderse en la oscuridad.' },
    { id: 'marca_luz', nombre: 'Marcado por la Luz', icono: 'corona', categoria: 'elemental', origen: 'luz_sagrada', duracion: { tipo: 'combate' }, efectos: [], descripcion: 'El próximo golpe estalla con 1d6.' },
];
const POR_ID = new Map(CATALOGO_ESTADOS.map(d => [d.id, d]));
const definicionBase = (id) => id ? POR_ID.get(id) : undefined;
/** Definición de una instancia activa: la copia que lleva (estado creado en el Yunque) o la del catálogo. */
function definicionDe(inst) {
    return inst.def || definicionBase(inst.tipo || inst.id);
}
const primitivas = (d, tipo) => (d?.efectos || []).filter((p) => p.tipo === tipo);
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const salvValida = (s) => !s || (entero(s.cd, 1, 100) && /^[a-z_][a-z0-9_]*$/.test(s.atributo || ''));
/** Forma de un efecto visual suelto sin consultar el catálogo (este módulo lo incrusta el motor Edge). */
function animacionSueltaValida(a) {
    if (a === undefined)
        return true;
    if (!a || typeof a !== 'object' || Array.isArray(a))
        return false;
    const { id, escala } = a;
    return typeof id === 'string' && /^[a-z0-9_-]{1,100}$/.test(id) && (escala === undefined || typeof escala === 'number' && Number.isFinite(escala) && escala >= 0.5 && escala <= 4);
}
function validarDefinicionEstado(d) {
    if (!d || typeof d !== 'object')
        return 'Estado sin definir.';
    if (!/^[a-z_][a-z0-9_]{0,63}$/.test(d.id || ''))
        return 'El estado necesita un identificador (letras minúsculas y guiones bajos).';
    if (typeof d.nombre !== 'string' || !d.nombre.trim() || d.nombre.length > 120)
        return 'El estado necesita un nombre.';
    if (!CATEGORIAS_ESTADO.includes(d.categoria))
        return 'Categoría de estado inválida.';
    const du = d.duracion;
    if (!du || !['turnos', 'combate', 'salvacion', 'hasta_su_turno'].includes(du.tipo))
        return 'Elige una duración.';
    if (du.tipo === 'turnos' && !entero(du.turnos, 1, 99))
        return 'La duración va de 1 a 99 turnos.';
    if (du.tipo === 'salvacion' && (!du.salvacion || !salvValida(du.salvacion)))
        return 'Configura la salvación que termina el estado.';
    if (!Array.isArray(d.efectos) || d.efectos.length > 8)
        return 'Hasta 8 primitivas por estado.';
    if (d.despertar && !salvValida(d.despertar.salvacion))
        return 'Salvación de despertar inválida.';
    if (d.origen !== undefined && !/^[a-z_][a-z0-9_]{0,63}$/.test(d.origen))
        return 'Origen inválido.';
    if (!animacionSueltaValida(d.animacion))
        return `${d.nombre}: animación inválida (tamaño de 0.5 a 4 casillas).`;
    for (const p of d.efectos) {
        if (!p || !(p.tipo in NOMBRE_PRIMITIVA))
            return 'Primitiva desconocida.';
        if (p.tipo === 'movimiento_forzado' && (!['alejar', 'acercar'].includes(p.sentido) || !entero(p.min, 0, 12) || !entero(p.max, 1, 12) || p.min > p.max))
            return 'Movimiento forzado: de 0 a 12 casillas (mínimo ≤ máximo).';
        if (p.tipo === 'cesion_control' && !['gm', 'fuente'].includes(p.controlador))
            return 'Elige quién controla.';
        if (p.tipo === 'percepcion_alterada' && !entero(p.probabilidad, 0, 100))
            return 'Probabilidad de 0 a 100.';
        if ((p.tipo === 'dano_periodico' || p.tipo === 'curacion_periodica') && (!entero(p.cantidad, 1, 20) || !entero(p.caras, 2, 100) || !['inicio', 'fin'].includes(p.momento)))
            return 'Dados periódicos de 1 a 20 y de 2 a 100 caras.';
        if (p.tipo === 'dano_periodico' && (!/^[a-z_][a-z0-9_]{0,63}$/.test(p.tipo_dano || '') || !salvValida(p.salvacion_termina)))
            return 'Indica el tipo de daño periódico.';
        if (p.tipo === 'modificador_movimiento' && (!['cero', 'mitad', 'restar'].includes(p.modo) || (p.modo === 'restar' && !entero(p.valor, 1, 30))))
            return 'Modificador de movimiento inválido.';
        if (p.tipo === 'vulnerabilidad_elemental' && (!Array.isArray(p.reacciones) || !p.reacciones.length || p.reacciones.some(r => !r || !r.elemento || !r.nombre || (r.dados && (!entero(r.dados.cantidad, 1, 20) || !entero(r.dados.caras, 2, 100))) || (r.multiplicador !== undefined && !(r.multiplicador > 0 && r.multiplicador <= 5)))))
            return 'Cada reacción elemental necesita elemento, nombre y valores válidos.';
        if (p.tipo === 'bonos' && (!p.bonos || Object.entries(p.bonos).some(([k, v]) => !/^[a-z_][a-z0-9_]*$/.test(k) || !Number.isFinite(v) || Math.abs(v) > 1000)))
            return 'Bonos inválidos.';
        if (p.tipo === 'capa' && !CAPAS_ESTADO.includes(p.capa))
            return 'Elige la capa del tablero.';
        if (p.tipo === 'anular_ataques' && (!entero(p.cargas, 1, 10) || !['intento', 'impacto'].includes(p.consume)))
            return 'Anular ataques: de 1 a 10 cargas que se gastan al intento o al impacto.';
        if (p.tipo === 'inmunidad') {
            const e = validarInmunidades(p.inmunidades);
            if (e)
                return e;
            if (!p.inmunidades?.length)
                return 'Añade al menos una inmunidad.';
        }
    }
    return null;
}
/** Bonos que suma la definición (además de los bonos propios de la instancia). */
function bonosDefinicion(d) {
    const r = {};
    for (const p of primitivas(d, 'bonos'))
        for (const [k, v] of Object.entries(p.bonos))
            r[k] = (r[k] || 0) + v;
    return r;
}
/** Turnos iniciales de una instancia. 0 = hasta que se consuma o termine el combate. */
function turnosIniciales(d, pedidos) {
    if (d.duracion.tipo === 'turnos')
        return Math.max(1, pedidos || d.duracion.turnos);
    if (d.duracion.tipo === 'hasta_su_turno')
        return 1;
    return pedidos && pedidos > 0 && d.duracion.tipo !== 'salvacion' ? pedidos : 0;
}
function movimientoPermitido(defs, base) {
    let v = base;
    for (const d of defs)
        for (const p of primitivas(d, 'modificador_movimiento'))
            v = p.modo === 'cero' ? 0 : p.modo === 'mitad' ? Math.floor(v / 2) : Math.max(0, v - (p.valor || 0));
    return v;
}
const permiteReacciones = (defs) => !defs.some(d => primitivas(d, 'perder_turno').some(p => p.permite_reacciones === false));
const SUJETO_TIPO = { fuego: 'fuego', veneno: 'veneno', agua: 'agua', hielo: 'hielo', electricidad: 'rayo', luz_sagrada: 'luz sagrada' };
/** Frase en lenguaje claro: la misma en el editor del Yunque y en el tooltip de combate. */
function describirEstado(d) {
    const partes = [];
    for (const p of d.efectos) {
        if (p.tipo === 'perder_turno')
            partes.push((p.primer_turno ? 'pierde siempre su primer turno' : 'pierde su turno') + (p.consumir ? ' (una vez)' : '') + (p.permite_reacciones === false ? ', sin reacciones' : ''));
        if (p.tipo === 'movimiento_forzado')
            partes.push(`${p.sentido === 'alejar' ? 'se aleja' : 'se acerca'} ${p.min === p.max ? p.max : `${p.min}–${p.max}`} casillas de su fuente cada turno${p.no_ataca_fuente ? ' y no puede atacarla' : ''}`);
        if (p.tipo === 'cesion_control')
            partes.push(p.controlador === 'gm' ? 'el GM decide sus actos' : 'quien lo lanzó decide sus actos (el GM puede cortarlo)');
        if (p.tipo === 'percepcion_alterada')
            partes.push(`ve los bandos invertidos (${p.probabilidad} % cada turno)`);
        if (p.tipo === 'dano_periodico')
            partes.push(`recibe ${p.cantidad}d${p.caras} de ${SUJETO_TIPO[p.tipo_dano] || p.tipo_dano.replace(/_/g, ' ')} al ${p.momento} de su turno${p.salvacion_termina ? ` (salvación CD ${p.salvacion_termina.cd} para apagarlo)` : ''}`);
        if (p.tipo === 'curacion_periodica')
            partes.push(`recupera ${p.cantidad}d${p.caras} de vida al ${p.momento} de su turno`);
        if (p.tipo === 'modificador_movimiento')
            partes.push(p.modo === 'cero' ? 'no puede moverse' : p.modo === 'mitad' ? 'se mueve a la mitad' : `pierde ${p.valor} casillas de movimiento`);
        if (p.tipo === 'vulnerabilidad_elemental')
            partes.push(`reacciona con ${p.reacciones.map(r => `${SUJETO_TIPO[r.elemento] || r.elemento} (${r.nombre})`).join(', ')}${p.consume ? ' y se consume' : ''}`);
        if (p.tipo === 'bonos')
            partes.push(Object.entries(p.bonos).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${etiquetaClave(k)}`).join(', '));
        if (p.tipo === 'capa')
            partes.push(NOMBRE_CAPA[p.capa].toLowerCase().replace(/^en /, 'pasa a estar en ').replace(/^bajo /, 'pasa a estar bajo '));
        if (p.tipo === 'anular_ataques')
            partes.push(`anula ${p.cargas === 1 ? 'el siguiente ataque' : `los siguientes ${p.cargas} ataques`} que ${p.consume === 'intento' ? 'reciba' : 'le impacten'}`);
        if (p.tipo === 'inmunidad')
            partes.push(`inmune a ${p.inmunidades.map(i => i.valor.replace(/_/g, ' ')).join(', ')}`);
    }
    if (d.despertar?.recibir_dano)
        partes.push('despierta al recibir daño');
    if (d.despertar?.salvacion)
        partes.push(`salvación CD ${d.despertar.salvacion.cd} al inicio de cada turno para terminarlo`);
    const du = d.duracion;
    const dura = du.tipo === 'turnos' ? `dura ${du.turnos} ${du.turnos === 1 ? 'turno' : 'turnos'}` : du.tipo === 'combate' ? 'dura hasta que se consuma o acabe el combate' : du.tipo === 'salvacion' ? `dura hasta superar CD ${du.salvacion.cd}` : 'dura hasta el inicio de su siguiente turno';
    return `${d.nombre}: ${[...partes, dura].filter(Boolean).join('; ')}.`;
}
/** Nueva definición vacía para el editor. */
const estadoVacio = (id = 'estado_nuevo') => ({ id, nombre: 'Nuevo estado', categoria: 'narrativo', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [] });
/** Estados antiguos sin primitiva «Capa»: la capa se deducía del nombre. Solo se usa como respaldo. */
const CAPA_POR_NOMBRE = [
    ['aire', /\b(en vuelo|vuelo|volando|levitando|levita)\b/i],
    ['subsuelo', /\b(bajo tierra|enterrad[oa]|excavando|subsuelo)\b/i],
    ['agua', /\b(sumergid[oa]|bajo el agua|nadando)\b/i],
    ['plano', /\b(otro plano|et[eé]re[oa]|plano astral|desplazad[oa] de plano)\b/i],
];
const capaPorNombre = (texto) => CAPA_POR_NOMBRE.find(([, p]) => p.test(texto))?.[0];
/**
 * Capa del tablero de quien lleva estos estados. Manda la primitiva «Capa»; luego el vuelo del motor; y solo los
 * estados antiguos sin definición se deducen por su nombre.
 */
function capaDeEstados(estados) {
    for (const e of estados) {
        const p = primitivas(definicionDe(e), 'capa')[0];
        if (p)
            return p.capa;
    }
    if (estados.some(e => (e.tipo || e.id) === 'vuelo'))
        return 'aire';
    for (const e of estados) {
        if (definicionDe(e))
            continue;
        const c = capaPorNombre(`${e.nombre || ''} ${e.tipo || ''}`);
        if (c)
            return c;
    }
    return 'suelo';
}
const ICONO_CATEGORIA = { mental: 'alma', fisico: 'espada', elemental: 'fuego', narrativo: 'libro' };
/** Icono automático (sin elegir uno): el de su primera primitiva o, si no tiene, el de su categoría. */
function iconoAutomatico(d) {
    const p = d?.efectos?.[0];
    if (p)
        return p.tipo === 'capa' ? ICONO_CAPA[p.capa] || 'ala' : ICONO_PRIMITIVA[p.tipo] || 'yugen';
    return d ? ICONO_CATEGORIA[d.categoria] || 'yugen' : 'yugen';
}
/** Icono que se muestra: el elegido por el GM o el automático. Todo estado tiene uno. */
const iconoEstado = (d) => d?.icono || iconoAutomatico(d);
/** Tipos antiguos que el motor resuelve con los turnos de la acción, no con su definición. */
const TIPOS_ESTADO_LEGADO = ['narrativo', 'veneno', 'regeneracion', 'aturdido', 'quemadura'];
/**
 * La definición tal como la aplica una acción: los turnos que pide la acción sustituyen a los del estado cuando el
 * motor los usa (ver `turnosIniciales` y el camino «legado» de resolverEfecto). Así la frase dice la duración real.
 */
function definicionAplicada(d, pedidos, legado = false) {
    if (legado)
        return { ...d, duracion: { tipo: 'turnos', turnos: Math.max(1, pedidos || 1) } };
    if (pedidos > 0 && (d.duracion.tipo === 'turnos' || d.duracion.tipo === 'combate'))
        return { ...d, duracion: { tipo: 'turnos', turnos: pedidos } };
    return d;
}

return { validarDefinicionEstado };
})();
const DESARMADO_BASE = { id: 'desarmado', nombre: 'Ataque desarmado', alcance: 1, dano: { cantidad: 1, caras: 4, modificador: 0, tipo_dano: 'físico' }, coste: { ph: 0, fatiga: 0 }, animacion: 'punos', requiere_mano: true };
const GUARDIA_BASE = { id: 'guardia', nombre: 'Guardia', bonos: { armadura: 2 }, duracion: { tipo: 'hasta_su_turno' }, coste: { ph: 0, fatiga: 0 }, condiciones: {} };
const CONCEPTOS_BASE = { desarmado: DESARMADO_BASE, guardia: GUARDIA_BASE };
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
function validarConcepto(c) {
    if (!c || typeof c !== 'object' || !['desarmado', 'guardia'].includes(c.id))
        return 'Elige qué concepto sustituye (desarmado o guardia).';
    if (typeof c.nombre !== 'string' || !c.nombre.trim() || c.nombre.length > 60)
        return 'El concepto necesita un nombre.';
    if (!c.coste || !entero(c.coste.ph, 0, 999) || !entero(c.coste.fatiga, 0, 999))
        return 'Coste de PH o Fatiga inválido.';
    if (c.id === 'desarmado') {
        const d = c.dano;
        if (!entero(c.alcance, 1, 6))
            return 'El alcance del desarmado va de 1 a 6 casillas.';
        if (!d || !entero(d.cantidad, 0, 20) || !entero(d.caras, 2, 100) || !entero(d.modificador, -100, 100) || typeof d.tipo_dano !== 'string')
            return 'Dados del desarmado inválidos.';
        if (d.naturaleza && !['fisica', 'natural'].includes(d.naturaleza))
            return 'Un desarmado es físico o natural.';
        if (d.naturaleza === 'natural' && !c.coste.fatiga)
            return 'Un golpe natural genera Fatiga.';
        if (c.coste.ph > 0)
            return 'Un desarmado no gasta PH (sería una habilidad mágica).';
        if (!/^[a-z_][a-z0-9_]{0,40}$/.test(c.animacion || ''))
            return 'Elige el esqueleto de la animación.';
        if (c.estado_impacto) {
            const e = validarDefinicionEstado(c.estado_impacto);
            if (e)
                return `Estado al impactar: ${e}`;
        }
    }
    else {
        if (!c.bonos || !Object.keys(c.bonos).length || Object.entries(c.bonos).some(([k, v]) => !/^[a-z_][a-z0-9_]*$/.test(k) || !Number.isInteger(v) || Math.abs(v) > 50))
            return 'La guardia concede al menos un bono (de −50 a 50).';
        if (!c.duracion || (c.duracion.tipo === 'turnos' ? !entero(c.duracion.turnos, 1, 10) : c.duracion.tipo !== 'hasta_su_turno'))
            return 'Duración de guardia: hasta su turno o de 1 a 10 turnos.';
    }
    return null;
}
const NOMBRE_BONO = { armadura: 'ARM', salvacion: 'salvación', bono_impacto: 'impacto', bloqueo: 'bloqueo', dano: 'daño' };
/** Frase para la tarjeta y el menú: «Se endurece: +4 ARM hasta su siguiente turno; no puede moverse». */
function describirConcepto(c) {
    if (c.id === 'desarmado') {
        const d = c.dano, dados = `${d.cantidad}d${d.caras}${d.modificador ? (d.modificador > 0 ? '+' : '') + d.modificador : ''}`;
        return `${c.nombre}: ${dados} de daño ${d.elemento && d.elemento !== 'ninguno' ? d.elemento.replace('_', ' ') : d.tipo_dano}, alcance ${c.alcance}${c.coste.fatiga ? `, ${c.coste.fatiga} Fatiga` : ''}${c.requiere_mano === false ? ', sin necesitar las manos' : ''}${c.estado_impacto ? `; al impactar: ${c.estado_impacto.nombre}` : ''}.`;
    }
    const bonos = Object.entries(c.bonos).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${NOMBRE_BONO[k] || k.replace(/_/g, ' ')}`).join(', ');
    const dura = c.duracion.tipo === 'turnos' ? `durante ${c.duracion.turnos} ${c.duracion.turnos === 1 ? 'turno' : 'turnos'}` : 'hasta su siguiente turno';
    const extra = [c.condiciones.inmovil && 'no puede moverse', c.condiciones.requiere_escudo && 'requiere escudo', c.condiciones.sin_dos_manos && 'sin arma a dos manos', (c.coste.ph || c.coste.fatiga) && `cuesta ${[c.coste.ph && c.coste.ph + ' PH', c.coste.fatiga && c.coste.fatiga + ' Fatiga'].filter(Boolean).join(' y ')}`].filter(Boolean);
    return `${c.nombre}: ${bonos} ${dura}${extra.length ? '; ' + extra.join('; ') : ''}.`;
}

return { DESARMADO_BASE, GUARDIA_BASE, describirConcepto };
})();
const { bonosEnZona, claveEstadoZona, zonaContiene, zonasSobrantes, zonasParaTablero, validarZona } = (() => {
const { validarDefinicionEstado } = (() => {
const { validarInmunidades } = (() => {
const TIPOS_INMUNIDAD = ['dano', 'estado', 'categoria'];
const MODOS_INMUNIDAD = ['bloquear_dano', 'bloquear_aplicacion', 'bloquear_todo', 'resistir'];
const SUBCATEGORIAS_MENTALES = ['control', 'miedo', 'ilusion', 'confusion', 'memoria', 'posesion'];
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, '_');
const NOMBRE_ELEMENTO = { fuego: 'al fuego', agua: 'al agua', electricidad: 'al rayo', hielo: 'al hielo', luz_sagrada: 'a la luz sagrada', veneno: 'al veneno', fisico: 'al daño físico', magica: 'a la magia', magico: 'a la magia' };
const capital = (t) => t ? t[0].toUpperCase() + t.slice(1).replace(/_/g, ' ') : t;
function validarInmunidades(lista) {
    if (lista === undefined)
        return null;
    if (!Array.isArray(lista) || lista.length > 40)
        return 'Configura hasta 40 inmunidades.';
    for (const i of lista) {
        if (!i || typeof i !== 'object' || !TIPOS_INMUNIDAD.includes(i.tipo) || !MODOS_INMUNIDAD.includes(i.modo))
            return 'Cada inmunidad necesita tipo y modo válidos.';
        if (typeof i.valor !== 'string' || !/^[a-z_][a-z0-9_:]{0,63}$/.test(norm(i.valor)))
            return 'Cada inmunidad necesita un daño, estado o categoría.';
        if (i.tipo === 'estado' && i.modo === 'bloquear_dano')
            return 'Un estado no causa daño propio: usa «impedir que se aplique».';
        if (i.duracion !== undefined && !['permanente', 'equipada', 'turnos'].includes(i.duracion))
            return 'Duración de inmunidad inválida.';
        if (i.duracion === 'turnos' && (!Number.isInteger(i.turnos) || i.turnos < 1 || i.turnos > 99))
            return 'Indica de 1 a 99 turnos.';
    }
    return null;
}
/** `ignora`: entradas `dano:fuego`, `estado:quemadura`, `categoria:mental` o `categoria:mental:control`. */
function ignoraInmunidad(i, ignora = []) {
    const v = norm(i.valor);
    return ignora.map(norm).some(x => {
        const [t, ...resto] = x.split(':');
        const valor = resto.join(':');
        if (t !== i.tipo)
            return false;
        return valor === v || (i.tipo === 'categoria' && (v.startsWith(valor + ':') || valor.startsWith(v + ':')));
    });
}
function coincideCategoria(valor, c) {
    if (!c.categoria)
        return false;
    const cat = norm(c.categoria), sub = c.subcategoria ? norm(c.subcategoria) : '';
    const [vc, vs] = valor.split(':');
    return vc === cat && (!vs || vs === sub);
}
/** Comprueba si un objetivo bloquea o resiste el candidato. Sin inmunidades nunca bloquea (regresión). */
function comprobarInmunidad(objetivo, c, ignora = []) {
    const lista = (Array.isArray(objetivo) ? objetivo : objetivo?.inmunidades) || [];
    let resistido;
    for (const i of lista) {
        if (ignoraInmunidad(i, ignora))
            continue;
        const v = norm(i.valor);
        let aplica = false;
        if (c.clase === 'dano') {
            const tipos = (c.tipos || []).map(norm);
            if (i.tipo === 'dano')
                aplica = tipos.includes(v) && ['bloquear_dano', 'bloquear_todo', 'resistir'].includes(i.modo);
            else if (i.tipo === 'categoria')
                aplica = coincideCategoria(v, c) && ['bloquear_dano', 'bloquear_todo', 'resistir'].includes(i.modo);
        }
        else {
            if (i.tipo === 'estado')
                aplica = !!c.estado && norm(c.estado) === v && i.modo !== 'bloquear_dano';
            else if (i.tipo === 'categoria')
                aplica = coincideCategoria(v, c) && i.modo !== 'bloquear_dano';
            else if (i.tipo === 'dano')
                aplica = !!c.origen && norm(c.origen) === v && (i.modo === 'bloquear_todo' || i.modo === 'resistir');
        }
        if (!aplica)
            continue;
        if (i.modo === 'resistir') {
            resistido ??= i;
            continue;
        }
        return { bloqueado: true, resistido: false, motivo: `inmune ${describirValor(i)}${i.origen ? ` (${i.origen})` : ''}` };
    }
    return resistido ? { bloqueado: false, resistido: true, motivo: `resiste ${describirValor(resistido)}${resistido.origen ? ` (${resistido.origen})` : ''}` } : { bloqueado: false, resistido: false, motivo: '' };
}
function describirValor(i) {
    const v = norm(i.valor);
    if (i.tipo === 'dano')
        return NOMBRE_ELEMENTO[v] || `al daño de ${v.replace(/_/g, ' ')}`;
    if (i.tipo === 'estado')
        return `a ${capital(v)}`;
    const [c, s] = v.split(':');
    const SUB = { ilusion: 'ilusión', confusion: 'confusión', posesion: 'posesión' };
    return s ? `a efectos ${c === 'mental' ? 'mentales' : c} de ${SUB[s] || s.replace(/_/g, ' ')}` : `a efectos ${c === 'mental' ? 'mentales' : c}`;
}
/** Frase para la vista previa del Yunque: «Inmune al fuego; no a Quemadura». */
function describirInmunidades(lista) {
    if (!lista.length)
        return 'Sin inmunidades.';
    const partes = lista.map(i => {
        const base = `${i.modo === 'resistir' ? 'Resiste' : 'Inmune'} ${describirValor(i)}`;
        const modo = i.modo === 'bloquear_aplicacion' && i.tipo !== 'estado' ? ' (no se le aplican sus estados)' : i.modo === 'bloquear_todo' && i.tipo === 'dano' ? ' (daño y estados de ese origen)' : '';
        const dura = i.duracion === 'equipada' ? ' mientras esté equipada' : i.duracion === 'turnos' ? ` durante ${i.turnos} turnos` : '';
        return base + modo + dura;
    });
    // Aclara el caso clásico: inmune al daño de un elemento pero no a su estado.
    const fuego = lista.find(i => i.tipo === 'dano' && norm(i.valor) === 'fuego' && i.modo === 'bloquear_dano');
    if (fuego && !lista.some(i => i.tipo === 'estado' && norm(i.valor) === 'quemadura'))
        partes.push('no a Quemadura');
    return capital(partes.join('; ')) + '.';
}

return { validarInmunidades };
})();
const { etiquetaClave } = (() => {
// Etiquetas legibles de las claves de atributo. Sin dependencias: la usan el motor y la interfaz.
/** Atributos de combate que entiende el motor. Una sola etiqueta por clave. */
const ATRIBUTOS_COMBATE = [
    { clave: 'vida', nombre: 'Vida máxima', corto: 'Vida' },
    { clave: 'vida_actual', nombre: 'Vida actual', corto: 'Vida act.' },
    { clave: 'ph', nombre: 'PH máximos', corto: 'PH' },
    { clave: 'ph_actual', nombre: 'PH actuales', corto: 'PH act.' },
    { clave: 'fatiga', nombre: 'Límite de fatiga', corto: 'Fatiga' },
    { clave: 'fatiga_actual', nombre: 'Fatiga actual', corto: 'Fatiga act.' },
    { clave: 'armadura', nombre: 'Armadura', corto: 'ARM' },
    { clave: 'dano', nombre: 'Daño adicional', corto: 'Daño' },
    { clave: 'bono_impacto', nombre: 'Precisión (bono al impacto)', corto: 'Precisión' },
    { clave: 'salvacion', nombre: 'Salvación', corto: 'Salvación' },
    { clave: 'iniciativa', nombre: 'Iniciativa', corto: 'Iniciativa' },
    { clave: 'movimiento', nombre: 'Movimiento', corto: 'Movim.' },
];
const POR_CLAVE = new Map(ATRIBUTOS_COMBATE.map(a => [a.clave, a]));
const nombreAtributo = (clave) => POR_CLAVE.get(clave)?.nombre ?? clave.replace(/_/g, ' ');
const cortoAtributo = (clave) => POR_CLAVE.get(clave)?.corto ?? clave.replace(/_/g, ' ');
/** Etiqueta para frases («+2 armadura», «precisión +1»): nunca muestra «bono_impacto» ni guiones bajos. */
function etiquetaClave(clave) {
    const n = POR_CLAVE.get(clave)?.nombre.replace(/\s*\(.*\)$/, '');
    if (!n)
        return clave.replace(/_/g, ' ');
    return /^.[a-záéíóúñ]/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n;
}

return { etiquetaClave };
})();
const CAPAS_ESTADO = ['aire', 'subsuelo', 'agua', 'plano'];
const NOMBRE_CAPA = { aire: 'En el aire', subsuelo: 'Bajo tierra', agua: 'Bajo el agua', plano: 'En otro plano' };
const ICONO_CAPA = { aire: 'ala', subsuelo: 'subsuelo', agua: 'agua', plano: 'portal' };
const ASPECTOS_OCULARES = {
    asustado: { etiqueta: 'Asustado', recurso: 'trance-ocular', color: '#fbbf65', prioridad: 3 },
    hipnotizado: { etiqueta: 'Hipnosis', recurso: 'ilusion-ocular', color: '#d8a7ff', prioridad: 4 },
    disonancia_perceptiva: { etiqueta: 'Disonancia', recurso: 'falsa-percepcion', color: '#76dcff', prioridad: 4 },
    control_mental: { etiqueta: 'Control mental', recurso: 'dominacion-ocular', color: '#ff8dbb', prioridad: 1 },
    dominio_ocular: { etiqueta: 'Dominio ocular', recurso: 'dominio-marchito', color: '#ff747d', prioridad: 1 },
    colapso_energetico: { etiqueta: 'Colapso', recurso: 'colapso-energetico', color: '#6cf5db', prioridad: 2 },
    sueno_eterno: { etiqueta: 'Sueño eterno', recurso: 'sueno-eterno', color: '#a7baff', prioridad: 0 },
    llama_negra: { etiqueta: 'Llama negra', recurso: 'llama-objetivo', color: '#c3a0f5', prioridad: 2 },
};
function aspectoEstadoOcular(clave) {
    return clave && Object.hasOwn(ASPECTOS_OCULARES, clave) ? ASPECTOS_OCULARES[clave] : undefined;
}
const NOMBRE_PRIMITIVA = { perder_turno: 'Perder turno', movimiento_forzado: 'Movimiento forzado', cesion_control: 'Cesión de control', percepcion_alterada: 'Percepción alterada', dano_periodico: 'Daño periódico', curacion_periodica: 'Curación periódica', modificador_movimiento: 'Modificador de movimiento', vulnerabilidad_elemental: 'Vulnerabilidad elemental', bonos: 'Bonos y penalizaciones', inmunidad: 'Inmunidad temporal', capa: 'Capa del tablero', anular_ataques: 'Anular ataques' };
const ICONO_PRIMITIVA = { perder_turno: 'alma', movimiento_forzado: 'ojo', cesion_control: 'alma', percepcion_alterada: 'ojo', dano_periodico: 'fuego', curacion_periodica: 'vida', modificador_movimiento: 'escudo', vulnerabilidad_elemental: 'agua', bonos: 'escudo', inmunidad: 'escudo', capa: 'ala', anular_ataques: 'escudo' };
const CATEGORIAS_ESTADO = ['mental', 'fisico', 'elemental', 'narrativo'];
const SALV = { cd: 12, atributo: 'salvacion' };
/** Catálogo base. Los estados del motor antiguo son ahora definiciones; sus resultados no cambian. */
const CATALOGO_ESTADOS = [
    { id: 'congelado', nombre: 'Congelado', icono: 'hielo', categoria: 'elemental', origen: 'hielo', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'perder_turno', consumir: true }], descripcion: 'Pierde su siguiente turno.' },
    { id: 'aturdido', nombre: 'Aturdido', icono: 'estrellas', categoria: 'fisico', duracion: { tipo: 'turnos', turnos: 1 }, efectos: [{ tipo: 'perder_turno', consumir: true }], descripcion: 'Pierde su siguiente turno.' },
    { id: 'mojado', nombre: 'Mojado', icono: 'agua', categoria: 'elemental', origen: 'agua', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'vulnerabilidad_elemental', consume: true, reacciones: [
                    { elemento: 'electricidad', nombre: 'Superconducción', multiplicador: 2, mensaje: 'Superconducción: daño principal × 2.' },
                    { elemento: 'luz_sagrada', nombre: 'Agua bendita', dados: { cantidad: 1, caras: 6 }, multiplicador: 2, solo_corruptos: true, mensaje: 'Agua bendita contra oscuridad/corrupción: daño sagrado × 2.' },
                    { elemento: 'hielo', nombre: 'Congelación', aplica_estado: 'congelado' },
                    { elemento: 'fuego', nombre: 'Onda de vapor', dados: { cantidad: 1, caras: 4 }, aplica_estado: 'ciego' }
                ] }], descripcion: 'El agua amplifica el siguiente elemento que lo toque.' },
    { id: 'quemadura', nombre: 'Quemadura', icono: 'fuego', categoria: 'elemental', origen: 'fuego', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'dano_periodico', cantidad: 1, caras: 4, tipo_dano: 'fuego', momento: 'inicio', salvacion_termina: SALV }] },
    { id: 'veneno', nombre: 'Envenenado', icono: 'calavera', categoria: 'fisico', origen: 'veneno', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'dano_periodico', cantidad: 1, caras: 4, tipo_dano: 'veneno', momento: 'inicio' }] },
    { id: 'regeneracion', nombre: 'Regeneración', icono: 'vida', categoria: 'fisico', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'curacion_periodica', cantidad: 1, caras: 4, momento: 'inicio' }] },
    { id: 'dominado', nombre: 'Dominado', icono: 'cadenas', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'cesion_control', controlador: 'gm' }], descripcion: 'El GM decide sus actos.' },
    { id: 'control_mental', nombre: 'Control mental', icono: 'alma', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [{ tipo: 'cesion_control', controlador: 'fuente' }], descripcion: 'Quien lo controla decide sus actos; el GM puede cortarlo.' },
    { id: 'asustado', nombre: 'Asustado', icono: 'miedo', categoria: 'mental', subcategoria: 'miedo', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'movimiento_forzado', sentido: 'alejar', min: 1, max: 2, no_ataca_fuente: true }] },
    { id: 'hipnotizado', nombre: 'Hipnotizado', icono: 'espiral', categoria: 'mental', subcategoria: 'ilusion', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'percepcion_alterada', probabilidad: 50 }] },
    { id: 'dormido', nombre: 'Dormido', icono: 'sueno', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [{ tipo: 'perder_turno', permite_reacciones: false }, { tipo: 'modificador_movimiento', modo: 'cero' }], despertar: { recibir_dano: true } },
    { id: 'paralizado', nombre: 'Paralizado', icono: 'cadenas', categoria: 'fisico', duracion: { tipo: 'salvacion', salvacion: SALV }, efectos: [{ tipo: 'perder_turno', primer_turno: true, permite_reacciones: true }, { tipo: 'modificador_movimiento', modo: 'cero' }], despertar: { salvacion: SALV } },
    { id: 'en_trance', nombre: 'En trance', icono: 'espiral', categoria: 'mental', subcategoria: 'confusion', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [{ tipo: 'perder_turno', permite_reacciones: false }, { tipo: 'modificador_movimiento', modo: 'cero' }] },
    { id: 'guardia', nombre: 'Guardia', icono: 'escudo', categoria: 'fisico', duracion: { tipo: 'hasta_su_turno' }, efectos: [{ tipo: 'bonos', bonos: { armadura: 2 } }] },
    { id: 'ciego', nombre: 'Ceguera: -4 al próximo ataque', icono: 'ojo_cerrado', categoria: 'elemental', duracion: { tipo: 'combate' }, efectos: [{ tipo: 'bonos', bonos: { bono_impacto: -4 } }], descripcion: 'Se consume en su próximo ataque.' },
    { id: 'escarcha', nombre: 'Escarcha: ARM a la mitad hasta el próximo ataque', icono: 'hielo', categoria: 'elemental', origen: 'hielo', duracion: { tipo: 'combate' }, efectos: [], descripcion: 'ARM a la mitad contra el próximo ataque.' },
    { id: 'luminoso', nombre: 'Luminoso: brilla y todos lo ven', icono: 'corona', categoria: 'elemental', origen: 'luz_sagrada', duracion: { tipo: 'turnos', turnos: 3 }, efectos: [], descripcion: 'Con iluminación, emite luz a su alrededor: no puede esconderse en la oscuridad.' },
    { id: 'marca_luz', nombre: 'Marcado por la Luz', icono: 'corona', categoria: 'elemental', origen: 'luz_sagrada', duracion: { tipo: 'combate' }, efectos: [], descripcion: 'El próximo golpe estalla con 1d6.' },
];
const POR_ID = new Map(CATALOGO_ESTADOS.map(d => [d.id, d]));
const definicionBase = (id) => id ? POR_ID.get(id) : undefined;
/** Definición de una instancia activa: la copia que lleva (estado creado en el Yunque) o la del catálogo. */
function definicionDe(inst) {
    return inst.def || definicionBase(inst.tipo || inst.id);
}
const primitivas = (d, tipo) => (d?.efectos || []).filter((p) => p.tipo === tipo);
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const salvValida = (s) => !s || (entero(s.cd, 1, 100) && /^[a-z_][a-z0-9_]*$/.test(s.atributo || ''));
/** Forma de un efecto visual suelto sin consultar el catálogo (este módulo lo incrusta el motor Edge). */
function animacionSueltaValida(a) {
    if (a === undefined)
        return true;
    if (!a || typeof a !== 'object' || Array.isArray(a))
        return false;
    const { id, escala } = a;
    return typeof id === 'string' && /^[a-z0-9_-]{1,100}$/.test(id) && (escala === undefined || typeof escala === 'number' && Number.isFinite(escala) && escala >= 0.5 && escala <= 4);
}
function validarDefinicionEstado(d) {
    if (!d || typeof d !== 'object')
        return 'Estado sin definir.';
    if (!/^[a-z_][a-z0-9_]{0,63}$/.test(d.id || ''))
        return 'El estado necesita un identificador (letras minúsculas y guiones bajos).';
    if (typeof d.nombre !== 'string' || !d.nombre.trim() || d.nombre.length > 120)
        return 'El estado necesita un nombre.';
    if (!CATEGORIAS_ESTADO.includes(d.categoria))
        return 'Categoría de estado inválida.';
    const du = d.duracion;
    if (!du || !['turnos', 'combate', 'salvacion', 'hasta_su_turno'].includes(du.tipo))
        return 'Elige una duración.';
    if (du.tipo === 'turnos' && !entero(du.turnos, 1, 99))
        return 'La duración va de 1 a 99 turnos.';
    if (du.tipo === 'salvacion' && (!du.salvacion || !salvValida(du.salvacion)))
        return 'Configura la salvación que termina el estado.';
    if (!Array.isArray(d.efectos) || d.efectos.length > 8)
        return 'Hasta 8 primitivas por estado.';
    if (d.despertar && !salvValida(d.despertar.salvacion))
        return 'Salvación de despertar inválida.';
    if (d.origen !== undefined && !/^[a-z_][a-z0-9_]{0,63}$/.test(d.origen))
        return 'Origen inválido.';
    if (!animacionSueltaValida(d.animacion))
        return `${d.nombre}: animación inválida (tamaño de 0.5 a 4 casillas).`;
    for (const p of d.efectos) {
        if (!p || !(p.tipo in NOMBRE_PRIMITIVA))
            return 'Primitiva desconocida.';
        if (p.tipo === 'movimiento_forzado' && (!['alejar', 'acercar'].includes(p.sentido) || !entero(p.min, 0, 12) || !entero(p.max, 1, 12) || p.min > p.max))
            return 'Movimiento forzado: de 0 a 12 casillas (mínimo ≤ máximo).';
        if (p.tipo === 'cesion_control' && !['gm', 'fuente'].includes(p.controlador))
            return 'Elige quién controla.';
        if (p.tipo === 'percepcion_alterada' && !entero(p.probabilidad, 0, 100))
            return 'Probabilidad de 0 a 100.';
        if ((p.tipo === 'dano_periodico' || p.tipo === 'curacion_periodica') && (!entero(p.cantidad, 1, 20) || !entero(p.caras, 2, 100) || !['inicio', 'fin'].includes(p.momento)))
            return 'Dados periódicos de 1 a 20 y de 2 a 100 caras.';
        if (p.tipo === 'dano_periodico' && (!/^[a-z_][a-z0-9_]{0,63}$/.test(p.tipo_dano || '') || !salvValida(p.salvacion_termina)))
            return 'Indica el tipo de daño periódico.';
        if (p.tipo === 'modificador_movimiento' && (!['cero', 'mitad', 'restar'].includes(p.modo) || (p.modo === 'restar' && !entero(p.valor, 1, 30))))
            return 'Modificador de movimiento inválido.';
        if (p.tipo === 'vulnerabilidad_elemental' && (!Array.isArray(p.reacciones) || !p.reacciones.length || p.reacciones.some(r => !r || !r.elemento || !r.nombre || (r.dados && (!entero(r.dados.cantidad, 1, 20) || !entero(r.dados.caras, 2, 100))) || (r.multiplicador !== undefined && !(r.multiplicador > 0 && r.multiplicador <= 5)))))
            return 'Cada reacción elemental necesita elemento, nombre y valores válidos.';
        if (p.tipo === 'bonos' && (!p.bonos || Object.entries(p.bonos).some(([k, v]) => !/^[a-z_][a-z0-9_]*$/.test(k) || !Number.isFinite(v) || Math.abs(v) > 1000)))
            return 'Bonos inválidos.';
        if (p.tipo === 'capa' && !CAPAS_ESTADO.includes(p.capa))
            return 'Elige la capa del tablero.';
        if (p.tipo === 'anular_ataques' && (!entero(p.cargas, 1, 10) || !['intento', 'impacto'].includes(p.consume)))
            return 'Anular ataques: de 1 a 10 cargas que se gastan al intento o al impacto.';
        if (p.tipo === 'inmunidad') {
            const e = validarInmunidades(p.inmunidades);
            if (e)
                return e;
            if (!p.inmunidades?.length)
                return 'Añade al menos una inmunidad.';
        }
    }
    return null;
}
/** Bonos que suma la definición (además de los bonos propios de la instancia). */
function bonosDefinicion(d) {
    const r = {};
    for (const p of primitivas(d, 'bonos'))
        for (const [k, v] of Object.entries(p.bonos))
            r[k] = (r[k] || 0) + v;
    return r;
}
/** Turnos iniciales de una instancia. 0 = hasta que se consuma o termine el combate. */
function turnosIniciales(d, pedidos) {
    if (d.duracion.tipo === 'turnos')
        return Math.max(1, pedidos || d.duracion.turnos);
    if (d.duracion.tipo === 'hasta_su_turno')
        return 1;
    return pedidos && pedidos > 0 && d.duracion.tipo !== 'salvacion' ? pedidos : 0;
}
function movimientoPermitido(defs, base) {
    let v = base;
    for (const d of defs)
        for (const p of primitivas(d, 'modificador_movimiento'))
            v = p.modo === 'cero' ? 0 : p.modo === 'mitad' ? Math.floor(v / 2) : Math.max(0, v - (p.valor || 0));
    return v;
}
const permiteReacciones = (defs) => !defs.some(d => primitivas(d, 'perder_turno').some(p => p.permite_reacciones === false));
const SUJETO_TIPO = { fuego: 'fuego', veneno: 'veneno', agua: 'agua', hielo: 'hielo', electricidad: 'rayo', luz_sagrada: 'luz sagrada' };
/** Frase en lenguaje claro: la misma en el editor del Yunque y en el tooltip de combate. */
function describirEstado(d) {
    const partes = [];
    for (const p of d.efectos) {
        if (p.tipo === 'perder_turno')
            partes.push((p.primer_turno ? 'pierde siempre su primer turno' : 'pierde su turno') + (p.consumir ? ' (una vez)' : '') + (p.permite_reacciones === false ? ', sin reacciones' : ''));
        if (p.tipo === 'movimiento_forzado')
            partes.push(`${p.sentido === 'alejar' ? 'se aleja' : 'se acerca'} ${p.min === p.max ? p.max : `${p.min}–${p.max}`} casillas de su fuente cada turno${p.no_ataca_fuente ? ' y no puede atacarla' : ''}`);
        if (p.tipo === 'cesion_control')
            partes.push(p.controlador === 'gm' ? 'el GM decide sus actos' : 'quien lo lanzó decide sus actos (el GM puede cortarlo)');
        if (p.tipo === 'percepcion_alterada')
            partes.push(`ve los bandos invertidos (${p.probabilidad} % cada turno)`);
        if (p.tipo === 'dano_periodico')
            partes.push(`recibe ${p.cantidad}d${p.caras} de ${SUJETO_TIPO[p.tipo_dano] || p.tipo_dano.replace(/_/g, ' ')} al ${p.momento} de su turno${p.salvacion_termina ? ` (salvación CD ${p.salvacion_termina.cd} para apagarlo)` : ''}`);
        if (p.tipo === 'curacion_periodica')
            partes.push(`recupera ${p.cantidad}d${p.caras} de vida al ${p.momento} de su turno`);
        if (p.tipo === 'modificador_movimiento')
            partes.push(p.modo === 'cero' ? 'no puede moverse' : p.modo === 'mitad' ? 'se mueve a la mitad' : `pierde ${p.valor} casillas de movimiento`);
        if (p.tipo === 'vulnerabilidad_elemental')
            partes.push(`reacciona con ${p.reacciones.map(r => `${SUJETO_TIPO[r.elemento] || r.elemento} (${r.nombre})`).join(', ')}${p.consume ? ' y se consume' : ''}`);
        if (p.tipo === 'bonos')
            partes.push(Object.entries(p.bonos).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${etiquetaClave(k)}`).join(', '));
        if (p.tipo === 'capa')
            partes.push(NOMBRE_CAPA[p.capa].toLowerCase().replace(/^en /, 'pasa a estar en ').replace(/^bajo /, 'pasa a estar bajo '));
        if (p.tipo === 'anular_ataques')
            partes.push(`anula ${p.cargas === 1 ? 'el siguiente ataque' : `los siguientes ${p.cargas} ataques`} que ${p.consume === 'intento' ? 'reciba' : 'le impacten'}`);
        if (p.tipo === 'inmunidad')
            partes.push(`inmune a ${p.inmunidades.map(i => i.valor.replace(/_/g, ' ')).join(', ')}`);
    }
    if (d.despertar?.recibir_dano)
        partes.push('despierta al recibir daño');
    if (d.despertar?.salvacion)
        partes.push(`salvación CD ${d.despertar.salvacion.cd} al inicio de cada turno para terminarlo`);
    const du = d.duracion;
    const dura = du.tipo === 'turnos' ? `dura ${du.turnos} ${du.turnos === 1 ? 'turno' : 'turnos'}` : du.tipo === 'combate' ? 'dura hasta que se consuma o acabe el combate' : du.tipo === 'salvacion' ? `dura hasta superar CD ${du.salvacion.cd}` : 'dura hasta el inicio de su siguiente turno';
    return `${d.nombre}: ${[...partes, dura].filter(Boolean).join('; ')}.`;
}
/** Nueva definición vacía para el editor. */
const estadoVacio = (id = 'estado_nuevo') => ({ id, nombre: 'Nuevo estado', categoria: 'narrativo', duracion: { tipo: 'turnos', turnos: 2 }, efectos: [] });
/** Estados antiguos sin primitiva «Capa»: la capa se deducía del nombre. Solo se usa como respaldo. */
const CAPA_POR_NOMBRE = [
    ['aire', /\b(en vuelo|vuelo|volando|levitando|levita)\b/i],
    ['subsuelo', /\b(bajo tierra|enterrad[oa]|excavando|subsuelo)\b/i],
    ['agua', /\b(sumergid[oa]|bajo el agua|nadando)\b/i],
    ['plano', /\b(otro plano|et[eé]re[oa]|plano astral|desplazad[oa] de plano)\b/i],
];
const capaPorNombre = (texto) => CAPA_POR_NOMBRE.find(([, p]) => p.test(texto))?.[0];
/**
 * Capa del tablero de quien lleva estos estados. Manda la primitiva «Capa»; luego el vuelo del motor; y solo los
 * estados antiguos sin definición se deducen por su nombre.
 */
function capaDeEstados(estados) {
    for (const e of estados) {
        const p = primitivas(definicionDe(e), 'capa')[0];
        if (p)
            return p.capa;
    }
    if (estados.some(e => (e.tipo || e.id) === 'vuelo'))
        return 'aire';
    for (const e of estados) {
        if (definicionDe(e))
            continue;
        const c = capaPorNombre(`${e.nombre || ''} ${e.tipo || ''}`);
        if (c)
            return c;
    }
    return 'suelo';
}
const ICONO_CATEGORIA = { mental: 'alma', fisico: 'espada', elemental: 'fuego', narrativo: 'libro' };
/** Icono automático (sin elegir uno): el de su primera primitiva o, si no tiene, el de su categoría. */
function iconoAutomatico(d) {
    const p = d?.efectos?.[0];
    if (p)
        return p.tipo === 'capa' ? ICONO_CAPA[p.capa] || 'ala' : ICONO_PRIMITIVA[p.tipo] || 'yugen';
    return d ? ICONO_CATEGORIA[d.categoria] || 'yugen' : 'yugen';
}
/** Icono que se muestra: el elegido por el GM o el automático. Todo estado tiene uno. */
const iconoEstado = (d) => d?.icono || iconoAutomatico(d);
/** Tipos antiguos que el motor resuelve con los turnos de la acción, no con su definición. */
const TIPOS_ESTADO_LEGADO = ['narrativo', 'veneno', 'regeneracion', 'aturdido', 'quemadura'];
/**
 * La definición tal como la aplica una acción: los turnos que pide la acción sustituyen a los del estado cuando el
 * motor los usa (ver `turnosIniciales` y el camino «legado» de resolverEfecto). Así la frase dice la duración real.
 */
function definicionAplicada(d, pedidos, legado = false) {
    if (legado)
        return { ...d, duracion: { tipo: 'turnos', turnos: Math.max(1, pedidos || 1) } };
    if (pedidos > 0 && (d.duracion.tipo === 'turnos' || d.duracion.tipo === 'combate'))
        return { ...d, duracion: { tipo: 'turnos', turnos: pedidos } };
    return d;
}

return { validarDefinicionEstado };
})();
const COLORES_ZONA = ['azul', 'gris', 'blanco', 'violeta', 'dorado', 'rojo', 'verde'];
const ASPECTOS_ZONA = ['nube', 'tormenta', 'niebla', 'campo', 'llamas'];
/** Atributos que una zona puede modificar (los mismos que usan los estados y el combate). */
const ATRIBUTOS_ZONA = ['salvacion', 'bono_impacto', 'armadura', 'dano', 'movimiento', 'iniciativa'];
const NOMBRE_ATRIBUTO_ZONA = { salvacion: 'Salvación', bono_impacto: 'Impacto', armadura: 'ARM', dano: 'Daño', movimiento: 'Movimiento', iniciativa: 'Iniciativa' };
const ID = /^[a-z_][a-z0-9_]{0,40}$/;
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
function validarBonos(b, quien) {
    if (b === undefined)
        return null;
    if (!b || typeof b !== 'object' || Array.isArray(b))
        return `Bonos de ${quien} inválidos.`;
    const lista = Object.entries(b);
    if (lista.length > 4)
        return `Hasta 4 bonos para ${quien}.`;
    for (const [k, v] of lista) {
        if (!ATRIBUTOS_ZONA.includes(k))
            return `Atributo de zona desconocido: ${k}.`;
        if (!entero(v, -10, 10) || v === 0)
            return `Cada bono de ${quien} va de −10 a +10 (distinto de 0).`;
    }
    return null;
}
function validarZona(z) {
    if (!z || typeof z !== 'object')
        return 'Zona sin definir.';
    if (!ID.test(z.id || ''))
        return 'La zona necesita una clave (minúsculas y guiones bajos).';
    if (typeof z.nombre !== 'string' || !z.nombre.trim() || z.nombre.length > 60)
        return 'La zona necesita un nombre.';
    if (z.color !== undefined && !COLORES_ZONA.includes(z.color))
        return 'Color de zona inválido.';
    if (z.aspecto !== undefined && !ASPECTOS_ZONA.includes(z.aspecto))
        return 'Aspecto de zona inválido.';
    if (!entero(z.duracion, 1, 20))
        return 'La zona dura de 1 a 20 turnos.';
    if (z.mantenimiento_ph !== undefined && !entero(z.mantenimiento_ph, 0, 20))
        return 'Mantenimiento de 0 a 20 PH por turno.';
    if (z.max_activas !== undefined && !entero(z.max_activas, 1, 6))
        return 'De 1 a 6 zonas activas a la vez.';
    const ea = validarBonos(z.aliados, 'aliados');
    if (ea)
        return ea;
    const ee = validarBonos(z.enemigos, 'enemigos');
    if (ee)
        return ee;
    const contacto = z.al_contacto;
    if (contacto !== undefined) {
        if (!contacto?.estado)
            return 'Al contacto: elige un estado.';
        const fallo = validarDefinicionEstado(contacto.estado);
        if (fallo)
            return fallo;
        if (contacto.estado.duracion.tipo !== 'turnos')
            return 'El estado de contacto necesita una duración en turnos.';
        if (contacto.coste_fatiga_sostener !== undefined && !entero(contacto.coste_fatiga_sostener, 1, 20))
            return 'Sostener cuesta de 1 a 20 Fatiga.';
    }
    const d = z.al_disiparse;
    if (d !== undefined) {
        if (!d || !['enemigos', 'aliados', 'todos'].includes(d.afecta))
            return 'Al disiparse: elige a quién afecta.';
        if (typeof d.estado !== 'string' || !d.estado.trim())
            return 'Al disiparse: elige el estado.';
        if (d.duracion !== undefined && !entero(d.duracion, 0, 10))
            return 'Al disiparse: duración de 0 a 10 turnos.';
        if (d.salvacion && (!entero(d.salvacion.cd, 1, 40) || typeof d.salvacion.atributo !== 'string' || !d.salvacion.atributo))
            return 'Al disiparse: salvación inválida.';
    }
    if (z.descripcion !== undefined && (typeof z.descripcion !== 'string' || z.descripcion.length > 300))
        return 'Descripción de zona demasiado larga.';
    if (z.ilumina !== undefined && !entero(z.ilumina, 0, 4))
        return 'La penumbra de una zona luminosa va de 0 a 4 casillas.';
    if (z.oscuridad !== undefined && typeof z.oscuridad !== 'boolean')
        return 'Oscuridad mágica inválida.';
    if (z.ilumina !== undefined && z.oscuridad)
        return 'Una zona no puede iluminar y oscurecer a la vez.';
    const a = z.animacion;
    if (a !== undefined && (!a || typeof a !== 'object' || typeof a.id !== 'string' || !/^[a-z0-9_-]{1,100}$/.test(a.id) || a.escala !== undefined && (typeof a.escala !== 'number' || !Number.isFinite(a.escala) || a.escala < 0.5 || a.escala > 4)))
        return 'Animación de la zona inválida.';
    return null;
}
const firma = (n) => n > 0 ? `+${n}` : `${n}`;
const bonos = (b) => Object.entries(b || {}).map(([k, v]) => `${firma(v)} ${NOMBRE_ATRIBUTO_ZONA[k] || k}`).join(', ');
/** Frase en vivo del editor y de la carta. */
function describirZona(z, nombreEstado = id => id) {
    const partes = [`Deja «${z.nombre}» durante ${z.duracion} ${z.duracion === 1 ? 'turno' : 'turnos'}`];
    if (z.mantenimiento_ph)
        partes.push(`cuesta ${z.mantenimiento_ph} PH por turno mantenerla`);
    if (z.aliados && Object.keys(z.aliados).length)
        partes.push(`dentro, los aliados tienen ${bonos(z.aliados)}`);
    if (z.enemigos && Object.keys(z.enemigos).length)
        partes.push(`los enemigos, ${bonos(z.enemigos)}`);
    if (z.al_contacto)
        partes.push(`tocar el suelo aplica ${z.al_contacto.estado.nombre}`);
    if (z.al_contacto?.coste_fatiga_sostener)
        partes.push(`cada turno adicional cuesta ${z.al_contacto.coste_fatiga_sostener} Fatiga`);
    if (z.max_activas)
        partes.push(`máximo ${z.max_activas} a la vez`);
    if (z.ilumina !== undefined)
        partes.push(`ilumina su área${z.ilumina ? ` con ${z.ilumina} de penumbra alrededor` : ''}`);
    if (z.oscuridad)
        partes.push('dentro no funciona ninguna luz');
    const d = z.al_disiparse;
    if (d)
        partes.push(`al disiparse, ${d.afecta === 'enemigos' ? 'los enemigos' : d.afecta === 'aliados' ? 'los aliados' : 'todos'} dentro${d.salvacion ? ` que fallen una salvación CD ${d.salvacion.cd}` : ''} quedan con ${nombreEstado(d.estado)}`);
    return partes.join('; ') + '.';
}
const claveEstadoZona = (z) => `zona:${z.id}`;
/** Bonos que corresponden a un miembro dentro de la zona (sin bonos: no se marca). Nunca afecta a otro bando que no sea el suyo o el contrario. */
function bonosEnZona(z, bandoMiembro) {
    return { ...(bandoMiembro === z.bando ? z.def.aliados : z.def.enemigos) || {} };
}
const zonaContiene = (z, casillas) => casillas.some(k => z.celdas.includes(k));
/** Zonas de una misma clave y creador que sobran al añadir una nueva (las más antiguas primero). */
function zonasSobrantes(zonas, nueva) {
    const max = nueva.def.max_activas;
    if (!max)
        return [];
    const mismas = zonas.filter(z => z.creador === nueva.creador && z.def.id === nueva.def.id);
    return mismas.slice(0, Math.max(0, mismas.length - (max - 1)));
}
/** Zona nueva del Yunque: dos turnos, sin bonos. */
const nuevaZona = () => ({ id: 'zona', nombre: 'Zona', color: 'gris', duracion: 2 });
/** Plantillas del grimorio: punto de partida editable, nunca casos especiales del motor. */
const PLANTILLAS_ZONA = [
    { id: 'nube', nombre: 'Nube protectora', ayuda: '+2 salvación a los tuyos, −2 impacto al rival', zona: { id: 'nube', nombre: 'Nube', color: 'blanco', duracion: 3, max_activas: 2, aliados: { salvacion: 2 }, enemigos: { bono_impacto: -2 } } },
    { id: 'niebla', nombre: 'Niebla cegadora', ayuda: 'Al disiparse, ciega a quien falle', zona: { id: 'niebla', nombre: 'Niebla', color: 'gris', aspecto: 'niebla', duracion: 2, enemigos: { bono_impacto: -2 }, al_disiparse: { afecta: 'enemigos', estado: 'ciego', salvacion: { cd: 12, atributo: 'salvacion' } } } },
    { id: 'orbe_luz', nombre: 'Orbe de luz', ayuda: 'Ilumina el área y un anillo de penumbra', zona: { id: 'orbe_luz', nombre: 'Orbe de luz', color: 'dorado', aspecto: 'campo', duracion: 3, solo_zona: true, ilumina: 2 } },
    { id: 'oscuridad', nombre: 'Oscuridad mágica', ayuda: 'Ninguna luz funciona dentro, ni la visión en la oscuridad', zona: { id: 'oscuridad', nombre: 'Oscuridad', color: 'violeta', aspecto: 'niebla', duracion: 2, solo_zona: true, oscuridad: true } },
    { id: 'campo', nombre: 'Campo sostenido', ayuda: 'Cuesta PH cada turno; protege mientras pagues', zona: { id: 'campo', nombre: 'Campo', color: 'violeta', aspecto: 'campo', duracion: 5, mantenimiento_ph: 1, aliados: { armadura: 2 } } },
];
function zonasParaTablero(zonas) {
    return (zonas || []).map(z => ({ uid: z.uid, nombre: z.def.nombre, color: z.def.color || 'gris', aspecto: z.def.aspecto || 'nube', bando: z.bando, celdas: z.celdas, restantes: z.restantes, frase: describirZona(z.def) }));
}

return { bonosEnZona, claveEstadoZona, zonaContiene, zonasSobrantes, zonasParaTablero, validarZona };
})();
const { casillasSegmento, casillasCorredor, filtrarParidad, opuesta, claveCasilla, siguienteSalto } = (() => {
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const CLAVE = /^[a-z_][a-z0-9_]{0,40}$/;
const AFECTA = ['enemigos', 'aliados', 'todos'];
function validarDano(d, quien) {
    if (!d)
        return null;
    if (!entero(d.cantidad, 0, 50) || !entero(d.caras, 2, 100))
        return `${quien}: dados inválidos.`;
    if (d.modificador !== undefined && !entero(d.modificador, -999, 999))
        return `${quien}: modificador inválido.`;
    if (d.animacion !== undefined && (typeof d.animacion !== 'string' || !/^[a-z0-9_-]{1,100}$/.test(d.animacion)))
        return `${quien}: animación inválida.`;
    if (d.tipo_dano !== undefined && (typeof d.tipo_dano !== 'string' || d.tipo_dano.length > 40))
        return `${quien}: tipo de daño inválido.`;
    return null;
}
function validarManifestacion(m) {
    if (!m || typeof m !== 'object')
        return 'Manifestación sin definir.';
    if (m.nombre !== undefined && (typeof m.nombre !== 'string' || m.nombre.length > 60))
        return 'Nombre de la manifestación demasiado largo.';
    if (!entero(m.movimiento, 0, 30))
        return 'Movimiento de la manifestación: de 0 a 30 casillas.';
    if (!entero(m.armadura, 0, 40))
        return 'ARM de la manifestación: de 0 a 40.';
    if (!entero(m.ph, 0, 50))
        return 'PH propios: de 0 a 50.';
    if (!entero(m.vida, 1, 999))
        return 'Vida de la manifestación: de 1 a 999.';
    if (!entero(m.alcance_separar, 1, 30))
        return 'Distancia al separarse: de 1 a 30 casillas.';
    if (!['al_ser_atacado', 'al_ser_impactado', 'nunca'].includes(m.retorno))
        return 'Elige cuándo vuelve al portador.';
    if (!['portador', 'manifestacion'].includes(m.paga))
        return 'Elige quién paga sus técnicas.';
    if (m.lanzamiento) {
        const f = validarDano(m.lanzamiento, 'Lanzamiento');
        if (f)
            return f;
        if (!AFECTA.includes(m.lanzamiento.afecta))
            return 'Lanzamiento: elige a quién daña.';
        const s = m.lanzamiento.salvacion;
        if (s && (!entero(s.cd, 1, 40) || typeof s.atributo !== 'string' || !s.atributo))
            return 'Lanzamiento: salvación inválida.';
    }
    if (m.atravesar) {
        const f = validarDano(m.atravesar, 'Daño al atravesar');
        if (f)
            return f;
        if (!AFECTA.includes(m.atravesar.afecta))
            return 'Daño al atravesar: elige a quién afecta.';
        if (!['avanzar', 'impedir'].includes(m.atravesar.al_terminar_ocupada))
            return 'Daño al atravesar: elige qué pasa al terminar en una casilla ocupada.';
    }
    if (m.descripcion !== undefined && (typeof m.descripcion !== 'string' || m.descripcion.length > 300))
        return 'Descripción demasiado larga.';
    return null;
}
function validarAccionRemota(r) {
    if (!r || typeof r !== 'object')
        return 'Configuración remota inválida.';
    if (r.emisor !== undefined && !['portador', 'manifestacion'].includes(r.emisor))
        return 'Emisor inválido.';
    if (r.requiere !== undefined && !['unido', 'separado'].includes(r.requiere))
        return 'Requisito de vínculo inválido.';
    if (r.reunir !== undefined && !['antes', 'despues'].includes(r.reunir))
        return 'Momento de la reunión inválido.';
    if (r.intercambiar !== undefined && typeof r.intercambiar !== 'boolean')
        return 'Intercambio inválido.';
    if (r.reunir && r.intercambiar)
        return 'Una acción no puede reunir e intercambiar a la vez.';
    if ((r.reunir || r.intercambiar) && r.emisor === 'manifestacion')
        return 'Reunir o intercambiar lo hace el portador.';
    if ((r.reunir || r.intercambiar) && r.requiere === 'unido')
        return 'Reunir o intercambiar exige el objeto separado.';
    return null;
}
function validarCadena(c) {
    if (!c || typeof c !== 'object')
        return 'Cadena sin definir.';
    if (!entero(c.alcance_rebote, 1, 20))
        return 'Rebote: de 1 a 20 casillas.';
    if (!entero(c.max_por_objetivo, 1, 5))
        return 'Impactos por objetivo: de 1 a 5.';
    if (!AFECTA.includes(c.afecta))
        return 'Cadena: elige a quién afecta.';
    if (c.usos_conductor !== undefined && !entero(c.usos_conductor, 1, 10))
        return 'Usos del conductor: de 1 a 10.';
    if (c.max_saltos !== undefined && !entero(c.max_saltos, 1, 60))
        return 'Saltos máximos: de 1 a 60.';
    return null;
}
function validarConexion(c) {
    if (!c || typeof c !== 'object')
        return 'Conexión sin definir.';
    if (!CLAVE.test(c.clave || ''))
        return 'La conexión necesita una clave (minúsculas y guiones bajos).';
    if (typeof c.nombre !== 'string' || !c.nombre.trim() || c.nombre.length > 60)
        return 'La conexión necesita un nombre.';
    if (!c.salvacion || !entero(c.salvacion.cd, 1, 40) || typeof c.salvacion.atributo !== 'string' || !c.salvacion.atributo)
        return 'Conexión: salvación inválida.';
    if (c.max_conexiones !== undefined && !entero(c.max_conexiones, 1, 10))
        return 'Conexiones simultáneas: de 1 a 10.';
    if (c.cable) {
        const f = validarDano(c.cable, 'Cable');
        if (f)
            return f;
        if (!entero(c.cable.mantenimiento_ph, 0, 20))
            return 'Cable: mantenimiento de 0 a 20 PH.';
        if (!AFECTA.includes(c.cable.afecta))
            return 'Cable: elige a quién afecta.';
    }
    return null;
}
function validarDescarga(d) {
    if (!d || !CLAVE.test(d.clave || ''))
        return 'La descarga necesita la clave de su conexión.';
    if (d.salvacion_romper && (!entero(d.salvacion_romper.cd, 1, 40) || !d.salvacion_romper.atributo))
        return 'Descarga: salvación para romper inválida.';
    return null;
}
function validarVidaObjeto(v) {
    if (!v || !entero(v.maxima, 1, 9999))
        return 'Vida del objeto: de 1 a 9999.';
    if (v.nombre !== undefined && (typeof v.nombre !== 'string' || v.nombre.length > 60))
        return 'Nombre de la vida del objeto demasiado largo.';
    return null;
}
function validarCosteVidaObjeto(c) {
    if (!c || !entero(c.cantidad, 0, 50) || !entero(c.caras, 1, 100))
        return 'Coste en vida del objeto: dados inválidos.';
    if (c.modificador !== undefined && !entero(c.modificador, -999, 999))
        return 'Coste en vida del objeto: modificador inválido.';
    if (!['impedir', 'hasta_cero'].includes(c.insuficiente))
        return 'Coste en vida del objeto: elige qué pasa si no alcanza.';
    return null;
}
const formula = (d) => `${d.cantidad}d${d.caras}${d.modificador ? ` ${d.modificador > 0 ? '+' : '−'} ${Math.abs(d.modificador)}` : ''}`;
const quien = (a) => a === 'enemigos' ? 'enemigos' : a === 'aliados' ? 'aliados' : 'cualquier criatura';
function describirManifestacion(m) {
    const p = [`Se separa hasta ${m.alcance_separar} casillas y actúa con iniciativa propia (mueve ${m.movimiento}, ARM ${m.armadura})`,
        'el portador conserva los bonos y habilidades del objeto',
        m.paga === 'portador' ? 'sus técnicas las paga el portador' : 'paga sus técnicas con sus propios PH',
        m.retorno === 'al_ser_atacado' ? 'vuelve al portador si la atacan' : m.retorno === 'al_ser_impactado' ? 'vuelve al portador si la impactan' : 'solo vuelve por contacto o habilidad',
        'se une al entrar en la casilla del portador (o al revés)'];
    if (m.lanzamiento)
        p.push(`al separarse sale disparado en línea recta: ${formula(m.lanzamiento)} a ${quien(m.lanzamiento.afecta)} a su paso${m.lanzamiento.salvacion ? ` (salvación CD ${m.lanzamiento.salvacion.cd} para la mitad)` : ''} y aparece al final`);
    if (m.atravesar)
        p.push(`atraviesa criaturas: ${formula(m.atravesar)} a ${quien(m.atravesar.afecta)} (una vez por objetivo y turno)`);
    if (m.reservar_manos)
        p.push('sus manos siguen reservadas');
    return p.join('; ') + '.';
}
function describirAccionRemota(r) {
    const p = [];
    if (r.emisor === 'manifestacion')
        p.push('La usa la manifestación en su turno');
    if (r.requiere)
        p.push(r.requiere === 'unido' ? 'solo con el objeto unido' : 'solo con el objeto separado');
    if (r.reunir)
        p.push(r.reunir === 'antes' ? 'el portador se teletransporta a la manifestación y después se resuelve' : 'se resuelve y el portador se teletransporta a la manifestación');
    if (r.intercambiar)
        p.push('portador y manifestación intercambian posiciones sin unirse');
    return p.length ? p.join('; ') + '.' : 'La usa el portador.';
}
function describirCadena(c) {
    return `Rebota hasta ${c.alcance_rebote} casillas entre ${quien(c.afecta)}; hasta ${c.max_por_objetivo} ${c.max_por_objetivo === 1 ? 'impacto' : 'impactos'} por objetivo, nunca dos seguidos${c.conductor_manifestacion ? '; la manifestación puede conducirlo sin recibir daño' : ''}.`;
}
function describirConexion(c) {
    const p = [`Quien falle una salvación CD ${c.salvacion.cd} queda conectado («${c.nombre}»)`];
    if (c.max_conexiones)
        p.push(`máximo ${c.max_conexiones} a la vez`);
    if (c.cable)
        p.push(`dirigida a la propia manifestación tiende un cable: ${formula(c.cable)} a ${quien(c.cable.afecta)} que lo toquen, ${c.cable.mantenimiento_ph} PH por turno`);
    return p.join('; ') + '.';
}
const claveCasilla = (p) => `${p.x},${p.y}`;
/** Casillas que toca el segmento entre dos centros de casilla (muestreo denso, sin los extremos). */
function casillasSegmento(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 4));
    const vistas = new Map();
    for (let i = 0; i <= n; i++) {
        const t = i / n, x = a.x + dx * t, y = a.y + dy * t;
        // Se toman las casillas cuyos bordes cruza el segmento (supercubierta aproximada).
        for (const p of [{ x: Math.round(x), y: Math.round(y) }]) {
            const k = claveCasilla(p);
            if (!vistas.has(k))
                vistas.set(k, p);
        }
    }
    vistas.delete(claveCasilla(a));
    vistas.delete(claveCasilla(b));
    return [...vistas.values()];
}
/** Corredor entre dos emisores: las casillas a `ancho` o menos (Chebyshev) del segmento que los une, extremos incluidos. */
function casillasCorredor(a, b, ancho, dim) {
    const linea = [a, ...casillasSegmento(a, b), b];
    const vistas = new Map();
    for (const p of linea)
        for (let dx = -ancho; dx <= ancho; dx++)
            for (let dy = -ancho; dy <= ancho; dy++) {
                const q = { x: p.x + dx, y: p.y + dy };
                if (q.x < 0 || q.y < 0 || q.x >= dim.columnas || q.y >= dim.filas)
                    continue;
                vistas.set(claveCasilla(q), q);
            }
    return [...vistas.values()];
}
const opuesta = (p) => p === 'blancas' ? 'negras' : 'blancas';
function filtrarParidad(casillas, paridad, referencia, emisor) {
    const base = referencia === 'emisor' ? (emisor.x + emisor.y) % 2 : 0;
    return casillas.filter(p => ((p.x + p.y - base) % 2 + 2) % 2 === (paridad === 'blancas' ? 0 : 1));
}
/** Avanza desde `desde` en la dirección `paso` hasta la primera casilla libre (o null si se sale del tablero o choca con un muro). */
function siguienteLibre(desde, paso, libre, valida, limite = 60) {
    if (!paso.x && !paso.y)
        return null;
    let p = { ...desde };
    for (let i = 0; i < limite; i++) {
        p = { x: p.x + paso.x, y: p.y + paso.y };
        if (!valida(p))
            return null;
        if (libre(p))
            return p;
    }
    return null;
}
/**
 * Siguiente salto de una cadena: dentro del alcance, distinto del último dañado y con impactos disponibles.
 * Prefiere a quien menos impactos lleva (así la cadena alcanza a todos antes de repetir) y luego al más cercano;
 * desempate estable por identidad.
 */
function siguienteSalto(desde, candidatos, alcance, ultimo, impactos, maximo) {
    return candidatos.filter(c => c.id !== ultimo && (impactos[c.id] || 0) < maximo)
        .map(c => ({ ...c, d: c.distancia ?? Math.abs(c.pos.x - desde.x) + Math.abs(c.pos.y - desde.y) }))
        .filter(c => c.d <= alcance).sort((a, b) => (impactos[a.id] || 0) - (impactos[b.id] || 0) || a.d - b.d || a.id.localeCompare(b.id))[0]?.id;
}
const nuevaManifestacion = () => ({ movimiento: 6, armadura: 0, ph: 0, vida: 1, alcance_separar: 3, retorno: 'al_ser_atacado', paga: 'portador' });
const nuevaCadena = () => ({ alcance_rebote: 4, max_por_objetivo: 2, afecta: 'enemigos' });
const nuevaConexion = () => ({ clave: 'conexion', nombre: 'Conexión', salvacion: { cd: 12, atributo: 'salvacion' } });
const nuevaVidaObjeto = () => ({ maxima: 20 });

return { casillasSegmento, casillasCorredor, filtrarParidad, opuesta, claveCasilla, siguienteSalto };
})();
export { describirConcepto };
const { tipoAnimacionArma } = (() => {
const normalizar = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function tipoAnimacionArma(accion) {
    const id = accion.accionId || '';
    const nombre = normalizar([accion.nombreAccion, accion.nombreEfecto, accion.nombreArma, accion.nombreArmaEfecto].filter(Boolean).join(' '));
    if (id === 'desarmado' || /desarmado|punos?|punetaz|patada|combate cuerpo a cuerpo/.test(nombre))
        return 'punos';
    const ataqueBase = id === 'ataque';
    const arma = normalizar([accion.nombreArma, accion.nombreArmaEfecto, ataqueBase ? accion.nombreAccion : ''].filter(Boolean).join(' '));
    const usaMagia = accion.naturaleza === 'magica' || (!ataqueBase && (accion.costePh || 0) > 0);
    if (/arco|ballesta|flecha|saeta|tiro con arco/.test(arma) || (!usaMagia && /arco|ballesta|flecha|saeta/.test(nombre)))
        return 'arco';
    if (/hacha|martillo|maza|mazo|guadana/.test(arma) || (!usaMagia && /hachazo|martillazo|mazazo/.test(nombre)))
        return 'hacha';
    if (/lanza|alabarda|pica\b|tridente|venablo/.test(arma) || (!usaMagia && /lanzazo|estocada de lanza/.test(nombre)))
        return 'lanza';
    if (/baston|cayado|vara\b/.test(arma) || (!usaMagia && /bastonazo/.test(nombre)))
        return 'baston';
    if (/espada|espadon|sable|katana|daga|cimitarra|mandoble|rapier|estoque/.test(arma)
        || (!usaMagia && /espada|espadon|sable|katana|daga|cimitarra|mandoble|rapier|estoque|hachazo|espadazo/.test(nombre)))
        return 'espada';
    // Las armas con nombre propio (p. ej. Mao) también empuñan una hoja en el ataque básico.
    if (ataqueBase && !usaMagia && (accion.nombreArma || accion.nombreArmaEfecto || /atacar con/.test(nombre)))
        return 'espada';
    if (ataqueBase && !arma.trim())
        return 'punos';
    return undefined;
}
/** Rotación y duración calculadas solo a partir de casillas ya confirmadas. */
function geometriaAtaque(desde, hasta) {
    const dx = hasta.x - desde.x, dy = hasta.y - desde.y;
    const casillas = Math.hypot(dx, dy);
    return {
        angulo: casillas ? Math.atan2(dy, dx) * 180 / Math.PI : 0,
        casillas,
        duracionFlecha: Math.round(Math.max(260, Math.min(950, 170 + casillas * 80))),
    };
}

return { tipoAnimacionArma };
})();
const { mapaDeCapa, bloqueoEntrePisos, ocultoEnNubes, validarPisos } = (() => {
const PISOS = ['aire', 'suelo', 'subsuelo', 'agua'];
const NOMBRE_PISO = { aire: 'Cielo', suelo: 'Suelo', subsuelo: 'Subsuelo', agua: 'Agua', plano: 'Otro plano' };
const CONTIGUAS = { aire: ['suelo'], suelo: ['aire', 'subsuelo', 'agua'], subsuelo: ['suelo'], agua: ['suelo'] };
const vistas = new WeakMap();
/** ¿El mapa separa a los combatientes por pisos? */
const tienePisos = (m) => !!m?.pisos;
/** Vista del mapa en un piso: mismas medidas, celdas tácticas de ese piso. Sin pisos devuelve el mapa tal cual. */
function mapaDeCapa(m, capa) {
    if (!m || !m.pisos || !capa || capa === 'suelo' || capa === 'plano')
        return m;
    let porCapa = vistas.get(m);
    if (!porCapa) {
        porCapa = {};
        vistas.set(m, porCapa);
    }
    if (porCapa[capa])
        return porCapa[capa];
    const piso = m.pisos[capa];
    const vista = { id: m.id, version: m.version, nombre: m.nombre, columnas: m.columnas, filas: m.filas, celdas: piso?.celdas || {}, ...(piso?.ciegas ? { ciegas: piso.ciegas } : {}) };
    porCapa[capa] = vista;
    return vista;
}
/** Motivo por el que un efecto no llega de un piso a otro (undefined si llega). */
function bloqueoEntrePisos(desde, hacia, alcance, oculto = false) {
    if (desde === hacia || desde === 'plano' || hacia === 'plano')
        return;
    if (!CONTIGUAS[desde]?.includes(hacia))
        return `No alcanza: ${NOMBRE_PISO[hacia].toLowerCase()} queda demasiado lejos de tu piso.`;
    if (alcance < 2)
        return 'El cuerpo a cuerpo solo alcanza a quien está en tu mismo piso.';
    if (oculto)
        return 'Las nubes lo ocultan: no tienes línea de visión.';
}
/** ¿Está oculto entre las nubes (para quien mira desde otro piso)? */
const ocultoEnNubes = (m, capa, claves) => capa === 'aire' && !!m?.pisos?.aire?.ciegas && claves.every(k => m.pisos.aire.ciegas[k]);
/** Validación de los pisos guardados. */
function validarPisos(p, w, h) {
    if (p === undefined)
        return;
    if (!p || typeof p !== 'object' || Array.isArray(p))
        return 'Pisos inválidos.';
    for (const [capa, piso] of Object.entries(p)) {
        if (!['aire', 'subsuelo', 'agua'].includes(capa) || !piso || typeof piso !== 'object' || !piso.celdas || typeof piso.celdas !== 'object')
            return 'Pisos inválidos.';
        const valida = (k) => { if (!/^\d+,\d+$/.test(k))
            return false; const [x, y] = k.split(',').map(Number); return x < w && y < h; };
        if (Object.entries(piso.celdas).some(([k, t]) => !valida(k) || !['muro', 'dificil', 'cobertura', 'peligro'].includes(t)))
            return 'Terreno de piso inválido.';
        if (piso.ciegas && (typeof piso.ciegas !== 'object' || Object.entries(piso.ciegas).some(([k, v]) => !valida(k) || v !== true)))
            return 'Nubes inválidas.';
    }
}

return { mapaDeCapa, bloqueoEntrePisos, ocultoEnNubes, validarPisos };
})();
const { validarDimension, esPersistente } = (() => {
const REGLAS_BASE = { salida: { tipo: 'sin_rastro' }, entrada: { quien: 'dueno_y_aliados', arrastrar: true, capacidad: 6 } };
const NOMBRE_SALIDA = { sin_rastro: 'Sin rastro (como el Kamui): sale cuando el dueño decide o cae', tiempo: 'Por tiempo: expulsa a todos al acabar', esfera: 'Con esfera: deja fuera una esfera que puede destruirse' };
const NOMBRE_QUIEN = { solo_dueno: 'Solo el dueño', dueno_y_aliados: 'El dueño y sus aliados', cualquiera: 'Cualquiera (también enemigos)' };
/** Conserva a quien quede dentro al acabar el combate: ni tiempo ni oxígeno. */
const esPersistente = (r) => r.salida.tipo !== 'tiempo' && !r.oxigeno;
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
function validarReglasDimension(r) {
    const x = r;
    if (!x || typeof x !== 'object' || !x.salida || !x.entrada)
        return 'Reglas de dimensión inválidas.';
    if (!['sin_rastro', 'tiempo', 'esfera'].includes(x.salida.tipo))
        return 'Tipo de salida inválido.';
    if (x.salida.tipo === 'tiempo' && !entero(x.salida.turnos, 1, 30))
        return 'La duración debe ser de 1 a 30 turnos del dueño.';
    if (x.salida.tipo === 'esfera' && (!entero(x.salida.vida_esfera, 1, 1000) || (x.salida.armadura_esfera !== undefined && !entero(x.salida.armadura_esfera, 0, 100))))
        return 'Configura la vida (1–1000) y armadura (0–100) dla esfera.';
    if (!['solo_dueno', 'dueno_y_aliados', 'cualquiera'].includes(x.entrada.quien) || typeof x.entrada.arrastrar !== 'boolean' || !entero(x.entrada.capacidad, 1, 40))
        return 'Configura quién entra y la capacidad (1–40).';
    if (x.entrada.salvacion && (!entero(x.entrada.salvacion.cd, 1, 40) || typeof x.entrada.salvacion.atributo !== 'string' || x.entrada.salvacion.atributo.length > 40))
        return 'Salvación de entrada inválida.';
    if (x.curacion && (!entero(x.curacion.cantidad, 1, 200) || !['dueno', 'aliados', 'todos'].includes(x.curacion.a)))
        return 'Curación inválida (1–200).';
    if (x.oxigeno && (!entero(x.oxigeno.turnos, 1, 30) || !entero(x.oxigeno.dano, 1, 200) || !['todos', 'no_dueno'].includes(x.oxigeno.afecta)))
        return 'Oxígeno inválido.';
    if (x.monstruos && (!Array.isArray(x.monstruos.fichas) || x.monstruos.fichas.length < 1 || x.monstruos.fichas.length > 10 || !entero(x.monstruos.cada_rondas, 1, 20) || !entero(x.monstruos.maximo, 1, 20) || typeof x.monstruos.desaparecen !== 'boolean' || (x.monstruos.bando !== undefined && !['dueno', 'contrario'].includes(x.monstruos.bando)) || x.monstruos.fichas.some(f => !f || typeof f.nombre !== 'string' || !f.configuracion || f.configuracion.tipo_creacion !== 'personaje')))
        return 'Monstruos inválidos: de 1 a 10 fichas de personaje, cada 1–20 rondas, máximo 1–20.';
    if (x.almacen && !entero(x.almacen.capacidad, 1, 200))
        return 'Capacidad del almacén inválida (1–200).';
}
function validarDimension(d) {
    const x = d;
    if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id || typeof x.nombre !== 'string' || !x.nombre.trim() || x.nombre.length > 120)
        return 'Ponle nombre a la dimensión.';
    const m = x.mapa;
    if (!m || !Number.isInteger(m.columnas) || !Number.isInteger(m.filas) || m.columnas < 8 || m.filas < 8 || m.columnas > 24 || m.filas > 24 || !m.celdas)
        return 'La dimensión necesita un mapa de 8 a 24 casillas.';
    if (m.pisos)
        return 'Las dimensiones no usan pisos de cielo o subsuelo.';
    return validarReglasDimension(x.reglas);
}
/** ¿Respeta el cambio del jugador los permisos y límites que fijó el GM? */
function validarCambioJugador(antes, despues, p) {
    const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    if (!p.mapa && !igual(antes.mapa, despues.mapa))
        return 'El GM no te deja cambiar el mapa de esta dimensión.';
    if (p.mapa && (antes.mapa.columnas !== despues.mapa.columnas || antes.mapa.filas !== despues.mapa.filas))
        return 'El tamaño de la dimensión lo decide el GM.';
    if (!p.reglas) {
        if (!igual(antes.reglas, despues.reglas))
            return 'El GM no te deja cambiar las reglas de esta dimensión.';
        return;
    }
    // Con reglas editables, el jugador solo ajusta curación y oxígeno dentro de los límites; el resto es del GM.
    const fijo = (r) => ({ ...r, curacion: undefined, oxigeno: undefined });
    if (!igual(fijo(antes.reglas), fijo(despues.reglas)))
        return 'Solo puedes ajustar la curación y el oxígeno; el resto lo decide el GM.';
    const lim = p.limites || {};
    if (despues.reglas.curacion && despues.reglas.curacion.cantidad > (lim.curacion_max ?? antes.reglas.curacion?.cantidad ?? 0))
        return `La curación no puede superar ${lim.curacion_max ?? antes.reglas.curacion?.cantidad ?? 0}.`;
    if (antes.reglas.oxigeno && !despues.reglas.oxigeno)
        return 'No puedes quitar el límite de oxígeno.';
    if (despues.reglas.oxigeno && despues.reglas.oxigeno.turnos < (lim.oxigeno_min ?? 1))
        return `El oxígeno no puede bajar de ${lim.oxigeno_min ?? 1} turnos.`;
    if (antes.reglas.oxigeno && despues.reglas.oxigeno && despues.reglas.oxigeno.turnos > antes.reglas.oxigeno.turnos && lim.oxigeno_min === undefined)
        return 'No puedes alargar el oxígeno.';
}
/** Describe las reglas en una frase para la ficha y el tablero. */
function describirReglas(r) {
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

return { validarDimension, esPersistente };
})();
const { esqueletoBase } = (() => {
const FAMILIAS = { corte: 'Corte', estocada: 'Estocada', golpe_pesado: 'Golpe pesado', barrido: 'Barrido', tiro: 'Tiro', impacto_corto: 'Impacto corto' };
const ESQUELETOS_BASE = [
    { id: 'espada', nombre: 'Espada', familia_gesto: 'corte', longitud_relativa: 1, fases: { preparacion: 120, impacto: 110, recuperacion: 250 }, anclas: [{ id: 'mango', x: 28, y: 48 }, { id: 'centro', x: 62, y: 48 }, { id: 'punta', x: 92, y: 48 }], color: '#f1e4bd' },
    { id: 'hacha', nombre: 'Hacha', familia_gesto: 'golpe_pesado', longitud_relativa: 1, fases: { preparacion: 200, impacto: 90, recuperacion: 260 }, anclas: [{ id: 'mango', x: 26, y: 50 }, { id: 'centro', x: 60, y: 48 }, { id: 'punta', x: 82, y: 38 }], color: '#ffb37a' },
    { id: 'lanza', nombre: 'Lanza', familia_gesto: 'estocada', longitud_relativa: 1.6, fases: { preparacion: 140, impacto: 90, recuperacion: 220 }, anclas: [{ id: 'mango', x: 10, y: 48 }, { id: 'centro', x: 50, y: 48 }, { id: 'punta', x: 94, y: 48 }], color: '#cfe8ff' },
    { id: 'arco', nombre: 'Arco', familia_gesto: 'tiro', longitud_relativa: 1, fases: { preparacion: 170, impacto: 60, recuperacion: 220 }, anclas: [{ id: 'mango', x: 40, y: 48 }, { id: 'centro', x: 32, y: 48 }, { id: 'punta', x: 82, y: 48 }], color: '#f6eee1', proyectil: true },
    { id: 'baston', nombre: 'Bastón', familia_gesto: 'barrido', longitud_relativa: 1.4, fases: { preparacion: 130, impacto: 120, recuperacion: 240 }, anclas: [{ id: 'mango', x: 20, y: 52 }, { id: 'centro', x: 52, y: 48 }, { id: 'punta', x: 90, y: 44 }], color: '#b9f5c5' },
    { id: 'punos', nombre: 'Puños', familia_gesto: 'impacto_corto', longitud_relativa: .6, fases: { preparacion: 60, impacto: 90, recuperacion: 150 }, anclas: [{ id: 'mango', x: 40, y: 48 }, { id: 'centro', x: 56, y: 46 }, { id: 'punta', x: 68, y: 44 }, { id: 'objeto', x: 64, y: 44 }], color: '#ffd9a8' },
];
const POR_ID = new Map(ESQUELETOS_BASE.map(e => [e.id, e]));
const esqueletoBase = (id) => id ? POR_ID.get(id) : undefined;
const duracionGesto = (e) => e.fases.preparacion + e.fases.impacto + e.fases.recuperacion;
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
function validarEsqueleto(e) {
    if (!e || typeof e !== 'object')
        return 'Esqueleto sin definir.';
    if (!/^[a-z_][a-z0-9_]{0,40}$/.test(e.id || ''))
        return 'El esqueleto necesita un identificador.';
    if (typeof e.nombre !== 'string' || !e.nombre.trim() || e.nombre.length > 60)
        return 'El esqueleto necesita un nombre.';
    if (!(e.familia_gesto in FAMILIAS))
        return 'Elige la familia de gesto.';
    if (!Array.isArray(e.anclas) || e.anclas.length < 3 || e.anclas.length > 4)
        return 'Un esqueleto tiene mango, centro, punta y, opcionalmente, objeto.';
    const ids = e.anclas.map(a => a?.id);
    if (!['mango', 'centro', 'punta'].every(x => ids.includes(x)) || new Set(ids).size !== ids.length || ids.some(x => !['mango', 'centro', 'punta', 'objeto'].includes(x)))
        return 'Faltan anclas o hay repetidas (mango, centro, punta).';
    if (e.anclas.some(a => !entero(a.x, 0, 96) || !entero(a.y, 0, 96)))
        return 'Las anclas van de 0 a 96.';
    if (ids.includes('objeto') && e.familia_gesto !== 'impacto_corto')
        return 'Solo los gestos de impacto corto (puños) sostienen un objeto.';
    if (!(typeof e.longitud_relativa === 'number' && e.longitud_relativa >= .3 && e.longitud_relativa <= 3))
        return 'La longitud va de 0,3 a 3 casillas.';
    const f = e.fases;
    if (!f || !entero(f.preparacion, 0, 1500) || !entero(f.impacto, 30, 1500) || !entero(f.recuperacion, 0, 1500))
        return 'Fases de 0 a 1500 ms (impacto al menos 30 ms).';
    if (duracionGesto(e) > 2400)
        return 'El gesto completo no puede durar más de 2,4 s.';
    if (e.color !== undefined && !/^#[0-9a-f]{6}$/i.test(e.color))
        return 'Color inválido.';
    return null;
}
/** Copia un esqueleto para crear uno nuevo (solo el GM los crea). */
function copiarEsqueleto(base, id, nombre) { return { ...structuredClone(base), id, nombre, base: base.base || base.id }; }
const normalizar = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Respaldo para creaciones antiguas sin esqueleto: el nombre decide, pero hacha y martillo ya no caen en espada. */
function esqueletoPorNombre(texto) {
    const t = normalizar(texto);
    if (/desarmado|punos?\b|punetaz|patada|guantelete|nudillos|combate cuerpo a cuerpo/.test(t))
        return 'punos';
    if (/arco|ballesta|flecha|saeta/.test(t))
        return 'arco';
    if (/hacha|martillo|maza|mazo|guadana/.test(t))
        return 'hacha';
    if (/lanza|alabarda|pica\b|tridente|venablo/.test(t))
        return 'lanza';
    if (/baston|cayado|vara\b|bo\b/.test(t))
        return 'baston';
    if (/espada|espadon|sable|katana|daga|cimitarra|mandoble|rapier|estoque|hachazo|espadazo/.test(t))
        return 'espada';
    return undefined;
}

return { esqueletoBase };
})();
const { luzAmbiente, iluminar, celdasOnda, esHora, LUZ_PIEZAS, LUZ_BRILLO, ANTORCHA_IMPROVISADA, validarLuz } = (() => {
const HORAS_ENCUENTRO = [
    { valor: 'dia', nombre: 'Día', ayuda: 'Exteriores iluminados; interiores con techo en penumbra.' },
    { valor: 'atardecer', nombre: 'Atardecer', ayuda: 'Exteriores iluminados cerca; penumbra a lo lejos.' },
    { valor: 'noche_luna', nombre: 'Noche con luna', ayuda: 'Penumbra cercana a la luz de la luna; oscuro más allá.' },
    { valor: 'noche_cerrada', nombre: 'Noche cerrada', ayuda: 'Solo se ve lo que alumbran antorchas, faroles y magia.' },
];
const esHora = (v) => HORAS_ENCUENTRO.some(h => h.valor === v);
const ANTORCHA_IMPROVISADA = { nombre: 'Antorcha improvisada', radio: 3, penumbra: 2, duracion: 10 };
/** Piezas del generador de mapas que emiten luz. */
const LUZ_PIEZAS = { antorcha: { radio: 3, penumbra: 2 }, farol: { radio: 4, penumbra: 2 }, cristal: { radio: 1, penumbra: 2 } };
/** Una criatura que brilla (estado «luminoso») o que acaba de lanzar magia. */
const LUZ_BRILLO = { radio: 0, penumbra: 1 };
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
function validarLuz(l) {
    if (!l || typeof l !== 'object')
        return 'Luz sin definir.';
    if (!entero(l.radio, 0, 10))
        return 'El radio de luz va de 0 a 10 casillas.';
    if (!entero(l.penumbra, 0, 6))
        return 'La penumbra va de 0 a 6 casillas.';
    if (l.radio + l.penumbra < 1)
        return 'La luz debe alumbrar al menos una casilla.';
    if (l.duracion !== undefined && !entero(l.duracion, 0, 50))
        return 'La duración va de 0 (sin límite) a 50 turnos.';
    if (l.nombre !== undefined && (typeof l.nombre !== 'string' || l.nombre.length > 60))
        return 'Nombre de luz inválido.';
    return null;
}
/** Luz natural que llega a una casilla según la hora, si está bajo techo y lo lejos que está del observador. */
function luzAmbiente(hora, interior, distancia) {
    if (interior === 'subterraneo')
        return 0;
    if (interior === 'techo')
        return hora === 'dia' ? 1 : 0;
    if (hora === 'dia')
        return 2;
    if (hora === 'atardecer')
        return distancia <= 4 ? 2 : 1;
    if (hora === 'noche_luna')
        return distancia <= 4 ? 1 : 0;
    return 0;
}
const radio = (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y));
/**
 * Nivel que aportan las fuentes a cada casilla (sin la luz natural). Los muros cortan la luz: la cara del
 * muro sí se ilumina. Las casillas de `oscuras` no reciben luz.
 */
function iluminar(dims, focos, visible, oscuras) {
    const nivel = new Map();
    for (const f of focos) {
        const total = f.radio + f.penumbra;
        for (let y = Math.max(0, f.y - total); y <= Math.min(dims.filas - 1, f.y + total); y++)
            for (let x = Math.max(0, f.x - total); x <= Math.min(dims.columnas - 1, f.x + total); x++) {
                const k = `${x},${y}`, d = radio(f, { x, y });
                if (d > total || oscuras.has(k))
                    continue;
                const n = d <= f.radio ? 2 : 1;
                if ((nivel.get(k) || 0) >= n)
                    continue;
                if (d && !visible(f, { x, y }))
                    continue;
                nivel.set(k, n);
            }
    }
    return nivel;
}
/** Mancha de ruido de 3×3 (o 5×5 si es grande) que contiene al autor, sin estar siempre centrada en él. */
function celdasOnda(origen, tamano, dims, semilla) {
    let h = 2166136261;
    for (const ch of semilla) {
        h ^= ch.charCodeAt(0);
        h = Math.imul(h, 16777619);
    }
    const lado = tamano === 'grande' ? 2 : 1, dx = ((h >>> 0) % 3) - 1, dy = ((h >>> 8) % 3) - 1;
    const cx = Math.min(dims.columnas - 1 - lado, Math.max(lado, origen.x + dx * lado)), cy = Math.min(dims.filas - 1 - lado, Math.max(lado, origen.y + dy * lado));
    const celdas = [];
    for (let y = cy - lado; y <= cy + lado; y++)
        for (let x = cx - lado; x <= cx + lado; x++)
            if (x >= 0 && y >= 0 && x < dims.columnas && y < dims.filas)
                celdas.push(`${x},${y}`);
    return celdas;
}

return { luzAmbiente, iluminar, celdasOnda, esHora, LUZ_PIEZAS, LUZ_BRILLO, ANTORCHA_IMPROVISADA, validarLuz };
})();
const { ATRIBUTOS_VIDA, direccionAtaque, puntosDebiles, sumarRecompensas, describirRecompensa, NOMBRE_DIRECCION, VECTOR_DIRECCION } = (() => {
/**
 * Primitiva «Visión» del Yunque: habilidades oculares configurables.
 *
 * Una visión es un módulo de acción (`Efecto.vision`). Mientras está abierta, su portador
 * ve el tablero a través del ojo: puntos débiles de los enemigos (atacar desde esa dirección
 * da ventaja, daño o crítico), información revelada (vida, atributos, acciones, pasivas, estados,
 * criaturas ocultas), amenazas de movimiento y una defensa por anticipación.
 *
 * Este archivo es puro y sin dependencias de ejecución: lo usa el motor (también en Deno),
 * el Yunque y la interfaz del combate.
 */
const { etiquetaClave } = (() => {
// Etiquetas legibles de las claves de atributo. Sin dependencias: la usan el motor y la interfaz.
/** Atributos de combate que entiende el motor. Una sola etiqueta por clave. */
const ATRIBUTOS_COMBATE = [
    { clave: 'vida', nombre: 'Vida máxima', corto: 'Vida' },
    { clave: 'vida_actual', nombre: 'Vida actual', corto: 'Vida act.' },
    { clave: 'ph', nombre: 'PH máximos', corto: 'PH' },
    { clave: 'ph_actual', nombre: 'PH actuales', corto: 'PH act.' },
    { clave: 'fatiga', nombre: 'Límite de fatiga', corto: 'Fatiga' },
    { clave: 'fatiga_actual', nombre: 'Fatiga actual', corto: 'Fatiga act.' },
    { clave: 'armadura', nombre: 'Armadura', corto: 'ARM' },
    { clave: 'dano', nombre: 'Daño adicional', corto: 'Daño' },
    { clave: 'bono_impacto', nombre: 'Precisión (bono al impacto)', corto: 'Precisión' },
    { clave: 'salvacion', nombre: 'Salvación', corto: 'Salvación' },
    { clave: 'iniciativa', nombre: 'Iniciativa', corto: 'Iniciativa' },
    { clave: 'movimiento', nombre: 'Movimiento', corto: 'Movim.' },
];
const POR_CLAVE = new Map(ATRIBUTOS_COMBATE.map(a => [a.clave, a]));
const nombreAtributo = (clave) => POR_CLAVE.get(clave)?.nombre ?? clave.replace(/_/g, ' ');
const cortoAtributo = (clave) => POR_CLAVE.get(clave)?.corto ?? clave.replace(/_/g, ' ');
/** Etiqueta para frases («+2 armadura», «precisión +1»): nunca muestra «bono_impacto» ni guiones bajos. */
function etiquetaClave(clave) {
    const n = POR_CLAVE.get(clave)?.nombre.replace(/\s*\(.*\)$/, '');
    if (!n)
        return clave.replace(/_/g, ' ');
    return /^.[a-záéíóúñ]/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n;
}

return { etiquetaClave };
})();
const ATRIBUTOS_VIDA = new Set(['vida', 'vida_actual', 'vida_maxima', 'max_vida', 'vida_max', 'hp']);
const PATRONES_OJO = [
    { valor: 'anillos', nombre: 'Anillos' },
    { valor: 'aspas', nombre: 'Aspas' },
    { valor: 'espiral', nombre: 'Espiral' },
    { valor: 'estrella', nombre: 'Estrella' },
    { valor: 'rejilla', nombre: 'Rejilla' },
    { valor: 'petalos', nombre: 'Pétalos' },
    { valor: 'rendija', nombre: 'Rendija' },
    { valor: 'luna', nombre: 'Luna' },
];
const DIRECCIONES_OCULARES = ['n', 'ne', 'e', 'se', 's', 'so', 'o', 'no'];
const NOMBRE_DIRECCION = { n: 'norte', ne: 'noreste', e: 'este', se: 'sureste', s: 'sur', so: 'suroeste', o: 'oeste', no: 'noroeste' };
/** Desplazamiento de cada dirección en el tablero (y crece hacia abajo: el norte es y-1). */
const VECTOR_DIRECCION = {
    n: { x: 0, y: -1 }, ne: { x: 1, y: -1 }, e: { x: 1, y: 0 }, se: { x: 1, y: 1 },
    s: { x: 0, y: 1 }, so: { x: -1, y: 1 }, o: { x: -1, y: 0 }, no: { x: -1, y: -1 },
};
const ATRIBUTOS_BONO_OCULAR = [['bono_impacto', 'Ataque'], ['dano', 'Daño'], ['armadura', 'Armadura'], ['salvacion', 'Salvación'], ['iniciativa', 'Iniciativa'], ['movimiento', 'Movimiento']];
function nuevaVision() {
    return {
        nombre: 'Ojo despierto', modo: 'abrir', duracion: 3, mantenimiento_ph: 0, alcance: 6,
        apariencia: { color: '#c0263a', secundario: '#14070a', patron: 'aspas', marcas: 3, velo: 2 },
        revelar: { vida: true, estados: true },
        puntos_debiles: { cantidad: 1, cambia: 'ronda', recompensa: { ventaja: true } },
    };
}
/** Dirección desde la que llega `atacante` respecto a `objetivo` (8 rumbos), o null si comparten casilla. */
function direccionAtaque(objetivo, atacante) {
    const dx = Math.sign(atacante.x - objetivo.x), dy = Math.sign(atacante.y - objetivo.y);
    if (!dx && !dy)
        return null;
    return DIRECCIONES_OCULARES.find(d => VECTOR_DIRECCION[d].x === dx && VECTOR_DIRECCION[d].y === dy) || null;
}
/** Hash FNV-1a de 32 bits: misma semilla, mismos puntos débiles en el servidor y en la interfaz. */
function hash(texto) {
    let h = 0x811c9dc5;
    for (let i = 0; i < texto.length; i++) {
        h ^= texto.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
}
/** Elige `cantidad` direcciones distintas de forma determinista a partir de una semilla. */
function puntosDebiles(semilla, cantidad) {
    const n = Math.max(1, Math.min(4, Math.floor(cantidad) || 1));
    let s = hash(semilla) || 1;
    const libres = [...DIRECCIONES_OCULARES], elegidas = [];
    for (let i = 0; i < n; i++) {
        s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) >>> 0;
        s = (s ^ (s >>> 12)) >>> 0;
        elegidas.push(libres.splice(s % libres.length, 1)[0]);
    }
    return elegidas;
}
/** Suma varias recompensas (varios ojos sobre el mismo punto). */
function sumarRecompensas(lista) {
    const r = {};
    for (const x of lista) {
        if (x.ventaja)
            r.ventaja = true;
        if (x.critico)
            r.critico = true;
        if (x.impacto)
            r.impacto = (r.impacto || 0) + x.impacto;
        if (x.dano)
            r.dano = (r.dano || 0) + x.dano;
        if (x.perforar)
            r.perforar = Math.min(100, (r.perforar || 0) + x.perforar);
        if (x.dados && x.caras) {
            r.dados = (r.dados || 0) + x.dados;
            r.caras = Math.max(r.caras || 0, x.caras);
        }
    }
    return r;
}
function describirRecompensa(r) {
    const partes = [
        r.ventaja ? 'ventaja en el impacto' : '',
        r.impacto ? `${r.impacto > 0 ? '+' : ''}${r.impacto} al impacto` : '',
        r.critico ? 'crítico seguro' : '',
        r.dados && r.caras ? `+${r.dados}d${r.caras} de daño` : '',
        r.dano ? `${r.dano > 0 ? '+' : ''}${r.dano} de daño` : '',
        r.perforar ? `ignora el ${r.perforar} % de la armadura` : '',
    ].filter(Boolean);
    return partes.join(', ') || 'sin recompensa';
}
const COLOR = /^#[0-9a-fA-F]{6}$/;
const entero = (v, min, max) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
function validarVision(v) {
    if (v === undefined)
        return null;
    if (!v || typeof v !== 'object' || Array.isArray(v))
        return 'Visión inválida.';
    const o = v;
    if (typeof o.nombre !== 'string' || !o.nombre.trim() || o.nombre.length > 80)
        return 'Ponle un nombre al ojo (máximo 80 caracteres).';
    if (!['abrir', 'con_accion', 'permanente'].includes(o.modo))
        return 'Elige cómo se activa el ojo.';
    if (o.sin_accion !== undefined && typeof o.sin_accion !== 'boolean')
        return 'Configuración de acción inválida.';
    if (!entero(o.duracion, 0, 99))
        return 'La duración del ojo va de 0 (todo el combate) a 99 turnos.';
    if (o.mantenimiento_ph !== undefined && !entero(o.mantenimiento_ph, 0, 100))
        return 'El mantenimiento va de 0 a 100 PH por turno.';
    if (o.mantenimiento_fatiga !== undefined && !entero(o.mantenimiento_fatiga, 0, 100))
        return 'El mantenimiento va de 0 a 100 de Fatiga por turno.';
    if (o.mantenimiento_ph && o.mantenimiento_fatiga !== undefined)
        return 'Elige PH o Fatiga para el mantenimiento, no ambos.';
    if (!entero(o.alcance, 0, 100))
        return 'El alcance de la mirada va de 0 (todo el tablero) a 100 casillas.';
    if (o.atraviesa_muros !== undefined && typeof o.atraviesa_muros !== 'boolean')
        return 'Configuración de muros inválida.';
    if (o.oscuridad !== undefined && !entero(o.oscuridad, 1, 24))
        return 'La visión en la oscuridad va de 1 a 24 casillas.';
    const a = o.apariencia;
    if (!a || typeof a !== 'object')
        return 'Configura la apariencia del ojo.';
    if (!COLOR.test(a.color) || (a.secundario !== undefined && !COLOR.test(a.secundario)))
        return 'Los colores del ojo deben ser #rrggbb.';
    if (!PATRONES_OJO.some(p => p.valor === a.patron))
        return 'Patrón del ojo desconocido.';
    if (!entero(a.marcas, 0, 9) || !entero(a.velo, 0, 3))
        return 'Marcas de 0 a 9 y velo de 0 a 3.';
    if (a.imagen_url !== undefined && (typeof a.imagen_url !== 'string' || a.imagen_url.length > 2048 || (a.imagen_url && !/^(https?:\/\/|\/[^/])/.test(a.imagen_url))))
        return 'La imagen del ojo debe ser una URL pública.';
    if (o.revelar !== undefined) {
        if (!o.revelar || typeof o.revelar !== 'object')
            return 'Revelación inválida.';
        for (const [k, x] of Object.entries(o.revelar))
            if (!['vida', 'atributos', 'acciones', 'pasivas', 'estados', 'ocultos'].includes(k) || typeof x !== 'boolean')
                return 'Revelación inválida.';
    }
    if (o.puntos_debiles !== undefined) {
        const p = o.puntos_debiles;
        if (!p || !entero(p.cantidad, 1, 4) || !['ronda', 'combate'].includes(p.cambia) || !p.recompensa || typeof p.recompensa !== 'object')
            return 'Puntos débiles: de 1 a 4 direcciones y una recompensa.';
        const r = p.recompensa;
        if ((r.ventaja !== undefined && typeof r.ventaja !== 'boolean') || (r.critico !== undefined && typeof r.critico !== 'boolean'))
            return 'Recompensa inválida.';
        if ((r.impacto !== undefined && !entero(r.impacto, -50, 50)) || (r.dano !== undefined && !entero(r.dano, -1000, 1000)) || (r.perforar !== undefined && !entero(r.perforar, 0, 100)))
            return 'Recompensa: impacto ±50, daño ±1000 y perforación 0-100 %.';
        if ((r.dados !== undefined || r.caras !== undefined) && !(entero(r.dados, 1, 20) && entero(r.caras, 2, 100)))
            return 'Dados extra: de 1 a 20 dados de 2 a 100 caras.';
    }
    if (o.anticipar !== undefined && (!o.anticipar || !entero(o.anticipar.armadura, 1, 50)))
        return 'Anticipación: de 1 a 50 de armadura.';
    if (o.amenazas !== undefined && typeof o.amenazas !== 'boolean')
        return 'Configuración de amenazas inválida.';
    if (o.bonos !== undefined) {
        if (!o.bonos || typeof o.bonos !== 'object' || Object.keys(o.bonos).length > 12)
            return 'Bonos del ojo inválidos.';
        for (const [k, x] of Object.entries(o.bonos))
            if (!/^[a-z_][a-z0-9_]{0,63}$/.test(k) || !entero(x, -999, 999))
                return 'Bonos del ojo: atributos válidos entre -999 y 999.';
    }
    return null;
}
function describirVision(v) {
    const activacion = v.modo === 'permanente' ? 'Siempre abierto' : v.modo === 'con_accion' ? 'Se abre al usar esta acción' : `La acción abre o cierra el ojo${v.sin_accion ? ' sin gastar el turno' : ''}`;
    const tiempo = v.modo === 'permanente' ? '' : v.duracion ? ` durante ${v.duracion} turno${v.duracion === 1 ? '' : 's'}` : ' hasta el final del combate';
    const r = v.revelar || {};
    const revela = [r.vida && 'vida', r.atributos && 'atributos', r.acciones && 'acciones', r.pasivas && 'pasivas', r.estados && 'estados', r.ocultos && 'lo oculto'].filter(Boolean);
    const detalles = [
        `${activacion}${tiempo}.`,
        v.modo === 'permanente' ? '' : v.mantenimiento_fatiga !== undefined
            ? (v.mantenimiento_fatiga ? `Mantenerlo cuesta ${v.mantenimiento_fatiga} de Fatiga al inicio de cada turno.` : '')
            : (v.mantenimiento_ph ? `Mantenerlo cuesta ${v.mantenimiento_ph} PH al inicio de cada turno.` : ''),
        `Mirada: ${v.alcance ? `${v.alcance} casillas` : 'todo el tablero'}${v.atraviesa_muros ? ', atraviesa muros' : ''}${v.oscuridad ? `, ve en la oscuridad hasta ${v.oscuridad} casillas` : ''}.`,
        revela.length ? `Revela de los enemigos: ${revela.join(', ')}.` : '',
        v.puntos_debiles ? `Ve ${v.puntos_debiles.cantidad} punto${v.puntos_debiles.cantidad === 1 ? '' : 's'} débil${v.puntos_debiles.cantidad === 1 ? '' : 'es'} por enemigo (${v.puntos_debiles.cambia === 'ronda' ? 'cambian cada ronda' : 'fijos todo el combate'}); atacar desde esa dirección da ${describirRecompensa(v.puntos_debiles.recompensa)}.` : '',
        v.anticipar ? `Anticipa los golpes de quien ve: +${v.anticipar.armadura} de armadura.` : '',
        v.amenazas ? 'Muestra hasta dónde pueden llegar los enemigos en su turno.' : '',
        v.bonos && Object.keys(v.bonos).length ? `Mientras está abierto: ${Object.entries(v.bonos).map(([k, x]) => `${etiquetaClave(k)} ${x > 0 ? '+' : ''}${x}`).join(', ')}.` : '',
    ].filter(Boolean);
    return { resumen: `${v.nombre}: ${detalles.slice(0, 2).join(' ')}`, detalles };
}

return { ATRIBUTOS_VIDA, direccionAtaque, puntosDebiles, sumarRecompensas, describirRecompensa, NOMBRE_DIRECCION, VECTOR_DIRECCION };
})();
export function validarRequisitos(r) {
    if (r === undefined)
        return null;
    if (!r || typeof r !== 'object' || Array.isArray(r))
        return 'Requisitos inválidos.';
    if (r.habilidades !== undefined && (!Array.isArray(r.habilidades) || r.habilidades.length > 20 || r.habilidades.some(x => typeof x !== 'string' || !/^[0-9a-f-]{36}$/i.test(x))))
        return 'Selecciona habilidades previas válidas.';
    if (r.desbloqueo_automatico !== undefined && typeof r.desbloqueo_automatico !== 'boolean')
        return 'Desbloqueo automático inválido.';
    if (r.clanes !== undefined && (!Array.isArray(r.clanes) || r.clanes.length > 20 || r.clanes.some(x => typeof x !== 'string' || !/^[0-9a-f-]{36}$/i.test(x))))
        return 'Selecciona clanes válidos.';
    if (r.herencia !== undefined && typeof r.herencia !== 'boolean')
        return 'Herencia inválida.';
    if (r.herencia && !r.razas?.length && !r.clanes?.length)
        return 'Para heredarla, elige al menos un linaje (raza) o un clan.';
    if (r.nivel_minimo !== undefined && (!Number.isInteger(r.nivel_minimo) || r.nivel_minimo < 1 || r.nivel_minimo > 100))
        return 'El nivel requerido debe estar entre 1 y 100.';
    if (r.razas !== undefined && (!Array.isArray(r.razas) || r.razas.length > 50 || r.razas.some(x => typeof x !== 'string' || !x.trim() || x.length > 100)))
        return 'Selecciona razas válidas.';
    if (r.minimos !== undefined && (!r.minimos || typeof r.minimos !== 'object' || Array.isArray(r.minimos) || Object.keys(r.minimos).length > 50 || Object.entries(r.minimos).some(([k, v]) => !/^[a-z_][a-z0-9_]{0,63}$/.test(k) || typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1000000)))
        return 'Los mínimos deben ser atributos válidos y números de 0 a 1000000.';
    return null;
}
export function faltantesRequisitos(r, razas, stats, conocidas = []) {
    const error = validarRequisitos(r);
    if (error)
        return [error];
    if (!r)
        return [];
    const normal = (s) => s.trim().toLocaleLowerCase();
    const errores = [];
    if (r.habilidades?.some(id => !conocidas.includes(id)))
        errores.push('Debes conocer todas las habilidades previas requeridas.');
    if (r.nivel_minimo !== undefined && (stats.nivel ?? 1) < r.nivel_minimo)
        errores.push('Nivel requerido: ' + r.nivel_minimo);
    if (r.razas?.length && !r.razas.some(x => razas.map(normal).includes(normal(x))))
        errores.push('Raza requerida: ' + r.razas.join(' o '));
    for (const [k, min] of Object.entries(r.minimos || {}))
        if ((stats[k] || 0) < min)
            errores.push(`${k}: necesita ${min}, tiene ${stats[k] || 0}`);
    return errores;
}
function baseRequisitos(m) { return Object.fromEntries(Object.entries(m.stats).map(([k, v]) => [k, v - (m.configuracion.bonos_equipamiento?.[k] || 0)])); }
function requisitosFuente(m, f) { return faltantesRequisitos(f.requisitos_uso, [m.configuracion.raza || '', ...(m.configuracion.linaje_raza || [])], baseRequisitos(m), [...(m.configuracion.habilidades_conocidas || []), ...(m.configuracion.habilidades || []).map(h => h.forja_id || h.id || '')]); }
function ilustracionFuente(fuente) {
    const forja_id = fuente.forja_id || fuente.id;
    return forja_id || fuente.imagen_url ? { forja_id, imagen_url: fuente.imagen_url } : undefined;
}
/** Disparos de un ataque múltiple: cada dado es un ataque con su propia tirada para impactar (2–20). */
export function disparosRafaga(e) {
    return e.rafaga && e.efecto === "dano" ? e.cantidad : 0;
}
/** ¿Le queda algo por hacer con su acción? También durante una ráfaga a medias. */
export function accionDisponible(m) {
    return !m.accion_usada || (m.rafaga?.restantes || 0) > 0;
}
/** ¿Puede ejecutarse ahora una acción de este presupuesto? La principal sigue su regla de siempre; adicional y legendaria dependen de lo que quede de su propio presupuesto (antes o después de la principal). */
export function accionUsableAhora(presupuesto, m, restante) {
    const t = presupuesto || 'principal';
    return t === 'libre' ? !(m.rafaga?.restantes || 0) : t === 'principal' ? accionDisponible(m) && ((m.rafaga?.restantes || 0) > 0 || (restante?.principal ?? 1) > 0) : (restante?.[t] || 0) > 0;
}
/** Impedimentos compartidos por las ranuras del HUD y las acciones apuntadas en el tablero. */
export function bloqueoAccion(a, actor, turno, cupo, forzar = false, legendariaFuera = false) {
    if (!turno && !(legendariaFuera && a.presupuesto === 'legendaria'))
        return 'Espera a tu turno.';
    if (actor.rafaga?.restantes)
        return actor.rafaga.accion === a.id ? undefined : 'Termina la ráfaga antes de usar otra acción.';
    if (!accionUsableAhora(a.presupuesto, actor, cupo))
        return a.presupuesto === 'legendaria' ? 'Sin acciones legendarias.' : a.presupuesto === 'adicional' ? 'Sin acciones adicionales.' : 'Sin acciones principales.';
    if (a.bloqueada)
        return a.bloqueada;
    if (a.enfriamiento > 0)
        return `En recarga: ${a.enfriamiento} ${a.enfriamiento === 1 ? 'turno' : 'turnos'}.`;
    const ph = a.efecto.coste_ph || 0, fatiga = a.efecto.coste_fatiga || 0;
    if (actor.ph < ph)
        return `Necesitas ${ph} PH. Tienes ${actor.ph}.`;
    const puedeForzar = forzar && !a.regla && !a.invocacion && a.efecto.efecto !== 'invocar' && a.efecto.efecto !== 'transformacion' && !a.efecto.dimension && !a.efecto.manifestacion;
    if (fatiga > 0 && (actor.agotado || actor.stats && actor.fatiga + fatiga > (actor.stats.fatiga || 0)) && !puedeForzar)
        return 'Fatiga insuficiente.';
}
/** Atributos que suman acciones al turno (sobre 1 principal, 0 adicionales y 0 legendarias). Varias fuentes se suman en `estadisticas`. */
export const CLAVE_PRESUPUESTO = { principal: 'acciones_principal', adicional: 'acciones_adicional', legendaria: 'acciones_legendaria' };
/** Fuente sintética con las acciones propias del personaje (`configuracion.acciones_personaje`). */
export const FUENTE_PROPIAS = 'propias';
function nivelDeCopia(m, id) {
    const p = m.configuracion.progresion;
    const plantilla = id && p?.copias[id] ? p.catalogo[p.copias[id]] : undefined;
    const config = plantilla?.niveles_creacion;
    return config ? { plantilla, config, ...resolverNiveles(config, p?.avance?.[id]) } : undefined;
}
function efectosDeNivel(efectos, nivel) {
    if (!nivel)
        return efectos;
    // Las copias conservan sus efectos originales. Las nuevas acciones definidas para un nivel
    // también están disponibles para las copias creadas antes de configurar la progresión.
    const todos = new Map(efectos.map(e => [e.id, e]));
    for (const e of nivel.plantilla?.efectos || [])
        if (nivel.accionesConfiguradas.has(e.id) && !todos.has(e.id))
            todos.set(e.id, e);
    return [...todos.values()].filter(e => !nivel.accionesConfiguradas.has(e.id) || nivel.acciones.has(e.id));
}
function fuenteVisible(m, p) {
    const nivel = nivelDeCopia(m, p.id);
    return !nivel || nivel.nivel >= (nivel.config.visible_desde ?? 0);
}
function fuenteConNivel(m, p) {
    const nivel = nivelDeCopia(m, p.id);
    if (!nivel)
        return p;
    let efectos = efectosDeNivel(p.efectos || [], nivel);
    if (nivel.plantilla?.tipo_creacion === 'objeto') {
        const { dano = 0, dados_dano = 0, caras_dano = 0 } = nivel.stats;
        if (dano || dados_dano || caras_dano)
            efectos = efectos.map(e => e.efecto === 'dano' ? {
                ...e, modificador: (e.modificador || 0) + dano, cantidad: Math.max(0, Math.min(100, e.cantidad + Math.trunc(dados_dano))),
                caras: Math.max(2, Math.min(1000, e.caras + Math.trunc(caras_dano))),
            } : e);
    }
    return { ...p, efectos };
}
function fuentesActivasDeNivel(m) {
    if (!m.configuracion.progresion)
        return [];
    const fuentes = [...m.configuracion.habilidades || [], ...m.configuracion.pasivas || [], ...Object.values(equipoVisible(m))];
    return [...new Map(fuentes.filter(p => p.id && !requisitosFuente(m, p).length).map(p => [p.id, p])).values()];
}
function poderesOtorgados(m, campo) {
    const p = m.configuracion.progresion;
    if (!p)
        return [];
    const propios = new Set(m.configuracion[campo]?.map(f => f.forja_id || f.id) || []);
    const ids = new Set(fuentesActivasDeNivel(m).flatMap(f => nivelDeCopia(m, f.id)?.[campo] || []));
    return [...ids].filter(id => !propios.has(id)).flatMap(id => {
        const fuente = p.catalogo[id];
        if (!fuente)
            return [];
        const base = fuente.niveles_creacion ? resolverNiveles(fuente.niveles_creacion) : null;
        const efectos = (fuente.efectos || []).filter(e => !base?.accionesConfiguradas.has(e.id) || base.acciones.has(e.id));
        return [{ ...fuente, efectos }];
    });
}
function progresar(c, m, evento, id, fuenteImpacto) {
    const p = m.configuracion.progresion;
    if (!p || c.politica?.modo === 'entrenamiento' || c.fase === 'preparacion' || m.etapa_historica)
        return;
    const ids = id ? [id] : fuentesActivasDeNivel(m).map(f => f.id);
    for (const copia of ids) {
        const anterior = nivelDeCopia(m, copia);
        if (!anterior)
            continue;
        const config = anterior.config, premio = config.eventos?.find(p => p.evento === evento);
        if (config.eventos ? (!premio || c.politica?.modo !== 'oficial' || m.invocacion) : (config.evento !== evento))
            continue;
        if (premio && (anterior.nivel < (premio.nivel_minimo ?? 0) || (evento === 'recibir_dano' || evento === 'sobrevivir_impacto') &&
            (!fuenteImpacto || fuenteImpacto.id === m.id || fuenteImpacto.bando === m.bando || fuenteImpacto.invocacion || fuenteImpacto.neutral)))
            continue;
        const avances = p.avance ||= {};
        const avance = avances[copia] || { puntos: 0 };
        const metaMaxima = anterior.config.niveles.at(-1)?.meta || 0;
        if (avance.puntos >= metaMaxima)
            continue;
        const usos = avance.premios?.[evento] || 0, ganados = avance.ganados || 0;
        if (premio && usos >= premio.maximo)
            continue;
        const puntos = Math.min(metaMaxima - avance.puntos, premio?.puntos ?? 1, (config.tope_encuentro ?? Infinity) - ganados);
        if (puntos <= 0)
            continue;
        avances[copia] = { ...avance, puntos: avance.puntos + puntos, ganados: ganados + puntos,
            ...(premio ? { premios: { ...avance.premios, [evento]: usos + 1 } } : {}) };
        const siguiente = nivelDeCopia(m, copia);
        if (siguiente.nivel > anterior.nivel && siguiente.nivel >= (config.visible_desde ?? 0))
            log(c, `${m.nombre} · ${anterior.plantilla?.nombre} alcanza el nivel ${siguiente.nivel}.`);
    }
}
export function progresoCreaciones(m, gm = false) {
    const p = m.configuracion.progresion;
    if (!p)
        return [];
    return Object.keys(p.copias).flatMap(id => {
        const nivel = nivelDeCopia(m, id);
        if (!nivel?.plantilla || m.configuracion.consumidos?.includes(id) || !gm && nivel.nivel < (nivel.config.visible_desde ?? 0))
            return [];
        const elecciones = p.avance?.[id]?.elecciones;
        const slot = Object.keys(m.configuracion.equipamiento || {}).find(k => m.configuracion.equipamiento?.[k]?.id === id);
        return [{ id, nombre: nivel.plantilla.nombre, tipo: nivel.plantilla.tipo_creacion, nivel: nivel.nivel, slot,
                puntos: p.avance?.[id]?.puntos || 0, siguiente: nivel.siguiente, pendiente: nivel.pendiente?.evoluciones?.map(({ id, nombre }) => ({ id, nombre })),
                evoluciones: nivel.config.niveles.flatMap(n => n.evoluciones?.filter(r => r.id === elecciones?.[n.nivel]).map(r => r.nombre) || []) }];
    });
}
export function elegirEvolucionCreacion(c, actorId, copiaId, ramaId) {
    if (c.fase !== 'en_curso' || c.reaccion_pendiente || c.actual !== actorId)
        throw Error('Elige una evolución durante tu turno.');
    if (c.politica?.modo === 'entrenamiento')
        throw Error('Las evoluciones se eligen en encuentros oficiales.');
    return conMiembro(c, actorId, (n, m) => {
        const nivel = nivelDeCopia(m, copiaId);
        const rama = nivel?.pendiente?.evoluciones?.find(r => r.id === ramaId);
        if (!combatienteActivo(m) || m.etapa_historica || !nivel?.pendiente || !rama || m.configuracion.consumidos?.includes(copiaId))
            throw Error('Esa evolución ya no está disponible.');
        const avances = m.configuracion.progresion.avance ||= {};
        const previo = avances[copiaId] || { puntos: 0 };
        avances[copiaId] = { ...previo, elecciones: { ...previo.elecciones, [nivel.pendiente.nivel]: rama.id } };
        normalizar(m);
        log(n, `${m.nombre} · ${nivel.plantilla?.nombre} evoluciona a ${rama.nombre}.`);
    });
}
/** Habilidades del combatiente más sus acciones propias (primero), como una fuente más. */
export function habilidadesDe(m) {
    const propias = m.configuracion.acciones_personaje;
    return [...(Array.isArray(propias) && propias.length ? [{ id: FUENTE_PROPIAS, nombre: 'Acciones del personaje', stats: {}, efectos: propias }] : []),
        ...(m.configuracion.habilidades || []).filter(p => fuenteVisible(m, p)).map(p => fuenteConNivel(m, p)), ...poderesOtorgados(m, 'habilidades')];
}
export function presupuestoDeStats(s) {
    const extra = (t) => { const v = Math.floor(s[CLAVE_PRESUPUESTO[t]] || 0); return Number.isFinite(v) ? v : 0; };
    return { principal: Math.max(0, 1 + extra('principal')), adicional: Math.max(0, extra('adicional')), legendaria: Math.max(0, extra('legendaria')) };
}
/** Estimación para vistas que solo conocen las estadísticas (jugador): no sabe lo ya gastado en adicional/legendaria, y el motor rechaza lo que sobre. */
export function presupuestoEstimado(stats, accion_usada) {
    return { ...presupuestoDeStats(stats), principal: accion_usada ? 0 : 1 };
}
export function presupuestoDe(m) { return presupuestoDeStats(estadisticas(m)); }
/** Se recarga sola: lo gastado solo cuenta en el turno propio (`m.turnos`) o la ronda (`c.ronda`) en que se anotó. */
export function presupuestoRestante(c, m) {
    const p = presupuestoDe(m), g = m.gasto_acciones, turno = g?.turno === m.turnos, ronda = g?.ronda === c.ronda;
    return { principal: m.accion_usada ? 0 : Math.max(0, p.principal - (turno ? g.principal : 0)), adicional: Math.max(0, p.adicional - (turno ? g.adicional : 0)), legendaria: Math.max(0, p.legendaria - (ronda ? g.legendaria : 0)) };
}
export function tipoPresupuesto(e) {
    return e.presupuesto === 'adicional' || e.presupuesto === 'legendaria' ? e.presupuesto : 'principal';
}
/** Anota una acción gastada; lo de otro turno u otra ronda se descarta. */
function anotarGasto(c, m, tipo) {
    const g = m.gasto_acciones, turno = g?.turno === m.turnos, ronda = g?.ronda === c.ronda;
    m.gasto_acciones = { turno: m.turnos, principal: turno ? g.principal : 0, adicional: turno ? g.adicional : 0, ronda: c.ronda, legendaria: ronda ? g.legendaria : 0 };
    m.gasto_acciones[tipo]++;
}
/** Cierra una acción principal ya gastada (`accion_usada`): con más de una principal se anota y, si queda otra, se libera.
 *  Con una sola no anota nada (los datos antiguos no cambian). Sirve a cualquier camino que gaste la principal. */
function cerrarPrincipal(c, m) {
    if (!m.accion_usada || (m.rafaga?.restantes || 0) > 0 || presupuestoDe(m).principal <= 1)
        return;
    anotarGasto(c, m, 'principal');
    if (presupuestoRestante(c, { ...m, accion_usada: false }).principal > 0)
        m.accion_usada = false;
}
export function dadoSeguro(caras) {
    if (!Number.isInteger(caras) || caras < 2 || caras > 4294967296)
        throw Error("El dado requiere caras enteras entre 2 y 4294967296.");
    const a = new Uint32Array(1), limite = Math.floor(4294967296 / caras) * caras;
    do {
        crypto.getRandomValues(a);
    } while (a[0] >= limite);
    return (a[0] % caras) + 1;
}
const copia = (v) => JSON.parse(JSON.stringify(v));
export const nuevoCombate = () => ({
    politica: { modo: "oficial", automatico: true, limite_rondas: 0, exp_base: 0, exp_objetivo: 0, dificultad: 1, reparto: "replicar", premiar_retirados: false },
    fase: "preparacion",
    ronda: 1,
    actual: null,
    regla: "impacto",
    miembros: [],
    registro: [],
});
function log(c, t) {
    c.registro.unshift(t);
    c.registro = c.registro.slice(0, 300);
}
function equipoVisible(m) {
    const p = Object.fromEntries(Object.entries(m.configuracion.equipamiento || {}).filter(([, p]) => !requisitosFuente(m, p).length));
    if (m.arma) {
        delete p[m.arma.slot];
        if (m.arma.efecto.arma_slot === "dos_manos") {
            delete p.mano_der;
            delete p.mano_izq;
        }
    }
    return p;
}
function piezas(m) {
    return Object.fromEntries(Object.entries(equipoVisible(m)).map(([slot, p]) => [slot, fuenteConNivel(m, p)]));
}
function armado(m) {
    return (!!m.arma ||
        Object.values(piezas(m)).some((p) => p.efectos?.some((e) => e.efecto === "dano")));
}
/** La pasiva racial tiene prioridad sobre versiones equipadas con el mismo nombre.
 * Evita apilar Escamas de Dragon antiguas y raciales sin modificar las fichas existentes. */
function pasivasAplicables(m) {
    const concedidas = poderesOtorgados(m, 'pasivas').map(p => ({ ...p, reglas: p.reglas_pasivas || [], reglas_motor: p.reglas || [] }));
    const todas = [...m.configuracion.pasivas || [], ...concedidas].filter(p => !requisitosFuente(m, p).length);
    const raciales = todas.filter((p) => String(p.id || "").startsWith("raza:"));
    const otras = todas.filter((p) => !String(p.id || "").startsWith("raza:"));
    const vistas = new Set();
    return [...raciales, ...otras].filter((p) => {
        const nombre = (p.nombre || "").normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
        if (vistas.has(nombre))
            return false;
        vistas.add(nombre);
        return true;
    });
}
export function reglas(m) {
    const todas = [
        ...(m.configuracion.reglas_pasivas || []),
        ...pasivasAplicables(m).flatMap((p) => p.reglas || []),
        ...Object.values(piezas(m)).filter(p => !requisitosFuente(m, p).length).flatMap((p) => p.reglas_pasivas || []),
    ];
    return [...new Map(todas.map((r) => [JSON.stringify(r), r])).values()];
}
function cumple(m, r, e) {
    if (r.elemento && r.elemento !== "cualquiera" && r.elemento !== elementoDe(e))
        return false;
    return ((r.condicion === "ataque_magico" && !!e && (e.coste_ph > 0 || (r.id === "dragon_escamas_ipe" && e.naturaleza === "magica"))) ||
        (r.condicion === "ataque_natural" &&
            !!e &&
            e.coste_ph === 0 &&
            (e.naturaleza === "natural" || (e.coste_fatiga || 0) > 0)) ||
        (r.condicion === "ataque_elemental" &&
            !!e &&
            elementoDe(e) !== "ninguno") ||
        r.condicion === "siempre" ||
        (r.condicion === "vida_mitad" &&
            m.vida <= Math.max(1, m.stats.vida || m.stats.hp || 1) / 2) ||
        (r.condicion === "sin_arma" && !armado(m)));
}
export function estadisticas(m) {
    const s = { ...m.stats };
    if (m.transformacion) {
        const etapa = definicionEnCombate(m)?.etapas.find(e => e.id === m.transformacion?.etapa_id);
        for (const [k, v] of Object.entries(etapa?.bonos || {}))
            s[k] = (s[k] || 0) + v;
    }
    const excluidos = new Set(Object.entries(m.configuracion.equipamiento || {}).filter(([, p]) => requisitosFuente(m, p).length).map(([slot]) => slot));
    if (m.arma)
        for (const slot of m.arma.efecto.arma_slot === 'dos_manos' ? ['mano_der', 'mano_izq'] : [m.arma.slot])
            excluidos.add(slot);
    for (const slot of excluidos)
        for (const [k, v] of Object.entries(m.configuracion.equipamiento?.[slot]?.stats || {}))
            if (k in s && !['peso', 'durabilidad', 'dano', 'caras_dano', 'dados_dano', 'vida_objeto_actual'].includes(k))
                s[k] -= v;
    if (m.configuracion.progresion)
        for (const p of Object.values(equipoVisible(m))) {
            for (const [k, v] of Object.entries(nivelDeCopia(m, p.id)?.stats || {})) {
                if (!['peso', 'durabilidad', 'dano', 'caras_dano', 'dados_dano', 'vida_objeto_actual'].includes(k))
                    s[k] = (s[k] || 0) + v;
            }
        }
    let impactoMutacion = 0;
    for (const r of reglas(m))
        if (r.evento === "permanente" && cumple(m, r))
            for (const [k, v] of Object.entries(r.bonos)) {
                s[k] = (s[k] || 0) + v;
                if (r.id === 'kuro_sangre_mutada' && k === 'bono_impacto')
                    impactoMutacion = Math.max(impactoMutacion, v);
            }
    for (const e of m.estados)
        for (const [k, v] of Object.entries(e.bonos || {}))
            s[k] = (s[k] || 0) + v;
    for (const mod of m.motor?.modificadores || [])
        for (const cambio of mod.cambios) {
            // Sangre Mutada y Versatilidad comparten la precisión de adaptación humana.
            if (impactoMutacion && mod.clave === 'versatilidad_nata' && cambio.atributo === 'bono_impacto' && cambio.operacion === 'sumar' && cambio.valor > 0) {
                s.bono_impacto += Math.max(0, cambio.valor - impactoMutacion);
                continue;
            }
            const anterior = s[cambio.atributo] || 0;
            s[cambio.atributo] = cambio.operacion === 'sumar' ? anterior + cambio.valor : cambio.operacion === 'multiplicar' ? anterior * cambio.valor : cambio.valor;
        }
    return s;
}
export function maxVida(m) {
    const s = m.transformacion?.tipo === 'poder' && !m.transformacion.vida_maxima_alterada ? m.transformacion.stats_originales : estadisticas(m);
    return Math.max(m.merma_vida ? 0 : 1, (s.vida ?? s.hp ?? 1) - (m.merma_vida || 0));
}
/** Nunca permite gastar PH que excedan la capacidad real o un recurso inválido. */
export function phDisponibles(m) {
    const max = estadisticas(m).ph;
    if (typeof max !== 'number' || !Number.isFinite(max) || max <= 0 || typeof m.ph !== 'number' || !Number.isFinite(m.ph))
        return 0;
    return Math.max(0, Math.min(max, m.ph));
}
function normalizar(m) {
    const s = estadisticas(m);
    m.vida = Math.max(0, Math.min(m.vida, maxVida(m)));
    m.ph = phDisponibles(m);
    m.fatiga = Math.max(0, Math.min(m.fatiga, s.fatiga || 0));
}
export function agregar(c, f, bando, rng = dadoSeguro) {
    if (c.fase !== "preparacion")
        throw Error("Añade personajes durante la preparación.");
    if (f.configuracion.tipo_creacion !== "personaje")
        throw Error("Solo se admiten personajes.");
    const n = copia(c);
    if (n.miembros.some((m) => m.id === f.id))
        return n;
    const m = {
        ...f,
        stats: { ...f.stats, nivel: f.nivel ?? f.stats.nivel ?? 1 },
        nivel: f.nivel ?? f.stats.nivel ?? 1,
        bando,
        vida: f.stats.vida ?? f.stats.hp ?? 1,
        ph: 0,
        fatiga: 0,
        iniciativa: 0,
        dado_iniciativa: 0,
        turnos: 0,
        accion_usada: false,
        cooldowns: {},
        estados: [],
    };
    for (const [k, v] of Object.entries(m.configuracion.bonos_equipamiento || {}))
        if (!(k in m.stats))
            m.stats[k] = v;
    m.vida = f.vida_actual == null ? maxVida(m) : Math.max(0, Math.min(maxVida(m), f.vida_actual));
    m.ph = f.ph_actual == null ? Math.max(0, estadisticas(m).ph || 0) : Math.max(0, Math.min(estadisticas(m).ph || 0, f.ph_actual));
    m.fatiga = Math.max(0, f.fatiga_actual ?? 0);
    m.corrupto = !!m.stats.corrupto;
    m.grupo_cercania = "";
    m.dado_iniciativa = rng(20, "Iniciativa");
    m.iniciativa = m.dado_iniciativa + (estadisticas(m).iniciativa || 0);
    m.configuracion.reserva ||= [...new Map(Object.values(m.configuracion.equipamiento || {}).filter(p => p.id).map(p => [p.id, p])).values()];
    for (const p of Object.values(m.configuracion.equipamiento || {})) {
        const faltan = requisitosFuente(m, p);
        if (faltan.length)
            throw Error(`${p.nombre}: ${faltan.join('; ')}`);
    }
    n.miembros.push(m);
    activarEquipo(n, m, rng);
    log(n, `${m.nombre} → ${bando}. Iniciativa ${m.dado_iniciativa} + ${estadisticas(m).iniciativa || 0} = ${m.iniciativa}. Vida ${m.vida}, ARM ${estadisticas(m).armadura || 0}.`);
    return n;
}
/** Incorporate a prepared party as one change; existing members never reroll initiative. */
export function agregarParty(c, fuentes, bando, rng = dadoSeguro) {
    if (c.fase !== 'preparacion')
        throw Error('Añade la party antes de iniciar el combate.');
    if (!fuentes.length)
        throw Error('La party no tiene integrantes disponibles.');
    const vistos = new Set();
    const nuevos = fuentes.filter(f => {
        if (!f.personaje_id || vistos.has(f.personaje_id))
            throw Error('La party contiene un personaje repetido o inválido.');
        vistos.add(f.personaje_id);
        const actual = c.miembros.find(m => m.personaje_id === f.personaje_id);
        if (actual && actual.bando !== bando)
            throw Error(`${f.nombre} ya está en otro bando del encuentro.`);
        if (f.requiere_configuracion || !(f.stats.vida > 0 || f.stats.hp > 0))
            throw Error(`Configura la vida de ${f.nombre} en su ficha antes de añadir la party.`);
        return !actual;
    });
    if (c.miembros.length + nuevos.length > 100)
        throw Error('La party completa excede el máximo de cien participantes.');
    let next = c;
    for (const f of nuevos)
        next = agregar(next, copia({ ...f, nivel: f.nivel ?? f.stats.nivel ?? 1 }), bando, rng);
    return next;
}
function orden(c) {
    return c.miembros
        .map((m, i) => ({ m, i }))
        .sort((a, b) => b.m.iniciativa - a.m.iniciativa || a.i - b.i)
        .map((v) => v.m);
}
export function elementoDe(e) {
    if (e?.elemento)
        return e.elemento;
    const t = (e?.tipo_dano || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    if (t === "fuego")
        return "fuego";
    if (t === "agua")
        return "agua";
    if (["electrico", "electricidad"].includes(t))
        return "electricidad";
    if (["hielo", "frio"].includes(t))
        return "hielo";
    if (["luz sagrada", "luz_sagrada"].includes(t))
        return "luz_sagrada";
    return "ninguno";
}
function dados(c, n, caras, rng, nombre, motivo = "Efecto") {
    const vs = Array.from({ length: n }, () => rng(caras, motivo));
    const total = vs.reduce((a, b) => a + b, 0);
    if (n)
        log(c, `${nombre}: ${n}d${caras} [${vs.join(", ")}] = ${total}.`);
    return total;
}
export function salvacion(c, m, cd = 12, atributo = "salvacion", rng = dadoSeguro) {
    // «voluntad» no es una estadística: los datos antiguos que la usaban tiran con la salvación.
    if (atributo === "voluntad")
        atributo = "salvacion";
    const d = rng(20, "Salvación"), bono = estadisticas(m)[atributo] || 0;
    let exito = d + bono >= cd;
    log(c, `${m.nombre}: salvación d20 (${d}) + ${atributo === "salvacion" ? "bono de salvación" : atributo.replace(/_/g, " ")} (${bono}) = ${d + bono}, CD ${cd}: ${exito ? "superada" : "fallida"}.`);
    if (!exito && c.fase === "en_curso")
        for (const r of evaluarReacciones(c, m, "tras_fallar_prueba")) {
            if (!ofrecer(c, m, r, rng, "tras_fallar_prueba"))
                continue;
            const d2 = rng(20, "Repetición de salvación");
            exito = d2 + bono >= cd;
            log(c, `${m.nombre} repite la salvación: d20 (${d2}) + ${atributo} (${bono}) = ${d2 + bono}, CD ${cd}: ${exito ? "superada" : "fallida"}.`);
            break;
        }
    return exito;
}
function tiene(m, tipo) {
    return m.estados.some((e) => (e.tipo || e.id) === tipo);
}
function quitarEstado(m, tipo) {
    m.estados = m.estados.filter((e) => (e.tipo || e.id) !== tipo || !!e.foco);
}
/** Inmunidades vigentes: personaje, habilidades (incluidas las heredadas por linaje), pasivas, estados activos y
 * equipo equipado. Al desequipar, el objeto deja de estar en `piezas` y su inmunidad desaparece sola. */
export function inmunidadesDe(m) {
    const r = [];
    const sumar = (l, origen) => { for (const i of l || [])
        r.push({ ...i, origen: i.origen || origen }); };
    sumar(m.configuracion.inmunidades, m.nombre);
    for (const h of habilidadesDe(m).filter(h => !requisitosFuente(m, h).length))
        for (const e of h.efectos || [])
            sumar(e.inmunidades, h.nombre);
    for (const p of Object.values(piezas(m)))
        for (const e of p.efectos || [])
            sumar(e.inmunidades, p.nombre);
    for (const p of m.configuracion.pasivas || [])
        sumar(p.inmunidades, p.nombre);
    for (const e of m.estados)
        for (const p of primitivas(definicionDe(e), 'inmunidad'))
            sumar(p.inmunidades, e.nombre);
    return r;
}
const NATURALEZA_DANO = { magica: ['magica', 'magico'], fisica: ['fisica', 'fisico'], natural: ['natural'] };
/** Tipos de daño que una inmunidad puede reconocer: elemento, tipo de daño y naturaleza. */
export function candidatoDano(e, elemento) {
    const nat = e.naturaleza && e.naturaleza !== 'automatica' ? e.naturaleza : (e.coste_ph || 0) > 0 ? 'magica' : 'fisica';
    const tipos = [elemento || elementoDe(e), norm(e.tipo_dano || ''), ...(NATURALEZA_DANO[nat] || [])].filter(t => t && t !== 'ninguno');
    return { clase: 'dano', tipos, categoria: e.categoria, subcategoria: e.subcategoria };
}
/** Comprueba la inmunidad a un estado ANTES de la salvación (inmunidad completa: no hay tirada). */
function puedeAplicar(c, t, id, def, e) {
    const d = def || definicionBase(id);
    const r = comprobarInmunidad(inmunidadesDe(t), { clase: 'estado', estado: d?.id || id, categoria: e?.categoria || d?.categoria, subcategoria: e?.subcategoria || d?.subcategoria, origen: d?.origen }, e?.ignora);
    if (r.bloqueado) {
        log(c, `${t.nombre}: ${r.motivo}; no sufre ${d?.nombre || id}.`);
        return 'no';
    }
    return r.resistido ? 'resiste' : 'si';
}
/** Aplica un estado del catálogo (o una definición) con sus bonos, si la inmunidad lo permite. */
function aplicarDefinicion(c, t, d, fuente, duracion, extras = {}, e) {
    const permiso = puedeAplicar(c, t, d.id, d, e);
    if (permiso === 'no')
        return false;
    let turnos = turnosIniciales(d, duracion);
    if (permiso === 'resiste' && turnos > 1 && !extras.foco) {
        turnos = Math.max(1, Math.floor(turnos / 2));
        log(c, `${t.nombre} resiste ${d.nombre}: dura ${turnos} turno(s).`);
    }
    estado(t, d.id, d.nombre, turnos, bonosDefinicion(d), { ...(definicionBase(d.id) === d ? {} : { def: d }), ...(fuente ? { fuente } : {}), ...(d.duracion.tipo === 'hasta_su_turno' ? { inicio: true } : {}), ...extras });
    encolarEstado(c, t, d);
    return true;
}
function estado(m, tipo, nombre, duracion = 0, bonos = {}, extras = {}) {
    const existente = m.estados.find((e) => (e.tipo || e.id) === tipo);
    if (existente) {
        existente.restantes = existente.restantes === 0 || duracion === 0 ? 0 : Math.max(existente.restantes, duracion);
        existente.creado = m.turnos;
        for (const [k, v] of Object.entries(bonos))
            if (Math.abs(v) > Math.abs(existente.bonos[k] || 0))
                existente.bonos[k] = v;
        if ((extras.cantidad || 0) * (extras.caras || 0) >
            (existente.cantidad || 0) * (existente.caras || 0))
            Object.assign(existente, extras);
        return;
    }
    m.estados.push({
        id: tipo,
        tipo,
        nombre,
        restantes: duracion,
        creado: m.turnos,
        bonos,
        ...extras,
    });
}
function curarCombatiente(m, cantidad) {
    if (situacionCombatiente(m) === 'muerto')
        return;
    m.vida = Math.min(maxVida(m), m.vida + Math.max(0, cantidad));
    if (m.vida > 0 && m.situacion === 'inconsciente')
        m.situacion = 'activo';
}
function recuperar(m, r) {
    curarCombatiente(m, r.curacion);
    m.ph += r.recuperar_ph;
    if (!m.agotado)
        m.fatiga -= r.reducir_fatiga;
    normalizar(m);
}
function reactivas(m, e, evento) {
    return reglas(m).filter((r) => r.evento === evento && cumple(m, r, e));
}
function activarReglas(c, a, t, rs, rng) {
    for (const r of rs) {
        log(c, `${t.nombre}: ${r.nombre} (${r.evento}).`);
        encolarActivacion(c, r.animacion, t);
        recuperar(t, r);
        progresoReglaPasiva(c, t, r, 'activar_regla');
        if (a.id !== t.id && (r.represalia_dados || 0) > 0) {
            const v = dados(c, r.represalia_dados, r.represalia_caras || 6, rng, "Represalia " + r.nombre);
            Object.assign(a, danarTransformado(a, v).actor);
            log(c, `${a.nombre} sufre ${v} por represalia, sin encadenar otras represalias.`);
        }
    }
}
export function reaccionDe(e) { return e.reaccion; }
/** Efectos del combatiente con las defensas antiguas normalizadas a `reaccion` (sin escribir en el estado). */
function progresoReglaPasiva(c, m, r, evento) {
    if (!m.configuracion.progresion)
        return;
    for (const p of pasivasAplicables(m))
        if (p.reglas.includes(r))
            progresar(c, m, evento, p.id);
    for (const p of Object.values(piezas(m)))
        if (p.reglas_pasivas?.includes(r))
            progresar(c, m, evento, p.id);
}
function accionesDePasivas(m) {
    return pasivasAplicables(m).flatMap(p => {
        const nivel = nivelDeCopia(m, p.id);
        const efectos = efectosDeNivel(p.efectos || nivel?.plantilla?.efectos || [], nivel);
        return efectos.length ? [{ id: p.id, nombre: p.nombre, stats: {}, efectos }] : [];
    });
}
function efectosConReaccion(m) {
    // Las piezas equipadas aportan sus reacciones (antes solo las copias con niveles).
    const fuentes = [...habilidadesDe(m), ...Object.values(piezas(m)).filter(p => !!nivelDeCopia(m, p.id) || (p.efectos || []).some(e => !!e.reaccion && e.remoto?.emisor !== 'manifestacion')).map(p => nivelDeCopia(m, p.id) ? p : { ...p, efectos: (p.efectos || []).filter(e => !!e.reaccion && e.remoto?.emisor !== 'manifestacion') }), ...accionesDePasivas(m)];
    const ids = m.configuracion.progresion?.copias;
    return fuentes.flatMap(h => (h.efectos || []).filter(e => cumpleFase(m, e.requisito_forma)).map(e => normalizarReaccion(h.id && ids?.[h.id] ? { ...e, id: `nivel/${h.id}/${e.id}` } : e)));
}
const copiaReaccion = (e) => e.id.startsWith('nivel/') ? e.id.split('/')[1] : undefined;
/** Coste, usos y enfriamiento: null si ahora no se puede ofrecer. */
/** Forma en la que la acción no cuesta PH (los datos antiguos de Kion usaban `ley_limitless`). */
export const formaGratis = (e) => e.gratis_en_forma || (e.ley_limitless ? 'limitless' : undefined);
const enFormaGratis = (m, e) => { const f = formaGratis(e); return !!f && m.transformacion?.definicion_id === f; };
/** Grupo de la barra de combate en que aparece la acción (los datos antiguos de Kion usaban `axioma`). */
export const grupoBarra = (e) => e.grupo_barra?.trim() || (e.axioma ? 'Axioma' : undefined);
function disponibilidad(c, t, p, r) {
    if (!permiteReacciones(t.estados.map(definicionDe)))
        return null;
    const coste = enFormaGratis(t, p) ? 0 : (r.coste ?? p.coste_ph ?? 0);
    const fatiga = p.coste_fatiga || 0;
    if (fatiga && (t.agotado || t.fatiga + fatiga > (estadisticas(t).fatiga || 0)))
        return null;
    if (phDisponibles(pagadorDe(c, t)) < coste || (r.una_por_ronda && t.rondas_reacciones?.[p.id] === c.ronda))
        return null;
    const u = t.usos_reaccion?.[p.id];
    if (r.enfriamiento && u && c.ronda <= u.ultima + r.enfriamiento)
        return null;
    let restantes = null;
    if (r.usos && r.usos.tipo !== 'ilimitado') {
        const usados = r.usos.tipo === 'encuentro' ? (u?.encuentro || 0) : (u && u.ronda === c.ronda ? u.en_ronda : 0);
        restantes = (r.usos.maximo || 1) - usados;
        if (restantes <= 0)
            return null;
    }
    return { p, r, coste, restantes };
}
/** Pregunta al dueño (rng.consultarReaccion) y, si la usa, paga PH y anota el uso. */
function ofrecer(c, t, d, rng, disparador, anotar = true) {
    if (rng.consultarReaccion && !rng.consultarReaccion({ defensor: t.id, nombre: t.nombre, reaccion: d.p.nombre, efecto: d.p.id, coste: d.coste, disparador, usos_restantes: d.restantes, enfriamiento: d.r.enfriamiento || 0, linea: lineaCosteReaccion({ ...d.r, coste: d.coste }, 0, d.restantes) }))
        return false;
    if (d.r.una_por_ronda)
        t.rondas_reacciones = { ...t.rondas_reacciones, [d.p.id]: c.ronda };
    if (d.r.usos || d.r.enfriamiento) {
        const u = t.usos_reaccion?.[d.p.id];
        t.usos_reaccion = { ...t.usos_reaccion, [d.p.id]: { encuentro: (u?.encuentro || 0) + 1, ronda: c.ronda, en_ronda: (u && u.ronda === c.ronda ? u.en_ronda : 0) + 1, ultima: c.ronda } };
    }
    const pagador = pagadorDe(c, t);
    pagador.ph = phDisponibles(pagador) - d.coste;
    if (d.p.coste_fatiga) {
        t.fatiga += d.p.coste_fatiga;
        t.uso_fatiga = true;
        if (t.fatiga >= (estadisticas(t).fatiga || 0))
            t.agotado = true;
    }
    const copia = copiaReaccion(d.p);
    if (copia)
        progresar(c, t, 'reaccion', copia);
    if (anotar)
        log(c, t.nombre + ' activa ' + d.p.nombre + ' (' + d.coste + ' PH).');
    return true;
}
/** Reacciones que el disparador ofrece ahora al dueño, por prioridad. `cerca`: a quién mide el alcance. */
export function evaluarReacciones(c, dueno, disparador, contexto = {}) {
    if (!combatienteActivo(dueno))
        return [];
    const forma = dueno.transformacion?.definicion_id, e = contexto.efecto;
    const magico = !!e && (e.naturaleza === 'magica' || e.coste_ph > 0);
    const pos = contexto.cerca && CON_ALCANCE.includes(disparador) ? posicionesTablero(c) : null;
    return efectosConReaccion(dueno).map((p, i) => ({ p, r: p.reaccion, i }))
        .filter((x) => !!x.r && disparadorDe(x.r) === disparador)
        .filter(({ r }) => (!r.naturaleza || !e || (r.naturaleza === 'magica') === magico) && (!r.forma || forma === r.forma) && (!r.sin_forma || forma !== r.sin_forma))
        .filter(({ r }) => !pos || !contexto.cerca || (!!pos[dueno.id] && !!pos[contexto.cerca.id] && distanciaAtaque(dueno, pos[dueno.id], contexto.cerca, pos[contexto.cerca.id]) <= (r.alcance || 1)))
        .sort((x, y) => (y.r.prioridad || 0) - (x.r.prioridad || 0) || x.i - y.i)
        .map(x => disponibilidad(c, dueno, x.p, x.r)).filter((d) => !!d);
}
function conMiembro(c, id, fn) {
    return registrar(c, () => { const n = copia(c), m = n.miembros.find(x => x.id === id); if (!m)
        throw Error('Combatiente no encontrado.'); fn(n, m); return n; });
}
/** Tomar el artefacto: salvación; si falla, la voz queda pendiente hasta que el GM la elija. */
/** Sin nadie a quien preguntar, las reacciones del jugador no se gastan solas: se rechazan. */
const sinPreguntar = (rng) => rng.consultarReaccion ? rng : Object.assign((caras, motivo) => rng(caras, motivo), { consultarReaccion: () => false });
export function tomarArtefacto(c, id, config, rng = dadoSeguro) {
    return conMiembro(c, id, (n, m) => {
        if (puedeAplicar(n, m, 'voz_artefacto', { id: 'voz_artefacto', nombre: 'la voz del artefacto', categoria: 'mental', subcategoria: 'posesion', duracion: { tipo: 'combate' }, efectos: [] }) === 'no')
            return;
        if (salvacion(n, m, config.cd, config.atributo, sinPreguntar(rng))) {
            log(n, `${m.nombre} empuña el artefacto y acalla su voz.`);
            return;
        }
        m.voz_artefacto = { estado: 'pendiente' };
        m.voz_config = copia(config);
        log(n, `${m.nombre} empuña el artefacto: una voz se abre paso en su mente.`);
    });
}
export function asignarVoz(c, id, vozId) {
    return conMiembro(c, id, (n, m) => {
        if (!m.voz_config)
            throw Error('Este combatiente no oye ninguna voz.');
        m.voz_artefacto = activarVoz(m.voz_config, vozId);
        log(n, `La voz habla a ${m.nombre}: «${m.voz_artefacto.estado === 'activa' ? m.voz_artefacto.texto : ''}»`);
    });
}
export function responderVoz(c, id, respuesta) {
    return conMiembro(c, id, (n, m) => {
        const v = m.voz_artefacto;
        if (v?.estado !== 'activa' || v.tipo !== 'pregunta')
            throw Error('No hay ninguna pregunta que responder.');
        if (v.respuesta)
            throw Error('Ya respondiste a la voz.');
        const r = String(respuesta || '').trim();
        if (v.opciones?.length ? !v.opciones.some(o => o.trim() === r) : !r || r.length > 200)
            throw Error('Elige una de las opciones de la voz.');
        m.voz_artefacto = { ...v, respuesta: r };
        log(n, `${m.nombre} responde a la voz: «${r}».`);
    });
}
/** Contra una negativa, el portador puede repetir la prueba una vez por encuentro. */
export function resistirVoz(c, id, rng = dadoSeguro) {
    return conMiembro(c, id, (n, m) => {
        const v = m.voz_artefacto;
        if (v?.estado !== 'activa' || v.tipo !== 'negativa')
            throw Error('Solo se resiste una negativa de la voz.');
        if (m.voz_resistida)
            throw Error('Ya repetiste la prueba: solo una vez por encuentro.');
        m.voz_resistida = true;
        const cfg = m.voz_config;
        if (salvacion(n, m, cfg?.cd ?? 14, cfg?.atributo ?? 'salvacion', sinPreguntar(rng))) {
            delete m.voz_artefacto;
            log(n, `${m.nombre} se impone a la voz.`);
        }
        else
            log(n, `La voz sigue negándole a ${m.nombre} su habilidad.`);
    });
}
/** Estado Dominado: el GM decide por el combatiente; el jugador no puede actuar. */
export function dominar(c, id, activo) {
    return conMiembro(c, id, (n, m) => {
        m.estados = m.estados.filter(e => e.tipo !== 'dominado');
        if (activo && puedeAplicar(n, m, 'dominado') === 'no')
            return;
        if (activo)
            m.estados.push({ id: 'dominado', tipo: 'dominado', nombre: 'Dominado', restantes: 0, creado: m.turnos, bonos: {} });
        log(n, activo ? `${m.nombre} queda dominado: el GM decide sus actos.` : `${m.nombre} recupera el control.`);
    });
}
/** El GM lanza el espejo mental sobre un combatiente. */
export function lanzarEspejo(c, id, opciones) {
    return conMiembro(c, id, (n, m) => { if (puedeAplicar(n, m, 'espejo_mental', { id: 'espejo_mental', nombre: 'Espejo mental', categoria: 'mental', subcategoria: 'ilusion', duracion: { tipo: 'combate' }, efectos: [] }) === 'no')
        return; m.espejo_mental = { ...copia(opciones), aviso: true }; log(n, `${m.nombre}: su mente se nubla (espejo mental).`); });
}
export function quitarEspejo(c, id) {
    return conMiembro(c, id, (n, m) => { delete m.espejo_mental; log(n, `${m.nombre}: el GM disipa el espejo mental.`); });
}
/** Primitiva «Cesión de control»: quién decide los actos del afectado (null: su jugador). */
export function controlDe(m) {
    for (const s of m.estados) {
        const p = primitivas(definicionDe(s), 'cesion_control')[0];
        if (p)
            return { controlador: p.controlador === 'fuente' && s.fuente ? 'fuente' : 'gm', fuente: s.fuente, estado: s.nombre };
    }
    return null;
}
export const estaDominado = (m) => !!controlDe(m);
/** Combatientes que `controlador` dirige ahora (control mental de un rival). */
export const controladosPor = (c, controlador) => c.miembros.filter(m => { const k = controlDe(m); return k?.controlador === 'fuente' && k.fuente === controlador && combatienteActivo(m); });
/** El GM corta cualquier cesión de control en cualquier momento. */
export function cortarControl(c, id) {
    return conMiembro(c, id, (n, m) => {
        const antes = m.estados.length;
        m.estados = m.estados.filter(s => !primitivas(definicionDe(s), 'cesion_control').length);
        log(n, antes !== m.estados.length ? `El GM corta el control sobre ${m.nombre}: recupera su voluntad.` : `${m.nombre} no estaba controlado.`);
    });
}
/** El GM decide las reacciones de enemigos, NPC sin jugador, dominados y poseídos. */
export const reaccionLaDecideGM = (m) => m.bando === 'enemigo' || !m.personaje_id || !!controlDe(m) || !!m.transformacion?.descontrolada;
/** Reacciones del combatiente para su ficha: frase de coste con usos restantes y si ahora podría usarse. */
export function reaccionesDe(c, m) {
    return efectosConReaccion(m).filter((p) => !!p.reaccion).map(p => {
        const r = p.reaccion, u = m.usos_reaccion?.[p.id];
        const restantes = r.usos && r.usos.tipo !== 'ilimitado' ? Math.max(0, (r.usos.maximo || 1) - (r.usos.tipo === 'encuentro' ? (u?.encuentro || 0) : (u && u.ronda === c.ronda ? u.en_ronda : 0))) : null;
        const coste = enFormaGratis(m, p) ? 0 : (r.coste ?? p.coste_ph ?? 0);
        return { id: p.id, nombre: p.nombre, disparador: disparadorDe(r), linea: lineaCosteReaccion({ ...r, coste }, 0, restantes), lista: !!disponibilidad(c, m, p, r) };
    });
}
function contraatacar(c, dueno, victima, ca, rng, nombre) {
    const v = Math.max(0, dados(c, ca.cantidad, ca.caras, rng, nombre) + (ca.modificador || 0));
    Object.assign(victima, danarTransformado(victima, v).actor);
    log(c, `${victima.nombre} sufre ${v} por ${nombre} de ${dueno.nombre}, sin encadenar reacciones.`);
}
/** Resuelve la parte principal de una reacción ya pagada (disparadores distintos de recibir el golpe). */
function resolverPrincipal(c, dueno, d, rng, ctx) {
    const pr = d.r.principal;
    if (!pr)
        return false;
    if (pr.salvacion && !salvacion(c, dueno, pr.salvacion.cd, pr.salvacion.atributo, rng))
        return false;
    if (pr.contraatacar && ctx.victima && ctx.victima.vida > 0)
        contraatacar(c, dueno, ctx.victima, pr.contraatacar, rng, d.p.nombre);
    const copia = copiaReaccion(d.p);
    if (pr.reducir && ctx.protegido)
        (ctx.protegido.reduccion_reaccion ||= []).push({ ...pr.reducir,
            ...(copia && ctx.protegido.id === dueno.id ? { progreso: { actor: dueno.id, copia } } : {}) });
    if (pr.animacion)
        dueno.ultima_defensa = { id: crypto.randomUUID(), animacion: pr.animacion };
    return true;
}
/** Ofrece el disparador a cada candidato y resuelve las que acepta. */
function dispararReacciones(c, candidatos, disparador, rng, ctx) {
    for (const dueno of candidatos)
        for (const previa of evaluarReacciones(c, dueno, disparador, ctx).filter(x => !x.r.principal?.intercambiar)) {
            if (ctx.hasta?.())
                return;
            // Otra reacción aceptada antes pudo gastar los PH o los usos: se vuelve a comprobar.
            const d = disponibilidad(c, dueno, previa.p, previa.r);
            if (d && ofrecer(c, dueno, d, rng, disparador))
                resolverPrincipal(c, dueno, d, rng, { victima: ctx.victima, protegido: ctx.protegido?.(dueno) });
        }
}
function recibir(c, a, t, e, total, rs, rng) {
    if (total > 0 && !e.componentes?.length) {
        const inm = comprobarInmunidad(inmunidadesDe(t), candidatoDano(e), e.ignora);
        if (inm.bloqueado) {
            log(c, `${t.nombre}: ${inm.motivo}; no recibe daño.`);
            total = 0;
        }
        else if (inm.resistido) {
            const antes = total;
            total = Math.floor(total / 2);
            log(c, `${t.nombre}: ${inm.motivo} (${antes} → ${total}).`);
        }
    }
    const alDano = reactivas(t, e, "recibir_dano");
    const reduccion = Math.max(0, ...[...rs, ...alDano].map((r) => r.reduccion_pct || 0));
    if (reduccion) {
        const antes = total;
        total = Math.floor(total * (1 - reduccion / 100));
        if (total < antes) {
            const aplicada = [...rs, ...alDano].find(r => r.reduccion_pct === reduccion);
            if (aplicada)
                progresoReglaPasiva(c, t, aplicada, 'proteger');
        }
        log(c, `${t.nombre}: reducción ${reduccion}% (${antes} → ${total}); no se acumulan porcentajes.`);
    }
    if (t.reduccion_reaccion?.length) {
        for (const r of t.reduccion_reaccion) {
            const antes = total;
            total -= r.modo === 'todo' ? total : r.modo === 'mitad' ? total - Math.floor(total / 2) : Math.min(total, r.valor || 0);
            log(c, `${t.nombre}: su reacción frena el golpe (${antes} → ${total}).`);
            if (total < antes && r.progreso?.actor === t.id)
                progresar(c, t, 'proteger', r.progreso.copia);
        }
        delete t.reduccion_reaccion;
    }
    const reacciones = efectosConReaccion(t).map(p => ({ p, r: reaccionDe(p) })).filter((x) => !!x.r && disparadorDe(x.r) === 'despues_ser_atacado');
    if (total > 0 && a.id !== t.id && reacciones.length) {
        const forma = t.transformacion?.definicion_id;
        const magico = e.naturaleza === 'magica' || e.coste_ph > 0;
        const aplica = (r) => (!r.naturaleza || (r.naturaleza === 'magica') === magico) && (!r.forma || forma === r.forma) && (!r.sin_forma || forma !== r.sin_forma);
        const pagar = (p, r) => { const d = disponibilidad(c, t, p, r); return !!d && ofrecer(c, t, d, rng, 'despues_ser_atacado'); };
        const resolver = (res, cantidad, nombre) => {
            if (res.contraatacar && a.vida > 0)
                contraatacar(c, t, a, res.contraatacar, rng, nombre);
            if (res.reservar) {
                const { recurso, proporcion, maximo } = res.reservar, saldo = t.recursos_especiales?.[recurso] || 0;
                t.recursos_especiales = { ...t.recursos_especiales, [recurso]: Math.min(maximo, saldo + Math.floor(cantidad * proporcion)) };
            }
            if (res.devolver)
                Object.assign(a, danarTransformado(a, res.devolver.maximo === undefined ? cantidad : Math.min(cantidad, res.devolver.maximo)).actor);
        };
        // Principales por prioridad (estable): la primera que se paga resuelve el golpe, aunque falle su salvación.
        const principales = reacciones.map((x, i) => ({ ...x, i })).filter(x => x.r.principal?.reducir && !x.r.esquiva_opuesta && aplica(x.r)).sort((x, y) => (y.r.prioridad || 0) - (x.r.prioridad || 0) || x.i - y.i);
        for (const x of principales) {
            const pr = x.r.principal, reducir = pr.reducir;
            if (!pagar(x.p, x.r))
                continue;
            if (!pr.salvacion || salvacion(c, t, pr.salvacion.cd, pr.salvacion.atributo, rng)) {
                const detenido = reducir.modo === 'todo' ? total : reducir.modo === 'mitad' ? total - Math.floor(total / 2) : Math.min(total, reducir.valor || 0);
                total -= detenido;
                const copia = copiaReaccion(x.p);
                if (detenido && copia)
                    progresar(c, t, 'proteger', copia);
                resolver(pr, detenido, x.p.nombre);
                if (pr.permite_seguimiento) {
                    const sig = reacciones.find(y => y !== x && y.r.seguimiento && aplica(y.r));
                    if (sig && pagar(sig.p, sig.r))
                        resolver(sig.r.seguimiento, detenido, sig.p.nombre);
                }
                if (pr.animacion)
                    t.ultima_defensa = { id: crypto.randomUUID(), animacion: pr.animacion };
            }
            break;
        }
    }
    const perdido = Math.min(t.vida, Math.max(0, total));
    const resultadoDano = danarTransformado(t, perdido);
    if (resultadoDano.forma_rota)
        guardarVidaForma(t, 0);
    Object.assign(t, resultadoDano.actor);
    comprobarUmbralEtapa(c, t);
    if (resultadoDano.forma_rota)
        log(c, `${t.nombre}: su forma se rompe y recupera su vida anterior.`);
    const cayo = perdido > 0 && resultadoDano.muerto;
    log(c, `${t.nombre} recibe ${perdido} daño; vida ${t.vida}.`);
    if (perdido > 0)
        for (const s of [...t.estados])
            if (definicionDe(s)?.despertar?.recibir_dano) {
                quitarEstado(t, s.tipo || s.id);
                log(c, `${t.nombre} despierta: termina ${s.nombre}.`);
            }
    if (perdido > 0) {
        activarReglas(c, a, t, alDano, rng);
        emitirMotor(c, 'recibir_dano', t, a, t, rng, e, perdido);
        if (a.id !== t.id)
            emitirMotor(c, 'causar_dano', a, a, t, rng, e, perdido);
        eventoRecurso(c, t, 'recibir_dano');
        if (a.id !== t.id)
            eventoRecurso(c, a, 'causar_dano');
        if (cayo && t.vida <= 0) {
            if (a.id !== t.id)
                dispararReacciones(c, c.miembros.filter(w => w.id !== t.id && w.id !== a.id && w.bando === t.bando), "aliado_cae", rng, { cerca: t, victima: a, hasta: () => a.vida <= 0 });
            emitirMotor(c, 'morir', t, a, t, rng, e, perdido);
            if (a.id !== t.id && a.bando !== t.bando)
                emitirMotor(c, 'matar', a, a, t, rng, e, perdido);
        }
    }
    return perdido;
}
function area(c, a, t, e, total, rng) {
    const antes = reactivas(t, e, "recibir_ataque");
    activarReglas(c, a, t, antes, rng);
    const impacto = reactivas(t, e, "recibir_impacto");
    activarReglas(c, a, t, impacto, rng);
    return recibir(c, a, t, e, total, [...antes, ...impacto], rng);
}
function entrar(c, m, rng) {
    // Su ruido y su destello duran hasta el inicio de su siguiente turno.
    if (c.ondas)
        c.ondas = c.ondas.filter(o => o.autor !== m.id);
    delete m.destello;
    aplicarTerreno(c, m, rng);
    if (m.espejo_mental) {
        const e = m.espejo_mental;
        if (salvacion(c, m, e.cd ?? 14, e.atributo ?? 'salvacion', rng)) {
            delete m.espejo_mental;
            log(c, `${m.nombre}: su mente se aclara.`);
        }
        else
            m.espejo_mental = { ...e, aviso: false };
    }
    const percepcion = m.estados.flatMap(s => primitivas(definicionDe(s), 'percepcion_alterada'))[0];
    if (percepcion && rng(100, "Percepción alterada") <= percepcion.probabilidad) {
        m.percepcion_alterada = { espejar: false, intercambiar: true, ocultar: false, aviso: true };
        log(c, `${m.nombre}: su percepción se altera este turno.`);
    }
    else
        delete m.percepcion_alterada;
    m.turnos++;
    desgasteContencion(c, m, rng);
    // Posesión: se revisa cada turno mientras la vida esté en el umbral, incluso
    // en estado normal. No consume acción ni PH y respeta el resultado del dado.
    if (m.vida > 0 && !m.transformacion?.descontrolada) {
        const activaciones = habilidadesDe(m).flatMap(h => h.efectos || []).filter(e => !!e.transformacion?.posesion);
        for (const e of activaciones) {
            const d = e.transformacion, p = d.posesion;
            if (m.transformacion && m.transformacion.definicion_id !== d.id)
                continue;
            if (m.vida * 100 > maxVida(m) * p.umbral_pct)
                continue;
            // Ruta especial: solo una inmunidad configurada a la posesión la bloquea (sin decisión por defecto).
            if (puedeAplicar(c, m, 'posesion', { id: 'posesion', nombre: 'la posesión', categoria: 'mental', subcategoria: 'posesion', duracion: { tipo: 'combate' }, efectos: [] }) === 'no')
                break;
            if (!salvacion(c, m, p.cd, 'salvacion', rng)) {
                if (!aplicarFormaConEspacio(c, m, forzarPosesion(m, d, p.etapa_id), rng)) {
                    log(c, `${m.nombre}: no hay espacio para la forma de posesión.`);
                    break;
                }
                log(c, `${m.nombre} pierde el control: se manifiesta ${d.etapas.find(et => et.id === p.etapa_id)?.nombre || d.nombre}.`);
            }
            else
                log(c, `${m.nombre} resiste la posesión por este turno.`);
            break;
        }
    }
    m.accion_usada = false;
    delete m.rafaga;
    m.uso_fatiga = false;
    m.estados = m.estados.filter((e) => !e.inicio);
    for (const k of Object.keys(m.cooldowns))
        m.cooldowns[k] = Math.max(0, m.cooldowns[k] - 1);
    mantenerEtapa(c, m);
    mantenerVisiones(c, m);
    for (const r of reglas(m))
        if (r.evento === "inicio_turno" && cumple(m, r)) {
            encolarActivacion(c, r.animacion, m);
            recuperar(m, r);
            progresoReglaPasiva(c, m, r, 'activar_regla');
            log(c, `${m.nombre}: ${r.nombre} al iniciar turno.`);
        }
    emitirMotor(c, 'inicio_turno', m, m, m, rng);
    eventoRecurso(c, m, 'inicio_turno');
    periodicos(c, m, 'inicio', rng);
    perderTurno(c, m, rng);
    for (const s of [...m.estados])
        for (const p of primitivas(definicionDe(s), 'movimiento_forzado'))
            if (s.fuente && combatienteActivo(m))
                moverForzado(c, m, p, s.fuente, rng);
    normalizar(m);
    c.actual = m.id;
    log(c, `Ronda ${c.ronda} · Turno de ${m.nombre}.`);
    if (m.transformacion?.descontrolada && !m.accion_usada)
        resolverTurnoDescontrolado(c, m.id, rng);
}
/** Primitivas «Daño periódico» y «Curación periódica» de todos los estados activos. */
function periodicos(c, m, momento, rng) {
    for (const e of [...m.estados]) {
        const d = definicionDe(e);
        for (const p of (d?.efectos || [])) {
            if ((p.tipo !== 'dano_periodico' && p.tipo !== 'curacion_periodica') || p.momento !== momento)
                continue;
            if (!m.estados.includes(e))
                break;
            // La instancia puede traer sus propios dados (acción que la aplicó); si no, los de la definición.
            const v = dados(c, e.cantidad ?? p.cantidad, e.caras ?? p.caras, rng, `${m.nombre}: ${e.nombre}`);
            if (p.tipo === 'curacion_periodica')
                curarCombatiente(m, v);
            else
                recibir(c, m, m, { ...basico(), efecto: 'dano', tipo_dano: p.tipo_dano }, v, [], rng);
            log(c, `${m.nombre}: ${e.nombre}, vida ${m.vida}.`);
            if (p.tipo === 'dano_periodico' && p.salvacion_termina && m.estados.includes(e) && salvacion(c, m, e.cd || p.salvacion_termina.cd, e.atributo || p.salvacion_termina.atributo, rng)) {
                quitarEstado(m, e.tipo || e.id);
                log(c, e.tipo === 'quemadura' ? `${m.nombre} apaga la quemadura.` : `${m.nombre} se libra de ${e.nombre}.`);
            }
        }
    }
}
/** Primitiva «Perder turno» con despertar por salvación (Paralizado, Dormido…) y estados que se consumen. */
function perderTurno(c, m, rng) {
    const pierden = [];
    for (const e of [...m.estados]) {
        const d = definicionDe(e);
        if (!d)
            continue;
        const pt = primitivas(d, 'perder_turno')[0];
        const sv = d.despertar?.salvacion || (d.duracion.tipo === 'salvacion' ? d.duracion.salvacion : undefined);
        const obligado = !!pt?.primer_turno && !e.turnos_perdidos;
        if (sv && !obligado) {
            if (salvacion(c, m, sv.cd, sv.atributo, rng)) {
                quitarEstado(m, e.tipo || e.id);
                log(c, `${m.nombre} se libera de ${e.nombre}.`);
                continue;
            }
        }
        if (!pt)
            continue;
        pierden.push(e);
        e.turnos_perdidos = (e.turnos_perdidos || 0) + 1;
    }
    if (!pierden.length)
        return;
    m.accion_usada = true;
    for (const e of pierden)
        if (primitivas(definicionDe(e), 'perder_turno').some(p => p.consumir))
            quitarEstado(m, e.tipo || e.id);
    const clasicos = pierden.every(e => ['congelado', 'aturdido'].includes(e.tipo || ''));
    log(c, clasicos ? `${m.nombre} pierde su turno por congelación/aturdimiento.` : `${m.nombre} pierde su turno: ${pierden.map(e => e.nombre).join(', ')}.`);
}
/** Primitiva «Movimiento forzado»: se aleja (o acerca) de la fuente por casillas libres, sin atravesar muros. */
function moverForzado(c, m, p, fuente, rng) {
    const pos = posicionesTablero(c), dims = dimensionesTablero(c), origen = pos[fuente], desde = pos[m.id];
    if (!origen || !desde)
        return;
    const ocupadas = new Set(casillasOtras(c.miembros, pos, m.id, mismoSitio(c, m)).map(claveHuella));
    let actual = desde, pasos = 0;
    while (pasos < p.max) {
        const d0 = distanciaCasillas(actual, origen);
        const opciones = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: actual.x + dx, y: actual.y + dy }))
            .filter(q => cabeHuella(huellaReserva(m), q, dims, r => c.mapa?.celdas[claveHuella(r)] === 'muro' || ocupadas.has(claveHuella(r))))
            .map(q => ({ q, d: distanciaCasillas(q, origen) }))
            .filter(v => p.sentido === 'alejar' ? v.d > d0 : v.d < d0 && v.d >= 1)
            .sort((u, v) => p.sentido === 'alejar' ? v.d - u.d : u.d - v.d);
        if (!opciones.length)
            break;
        actual = opciones[0].q;
        pasos++;
    }
    if (!pasos) {
        log(c, `${m.nombre} quiere ${p.sentido === 'alejar' ? 'huir' : 'acercarse'}, pero no tiene casilla libre.`);
        return;
    }
    for (const x of c.miembros)
        x.posicion = pos[x.id];
    m.posicion = { ...actual };
    anotarTrayecto(c, m.id, [desde, actual]);
    c.evento_visual = { ...(c.evento_visual || { id: crypto.randomUUID(), nombre: m.nombre, dados: [] }), movimientos: [...(c.evento_visual?.movimientos || []), { id: m.id, desde, hasta: actual, tipo: 'forzado' }] };
    log(c, `${m.nombre} ${p.sentido === 'alejar' ? 'huye' : 'se acerca'} ${pasos} ${pasos === 1 ? 'casilla' : 'casillas'} (${actual.x + 1}, ${actual.y + 1}).`);
    aplicarTerreno(c, m, rng);
}
function iniciarInterno(c, rng) {
    if (c.fase !== "preparacion")
        throw Error("El combate ya empezó.");
    const n = copia(c), primero = orden(n).find(combatienteActivo);
    if (!primero)
        throw Error("Añade personajes en pie.");
    const espacios = posicionesTablero(n);
    if (n.miembros.some(m => !espacios[m.id]))
        throw Error("No hay espacio para todas las fichas en el mapa.");
    n.fase = "en_curso";
    marcarEmboscadas(n);
    for (const m of n.miembros)
        emitirMotor(n, 'inicio_combate', m, m, m, rng);
    for (const m of n.miembros)
        eventoRecurso(n, m, 'inicio_combate');
    for (const m of n.miembros)
        if (combatienteActivo(m))
            mantenerVisiones(n, m);
    const vivo = orden(n).find(combatienteActivo);
    if (!vivo) {
        cerrarEncuentro(n, 'Sin combatientes activos', null);
        return n;
    }
    entrar(n, vivo, rng);
    return n;
}
// En cola solo durante la resolución. Nunca copiamos una animación del turno anterior.
const activacionesPendientes = new WeakMap();
const geometriaPendiente = new WeakMap();
const areasPendientes = new WeakMap();
const impactoPendiente = new WeakMap();
/** Encola un efecto suelto (regla, pasiva, estado, zona) sobre una criatura o en una casilla del tablero. */
function encolarActivacion(c, animacion, donde, golpe = false, estado) {
    if (!animacion || typeof animacion.id !== 'string' || !/^[a-z0-9_-]{1,120}$/.test(animacion.id) || !donde)
        return;
    let posicion, tamano = 1;
    if ('id' in donde) {
        const p = posicionesTablero(c)[donde.id], h = huellaDe(donde);
        if (p) {
            posicion = { x: p.x + (h.ancho - 1) / 2, y: p.y + (h.alto - 1) / 2 };
            tamano = Math.max(h.ancho, h.alto);
        }
    }
    else
        posicion = donde;
    const activaciones = activacionesPendientes.get(c) || [];
    if (!posicion || activaciones.length >= 24)
        return;
    const escala = animacion.escala;
    activaciones.push({ id: String(activaciones.length), animacion: animacion.id, posicion,
        escala: typeof escala === 'number' && Number.isFinite(escala) && escala >= .5 && escala <= 4 ? escala : Math.min(4, Math.max(1.5, tamano) + 1),
        ...('id' in donde ? { objetivo: donde.id } : {}), ...(golpe ? { golpe } : {}), ...(estado ? { estado } : {}) });
    activacionesPendientes.set(c, activaciones);
}
function encolarEstado(c, objetivo, def) {
    const aspecto = aspectoEstadoOcular(def?.id);
    const animacion = def?.animacion || (aspecto ? { id: `rei-gan-${aspecto.recurso}` } : undefined);
    encolarActivacion(c, animacion, objetivo, !!aspecto, aspecto ? def?.id : undefined);
}
function siguienteInterno(c, rng) {
    if (c.fase !== "en_curso")
        throw Error("Inicia el combate.");
    const n = copia(c), a = n.miembros.find((m) => m.id === n.actual);
    const pendientes = activacionesPendientes.get(c);
    if (pendientes)
        activacionesPendientes.set(n, pendientes);
    const geometria = geometriaPendiente.get(c);
    if (geometria)
        geometriaPendiente.set(n, geometria);
    const impacto = impactoPendiente.get(c);
    if (impacto)
        impactoPendiente.set(n, impacto);
    delete n.resultado;
    if (a && combatienteActivo(a))
        dispararReacciones(n, n.miembros.filter(w => w.id !== a.id && w.bando !== a.bando), "fin_de_turno", rng, { cerca: a, victima: a, hasta: () => a.vida <= 0 });
    if (a) {
        if (a.voz_artefacto?.estado === 'activa') {
            const v = avanzarVoz(a.voz_artefacto);
            if (v)
                a.voz_artefacto = v;
            else {
                delete a.voz_artefacto;
                log(n, `${a.nombre}: la voz calla.`);
            }
        }
        if (a.transformacion && a.turnos > (a.transformacion.creado_turno ?? -1)) {
            const actualizado = avanzarTurnoTransformacion(a);
            Object.assign(a, actualizado);
            if (!a.transformacion)
                log(n, `${a.nombre}: termina su transformación.`);
        }
        emitirMotor(n, 'fin_turno', a, a, a, rng);
        periodicos(n, a, 'fin', rng);
        eventoRecurso(n, a, 'fin_turno');
        caducarMotor(n, a, rng);
        if ((estadisticas(a).fatiga || 0) > 0 &&
            a.fatiga >= (estadisticas(a).fatiga || 0))
            a.agotado = true;
        if (!a.agotado && !a.uso_fatiga && a.fatiga > 0) {
            a.fatiga = Math.max(0, a.fatiga - 1);
            log(n, `${a.nombre} recupera 1 Fatiga.`);
        }
        if (a.arma && a.arma.creada < a.turnos) {
            a.arma.restantes--;
            if (a.arma.restantes <= 0) {
                log(n, `${a.nombre}: ${a.arma.nombre} desaparece; se restaura su equipo.`);
                delete a.arma;
            }
        }
        a.estados = a.estados.filter((e) => {
            if (e.restantes > 0 && !e.inicio && e.creado < a.turnos) {
                e.restantes--;
                return e.restantes > 0;
            }
            return true;
        });
        normalizar(a);
        avanzarZonas(n, a, rng);
        mantenerCables(n, a);
        finTurnoDimension(n, a);
        if (a.invocacion && !a.manifestacion && a.vida > 0) {
            a.invocacion.restantes--;
            if (a.invocacion.restantes <= 0) {
                a.invocacion.retirada = true;
                a.vida = 0;
                log(n, `${a.nombre}: termina su invocación.`);
            }
        }
    }
    resolverCaidasInvocacion(n, rng);
    // Una solicitud de invocación no sobrevive al turno en que se pidió.
    if (n.solicitud_invocacion) {
        const sol = n.solicitud_invocacion;
        delete n.solicitud_invocacion;
        n.invocacion_rechazada = { id: sol.id, actor: sol.actor, motivo: 'Terminó el turno antes de validar la invocación.' };
    }
    const lista = orden(n), idx = lista.findIndex((m) => m.id === n.actual);
    for (let p = 1; p <= lista.length; p++) {
        const i = (Math.max(0, idx) + p) % lista.length;
        if (i === 0) {
            n.ronda++;
            avanzarZonasSinCreador(n, rng);
            oleadasDimension(n, rng);
        }
        if (combatienteActivo(lista[i])) {
            sincronizarDominios(n, rng);
            entrar(n, lista[i], rng);
            resolverCaidasInvocacion(n, rng);
            if (combatienteActivo(lista[i])) {
                retirarInvocaciones(n);
                return n;
            }
        }
    }
    cerrarEncuentro(n, 'Sin combatientes activos', null);
    return n;
}
/** `autor`: a quién se acreditan derrotas y contribución; por defecto, quien tiene el turno.
 *  Una acción legendaria fuera de turno pasa a su dueño. */
function registrar(c, fn, rng = dadoSeguro, autor = c.actual) {
    if (c.reaccion_pendiente)
        throw Error('Hay una reacción pendiente de respuesta.');
    const { historial: _historial, ...sinHistorial } = c;
    const previo = copia(sinHistorial);
    let n = fn();
    for (const m of n.miembros)
        delete m.reduccion_reaccion;
    if (c.fase === 'en_curso' && n.fase === 'en_curso') {
        barrerCables(c, n, rng);
        muertesCercanas(c, n, rng);
        reconciliarManifestaciones(n, rng);
        reconciliarDimensiones(n);
    }
    if (c.fase === 'en_curso') {
        for (const m of n.miembros) {
            const anterior = c.miembros.find(x => x.id === m.id);
            if (anterior && anterior.vida > 0 && m.vida <= 0 && !m.invocacion) {
                const id = `derrota:${m.id}`;
                if (!(n.eventos || []).some(e => e.id === id))
                    (n.eventos ||= []).push({ id, tipo: 'enemigo_derrotado', actor: autor || undefined, objetivo: m.id, ronda: n.ronda });
            }
        }
        const a = n.miembros.find(m => m.id === autor);
        if (a)
            a.contribucion = (a.contribucion || 0) + n.miembros.reduce((t, m) => { const antes = c.miembros.find(v => v.id === m.id); return t + (antes ? Math.max(0, m.bando !== a.bando ? antes.vida - m.vida : m.vida - antes.vida) : 0); }, 0);
    }
    for (const m of n.miembros)
        comprobarContencion(n, m);
    if (n.fase === 'en_curso') {
        for (const m of n.miembros)
            comprobarUmbralEtapa(n, m);
        resolverCaidasInvocacion(n, rng);
        desvanecerHuerfanas(n);
    }
    evaluarCierre(n);
    if (n.fase === 'en_curso' && n.actual && !n.miembros.some(m => m.id === n.actual && combatienteActivo(m))) {
        n = siguienteInterno(n, rng);
        evaluarCierre(n);
    }
    if (n.fase === 'en_curso')
        retirarInvocaciones(n);
    if (n.ordenes_condicionadas)
        n.ordenes_condicionadas = n.ordenes_condicionadas.filter(o => ordenVigente(n, o));
    if (n.fase === 'en_curso') {
        actualizarLuz(c, n);
        sincronizarZonas(n, rng);
        sincronizarDominios(n, rng);
        sincronizarMiradas(n, rng);
        for (const m of n.miembros)
            m.estados = m.estados.filter(e => {
                if (!e.fuente_fase)
                    return true;
                const fuente = n.miembros.find(x => x.id === e.fuente);
                return fuente && combatienteActivo(fuente) && (estadisticas(fuente)[e.fuente_fase.atributo] || 0) >= e.fuente_fase.minimo;
            });
        for (const m of n.miembros)
            if (m.motor?.habilidades.some(h => h.origen === 'replica_ocular')) {
                const memoria = Math.max(0, estadisticas(m).memoria_ocular || 0);
                const replicas = m.motor.habilidades.filter(h => h.origen === 'replica_ocular');
                m.motor.habilidades = [...m.motor.habilidades.filter(h => h.origen !== 'replica_ocular'), ...replicas.slice(Math.max(0, replicas.length - memoria))];
            }
    }
    n.historial = n.fase === 'finalizado' ? [] : [...(c.historial || []), previo].slice(-10);
    return registrarCambiosVida(c, n);
}
export function iniciar(c, rng = dadoSeguro) {
    return registrar(c, () => iniciarInterno(c, rng), rng);
}
export function siguiente(c, rng = dadoSeguro) {
    return registrar(c, () => siguienteInterno(c, rng), rng);
}
export function deshacer(c) {
    const h = [...(c.historial || [])], previo = h.pop();
    if (c.fase === 'finalizado')
        throw Error("Un encuentro terminado no se puede deshacer.");
    if (c.progreso_confirmado)
        throw Error("El progreso ya fue aplicado a las fichas.");
    if (!previo)
        throw Error("No hay una acción anterior.");
    return registrarCambiosVida(c, { ...copia(previo), evento_visual: undefined, historial: h });
}
export function situacionCombatiente(m) { return m.situacion && m.situacion !== 'activo' ? m.situacion : m.vida <= 0 ? 'inconsciente' : 'activo'; }
export function combatienteActivo(m) { return situacionCombatiente(m) === 'activo' && !m.neutral; }
function cerrarEncuentro(n, motivo, ganador) {
    if (n.cierre)
        return;
    const originales = copia(n.miembros);
    n.fase = 'finalizado';
    n.actual = null;
    limpiarFinal(n);
    if (motivo === 'Bando sin combatientes activos' || motivo === 'Sin combatientes activos') {
        const activos = new Set(n.miembros.filter(m => combatienteActivo(m) && !m.generado_dimension && !cautivo(n, m)).map(m => m.bando));
        ganador = activos.size === 1 ? activos.values().next().value ?? null : null;
    }
    n.cierre = { id: crypto.randomUUID(), motivo, ganador, ronda: n.ronda, participantes: originales.map(antes => { const m = n.miembros.find(m => m.id === antes.id) || antes; return { id: m.id, nombre: m.nombre, bando: m.bando, personaje_id: m.personaje_id, situacion: situacionCombatiente(m), invocado: !!antes.invocacion }; }) };
    (n.eventos ||= []).push({ id: n.cierre.id, tipo: 'encuentro_finalizado', ronda: n.ronda });
}
function evaluarCierre(n) {
    if (n.cierre || n.fase === 'preparacion')
        return;
    if (n.fase === 'finalizado') {
        cerrarEncuentro(n, 'Sin combatientes activos', null);
        return;
    }
    if (n.politica?.automatico === false)
        return;
    const bandos = new Set(n.miembros.filter(m => !m.neutral && !m.invocacion && !m.generado_dimension).map(m => m.bando));
    if (bandos.size < 2)
        return;
    // Quien está atrapado en una dimensión persistente del bando contrario no cuenta: el combate puede acabar.
    const activos = new Set(n.miembros.filter(m => combatienteActivo(m) && !m.generado_dimension && !cautivo(n, m)).map(m => m.bando));
    if (activos.size <= 1)
        cerrarEncuentro(n, 'Bando sin combatientes activos', activos.values().next().value ?? null);
    else if (n.politica?.limite_rondas && n.ronda > n.politica.limite_rondas)
        cerrarEncuentro(n, 'Límite de rondas', null);
}
export function resolverObjetivo(c, ganador, motivo = 'Objetivo cumplido') {
    if (c.fase !== 'en_curso')
        throw Error('Inicia el encuentro.');
    return registrar(c, () => { const n = copia(c); cerrarEncuentro(n, motivo, ganador); return n; });
}
export function cambiarSituacion(c, id, situacion) {
    if (c.fase !== 'en_curso')
        throw Error('El encuentro no está en curso.');
    if (!['activo', 'inconsciente', 'muerto', 'retirado', 'rendido', 'capturado'].includes(situacion))
        throw Error('Situación inválida.');
    return registrar(c, () => { const n = copia(c), m = n.miembros.find(m => m.id === id); if (!m)
        throw Error('Participante no encontrado.'); m.situacion = situacion; if (situacion === 'muerto')
        m.vida = 0; log(n, `${m.nombre}: ${situacion}.`); return n; });
}
function limpiarFinal(n) { cerrarDimensiones(n); delete n.ordenes_condicionadas; delete n.zonas; delete n.conexiones; for (const m of n.miembros)
    delete m.separado; n.miembros = n.miembros.filter(m => !m.invocacion); for (const m of n.miembros) {
    if (m.transformacion)
        Object.assign(m, terminarTransformacion(m));
    m.transformaciones_usadas = [];
    delete m.vidas_formas;
    delete m.desgaste_etapas;
    delete m.dominio_activo;
    delete m.miradas_ronda;
    emitirMotor(n, 'fin_combate', m, m, m, dadoSeguro);
    for (const d of recursosDe(m)) {
        if (d.recuperacion === 'vaciar')
            m.recursos_especiales = { ...m.recursos_especiales, [d.id]: 0 };
        else if (d.recuperacion !== 'conservar' && m.recursos_especiales)
            delete m.recursos_especiales[d.id];
    }
    m.estados = [];
    delete m.percepcion_alterada;
    if (m.motor) {
        m.motor.modificadores = [];
        m.motor.habilidades = [];
    }
    delete m.arma;
    normalizar(m);
} log(n, 'Combate terminado: los estados temporales y armas efímeras desaparecen.'); }
export function finalizar(c) { if (c.fase === 'finalizado')
    return copia(c); return registrar(c, () => { const n = copia(c); cerrarEncuentro(n, 'Finalización manual del GM', null); return n; }); }
export function descansar(c) {
    if (c.fase === "en_curso")
        throw Error("El descanso requiere terminar el combate.");
    return registrar(c, () => {
        const n = copia(c);
        for (const m of n.miembros) {
            m.fatiga = 0;
            m.agotado = false;
        }
        log(n, "Descanso: Fatiga y agotamiento recuperados.");
        return n;
    });
}
export function configurarParticipante(c, id, patch) {
    return registrar(c, () => {
        const n = copia(c), m = n.miembros.find((m) => m.id === id);
        if (!m)
            throw Error("Personaje inexistente.");
        if (patch.salvacion !== undefined) {
            if (!Number.isFinite(patch.salvacion) || Math.abs(patch.salvacion) > 1000)
                throw Error("Bono de salvación inválido.");
            m.stats.salvacion = patch.salvacion;
        }
        if (patch.grupo_cercania !== undefined)
            m.grupo_cercania = patch.grupo_cercania;
        if (patch.corrupto !== undefined)
            m.corrupto = patch.corrupto;
        return n;
    });
}
/** Legacy attacks receive finite reach even inside saved encounter snapshots. Explicit ranges win. */
export function conAlcance(e, contexto = '') {
    if (e.tablero || !['dano', 'estado'].includes(e.efecto) || e.manifestacion || (e.remoto?.intercambiar && e.efecto === 'estado'))
        return e;
    const texto = `${contexto} ${e.nombre || ''} ${e.arma_nombre || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    let alcance = 1;
    if (/\b(arco|ballesta|flecha|disparo)\b/.test(texto))
        alcance = 8;
    else if (/\b(lanza|alabarda|pica)\b/.test(texto))
        alcance = 2;
    else if (!/desarmado|puno|punetazo|patada|mordisco|golpe|filo|espada|daga|martillo|hacha|mazo|corte/.test(texto) && (e.naturaleza === 'magica' || (e.coste_ph || 0) > 0 || /fuego|hielo|frio|plasma|energia|electri|arcano|magico/.test((e.tipo_dano || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()) || /proyectil|rayo|bola de|llamas|cadenas/.test(texto)))
        alcance = 6;
    return { ...e, tablero: { alcance, forma: 'individual', tamano: 0, afecta: 'todos' } };
}
export const BONO_DANO_PICADO = 2;
/** Las técnicas se clasifican por su alcance propio, aunque el objetivo esté adyacente. */
export function ataqueEnVuelo(capa, e) {
    if (capa !== 'aire' || e?.efecto !== 'dano' || e.remoto || e.tablero?.movimiento_lanzador)
        return;
    return (e.tablero?.alcance ?? 1) <= 1 ? 'picado' : 'distancia';
}
export function bloqueoPisosAccion(desde, hacia, e, oculto = false) {
    if (desde === 'aire' && hacia === 'suelo' && ataqueEnVuelo(desde, e) === 'picado')
        return;
    return bloqueoEntrePisos(desde, hacia, e.tablero?.alcance ?? 1, oculto);
}
export const requiereFichaApuntada = (e) => !!e?.tablero && e.tablero.forma === 'individual' && e.tablero.origen_area !== 'lanzador' && !e.tablero.movimiento_lanzador && !e.zona && !e.portal && !e.dimension && !e.manifestacion && e.vision?.modo !== 'abrir' && !['desplazamiento', 'transformacion'].includes(e.efecto);
/** Motivo de bloqueo al apuntar a una ficha cuando la técnica va a un objetivo. */
export function bloqueoObjetivoApuntado(e, a, t, mapa, excepcion = false) {
    const tactica = e.tablero;
    if (!tactica || !requiereFichaApuntada(e))
        return;
    if (!a.posicion || !t.posicion)
        return 'El objetivo no está en el tablero.';
    const alcance = tactica.alcance;
    if ((t.caido || t.vida === 0) && e.efecto !== 'curacion')
        return 'El objetivo está fuera de combate.';
    if (a.id === t.id && e.efecto === 'dano' && tactica.afecta !== 'yo')
        return 'Elige a otro objetivo para atacar.';
    if (!excepcion && !objetivoDelArea(a, t, e))
        return 'Esta técnica no puede elegir a ese objetivo.';
    if (e.suelo && t.capa === 'aire')
        return 'El objetivo está en el aire.';
    if (mapa?.pisos) {
        const fallo = bloqueoPisosAccion(a.capa, t.capa, e, ocultoEnNubes(mapa, t.capa, casillasHuella(t, t.posicion).map(claveHuella)));
        if (fallo)
            return fallo;
    }
    if (!casillasHuella(t, t.posicion).some(p => distanciaAtaque(a, a.posicion, {}, p) <= alcance))
        return `Fuera de alcance (máximo ${alcance} ${alcance === 1 ? 'casilla' : 'casillas'}).`;
    if (!alcanceVisibleEntreFichas(a, a.posicion, t, t.posicion, alcance, mapaDeCapa(mapa, a.capa)))
        return 'Un muro bloquea la trayectoria.';
}
/** Comprueba las áreas ofensivas ordinarias antes de elegir potenciadores. */
export function bloqueoAreaApuntada(e, a, fichas, centro, dim, mapa, bloqueos, reflejado = false) {
    const t = e.tablero;
    if (!t || e.efecto !== 'dano' || t.forma === 'individual' || e.zona || e.remoto || t.movimiento_lanzador || ['manifestacion', 'corredor', 'dos_emisores'].includes(t.origen_area || ''))
        return;
    const desdeLanzador = t.origen_area === 'lanzador' && t.patron?.orientacion !== 'apuntar';
    const punto = desdeLanzador ? a.posicion : centro;
    if (!punto)
        return 'Elige una casilla dentro del alcance.';
    const capa = desdeLanzador ? a.capa : punto.capa ?? a.capa;
    if (mapa?.pisos) {
        const bloqueo = bloqueoPisosAccion(a.capa, capa, e);
        if (bloqueo)
            return bloqueo;
    }
    if (!patronDelLanzador(t) && !desdeLanzador && !alcanceVisibleEntreFichas(a, a.posicion, {}, punto, t.alcance, mapaDeCapa(mapa, a.capa)))
        return 'La casilla está fuera de alcance o detrás de un muro.';
    const celdas = new Set(areaDesdeFicha(a, a.posicion, punto, t, dim, mapaDeCapa(mapa, capa), reflejado).map(claveHuella));
    if (!fichas.some(f => !f.caido && f.vida !== 0 && (!mapa?.pisos || f.capa === capa) && !(e.suelo && f.capa === 'aire') && !bloqueos?.[f.id] && objetivoDelArea(a, f, e) && casillasHuella(f, f.posicion).some(p => celdas.has(claveHuella(p)))))
        return 'No hay objetivos válidos en el área.';
}
export function bloqueoObjetivoCombate(c, a, accion, t, centro) {
    const e = accion.efecto, mapa = a.en_dimension ? mapaDe(c, a) : c.mapa;
    const p = posicionesTablero(c), ficha = (m) => ({ ...m, posicion: p[m.id], capa: capaCombatiente(m) });
    if (!requiereFichaApuntada(e))
        return bloqueoAreaApuntada(e, ficha(a), c.miembros.filter(t => mismoTablero(a, t)).map(ficha), centro || (t && p[t.id]), medidasDe(c, a), mapa, accion.bloqueos_objetivo);
    if (!t)
        return 'Elige un objetivo en el tablero.';
    if (!mismoTablero(a, t))
        return 'El objetivo está en otra dimensión.';
    return accion.bloqueos_objetivo?.[t.id] || bloqueoObjetivoApuntado(e, ficha(a), ficha(t), mapa, accion.objetivos_excepcion?.includes(t.id));
}
/** Conceptos básicos vigentes. Sustitución por id: personaje > objeto equipado > habilidad (incluidas las heredadas). */
export function conceptosDe(m) {
    const r = { desarmado: DESARMADO_BASE, guardia: GUARDIA_BASE };
    const fuentes = [...(m.configuracion.conceptos || []), ...Object.values(piezas(m)).flatMap(p => (p.efectos || []).flatMap(e => e.concepto ? [e.concepto] : [])),
        ...habilidadesDe(m).filter(h => !requisitosFuente(m, h).length).flatMap(h => (h.efectos || []).flatMap(e => e.concepto ? [e.concepto] : []))];
    for (const id of ['desarmado', 'guardia']) {
        const c = fuentes.find(x => x.id === id);
        if (c)
            r[id] = c;
    }
    return r;
}
/** Efecto del desarmado del combatiente. El concepto por defecto devuelve exactamente el ataque antiguo. */
function desarmadoDe(m) {
    const c = conceptosDe(m).desarmado;
    if (c === DESARMADO_BASE)
        return basico();
    return { ...basico(), nombre: c.nombre, cantidad: c.dano.cantidad, caras: c.dano.caras, modificador: c.dano.modificador, tipo_dano: c.dano.tipo_dano,
        ...(c.dano.elemento && c.dano.elemento !== 'ninguno' ? { elemento: c.dano.elemento } : {}), ...(c.dano.naturaleza ? { naturaleza: c.dano.naturaleza } : {}),
        coste_fatiga: c.coste.fatiga || undefined, esqueleto: c.animacion, vfx: c.vfx, ...(c.estado_impacto ? { estado_impacto: c.estado_impacto } : {}),
        tablero: { alcance: c.alcance, forma: 'individual', tamano: 0, afecta: 'todos' } };
}
/** Definición visual del esqueleto (propio del GM o base) con los ajustes de longitud y color del arma. */
export function esqueletoVisual(e) {
    if (!e || (!e.esqueleto_def && !e.esqueleto_ajustes))
        return undefined;
    const base = e.esqueleto_def || esqueletoBase(e.esqueleto);
    if (!base)
        return undefined;
    return { ...base, longitud_relativa: e.esqueleto_ajustes?.longitud ?? base.longitud_relativa, color: e.esqueleto_ajustes?.color ?? base.color };
}
/** Esqueleto de la animación de un ataque: el asignado al arma o al concepto; el nombre solo para datos antiguos. */
export function esqueletoDeAccion(m, accion, accionId) {
    const e = accion?.efecto;
    if (e?.efecto !== 'dano')
        return undefined;
    if (e.esqueleto_def)
        return e.esqueleto_def.id;
    if (e.esqueleto)
        return e.esqueleto;
    if (accionId === 'ataque' && m.arma?.efecto.esqueleto)
        return m.arma.efecto.esqueleto;
    return tipoAnimacionArma({ accionId, nombreAccion: accion?.nombre, nombreEfecto: e.nombre, nombreArma: m.arma?.nombre, nombreArmaEfecto: e.arma_nombre, naturaleza: e.naturaleza, costePh: e.coste_ph });
}
function basico() {
    return {
        id: "basico",
        nombre: "Ataque desarmado",
        efecto: "dano",
        cantidad: 1,
        caras: 4,
        modificador: 0,
        tipo_dano: "físico",
        estado: "",
        duracion: 0,
        coste_ph: 0,
    };
}
export function acciones(m) {
    const lista = [];
    if (m.transformacion && !m.transformacion.descontrolada)
        lista.push({ id: 'volver_forma', nombre: 'Volver a la forma original', efecto: { ...basico(), efecto: 'transformacion' }, enfriamiento: 0 });
    if (m.manifestacion) { /* una manifestación solo usa las técnicas de su objeto */ }
    else if (m.arma)
        lista.push({
            id: "ataque",
            nombre: `Atacar con ${m.arma.nombre}`,
            efecto: {
                ...m.arma.efecto,
                efecto: "dano",
                coste_ph: 0,
                coste_fatiga: 0,
                duracion: 0,
            },
            enfriamiento: 0,
        });
    else {
        const equipo = piezas(m);
        if (m.separado)
            delete equipo[m.separado.slot];
        const ataqueArma = (p) => p?.efectos?.find(e => e.efecto === 'dano' && !e.solo_pasivo && !e.omitir_ataque_basico && !reaccionDe(normalizarReaccion(e)) && visibleRemoto(m, e));
        const p = [equipo.mano_der, equipo.mano_izq].find(ataqueArma);
        if (p)
            lista.push({ id: 'ataque', nombre: `Atacar con ${p.nombre}`, efecto: ataqueArma(p), enfriamiento: 0, ilustracion: ilustracionFuente(p), progreso_id: m.configuracion.progresion?.copias[p.id || ''] ? p.id : undefined });
        else if (manosParaDesarmado(m) > 0 || conceptosDe(m).desarmado.requiere_mano === false)
            lista.push({ id: 'ataque', nombre: conceptosDe(m).desarmado.nombre, efecto: desarmadoDe(m), enfriamiento: 0 });
    }
    if (!m.manifestacion && (m.arma || lista.some(a => a.id === 'ataque' && a.efecto.id !== 'basico')) && (manosParaDesarmado(m) > 0 || conceptosDe(m).desarmado.requiere_mano === false))
        lista.push({ id: 'desarmado', nombre: `${conceptosDe(m).desarmado.nombre} · ${conceptosDe(m).desarmado.requiere_mano === false ? 'arma natural' : 'mano libre'}`, efecto: desarmadoDe(m), enfriamiento: 0 });
    for (const h of [...habilidadesDe(m).filter(h => !requisitosFuente(m, h).length), ...accionesDePasivas(m)]) {
        const config = h.configuracion_invocacion;
        if (config && cumpleFase(m, config.requisito_forma))
            lista.push({ id: `invocar:${h.id}`, nombre: `Invocar · ${h.nombre}`, invocacion: h, ilustracion: ilustracionFuente(h), enfriamiento: 0,
                efecto: { ...basico(), efecto: 'invocar', cantidad: 0, coste_ph: config.costePh ?? 0, coste_fatiga: config.costeFatiga ?? 0 } });
        for (const e of h.efectos || [])
            lista.push({
                id: `hab:${h.id}:${e.id}`,
                nombre: h.id === FUENTE_PROPIAS ? e.nombre : `${h.nombre} · ${e.nombre}`,
                progreso_id: m.configuracion.progresion?.copias[h.id || ''] ? h.id : undefined,
                ilustracion: h.id === FUENTE_PROPIAS ? undefined : ilustracionFuente(h),
                efecto: e,
                enfriamiento: Math.max(0, h.stats.enfriamiento || h.stats.cooldown || 0),
            });
    }
    for (const [slot, p] of Object.entries(piezas(m)).filter(([, p]) => !requisitosFuente(m, p).length))
        for (const e of p.efectos || [])
            lista.push({
                id: `equipo:${slot}:${e.id}`,
                nombre: `${p.nombre} · ${e.nombre}`,
                progreso_id: m.configuracion.progresion?.copias[p.id || ''] ? p.id : undefined,
                ilustracion: ilustracionFuente(p),
                efecto: e,
                enfriamiento: 0,
            });
    for (const h of m.motor?.habilidades || []) {
        if (h.origen === 'replica_ocular' && !estadisticas(m).memoria_ocular)
            continue;
        lista.push({ id: `motor-hab:${h.id}`, nombre: h.accion.nombre, efecto: h.accion, enfriamiento: h.enfriamiento || 0 });
    }
    for (const { clave, regla, fuente } of reglasMotor(m))
        if (regla.evento === 'usar')
            lista.push({ id: `regla:${clave}`, nombre: regla.nombre, regla_detalle: regla, progreso_id: m.configuracion.progresion?.copias[fuente?.id || ''] ? fuente?.id : undefined, ilustracion: fuente && ilustracionFuente(fuente), bloqueada: regla.usos > 0 && (m.motor?.usos[clave] || 0) >= regla.usos ? 'Sin usos restantes.' : undefined, efecto: { ...basico(), efecto: 'estado', estado: regla.nombre, cantidad: 0, coste_ph: regla.coste_ph, coste_fatiga: regla.coste_fatiga }, enfriamiento: regla.enfriamiento, regla: clave });
    const rasgos = rasgosDe(m);
    const definiciones = lista.flatMap(a => a.efecto.transformacion ? [a.efecto.transformacion] : []);
    const exclusivos = new Set(definiciones.flatMap(d => d.etapas.flatMap(e => e.habilidades || [])));
    const permitidos = new Set(definiciones.find(d => d.id === m.transformacion?.definicion_id)?.etapas.find(e => e.id === m.transformacion?.etapa_id)?.habilidades || []);
    // Un ojo permanente sin dados propios es una pasiva: no aparece como acción.
    // Solo habilidad y equipo eligen presupuesto; un ataque múltiple siempre es la acción principal.
    return lista.map((a) => ({ ...a, presupuesto: /^(hab|equipo):/.test(a.id) && !disparosRafaga(a.efecto) ? tipoPresupuesto(a.efecto) : 'principal' })).filter(a => !a.efecto.solo_pasivo && visibleRemoto(m, a.efecto)).filter(a => !reaccionDe(normalizarReaccion(a.efecto))).filter(a => !(a.efecto.vision?.modo === 'permanente' && !(a.efecto.cantidad > 0))).filter(a => !exclusivos.has(a.efecto.id) || permitidos.has(a.efecto.id)).filter(a => cumpleFase(m, a.efecto.requisito_forma)).flatMap((a) => {
        const d = a.efecto.transformacion;
        if (a.id === 'volver_forma' && definicionEnCombate(m)?.descenso_libre)
            return { ...a, nombre: 'Cerrar el ojo', presupuesto: 'libre' };
        if (d?.transiciones?.length)
            return opcionesDeForma(m, a, d);
        if (d && m.transformacion?.definicion_id === d.id) {
            const i = d.etapas.findIndex(e => e.id === m.transformacion?.etapa_id);
            if (etapaOculta(m, d.etapas[i + 1], a.progreso_id))
                return [];
            return { ...a, nombre: i < d.etapas.length - 1 ? 'Avanzar a ' + d.etapas[i + 1].nombre : a.nombre, efecto: { ...a.efecto, coste_ph: 0, coste_fatiga: 0 }, bloqueada: i === d.etapas.length - 1 ? 'Ya está en la última etapa.' : d.etapas[i + 1]?.descontrolada ? 'Esta fase requiere fallar la salvación de posesión.' : motivoEtapa(m, d.etapas[i + 1], a.progreso_id) };
        }
        if (d && etapaOculta(m, d.etapas[0], a.progreso_id))
            return [];
        if (d && (m.transformacion || m.transformaciones_usadas?.includes(d.id)))
            return { ...a, bloqueada: m.transformacion ? 'Otra transformación está activa.' : 'Ya utilizada en este encuentro.' };
        const efecto = enFormaGratis(m, a.efecto) ? { ...a.efecto, coste_ph: 0 } : a.efecto;
        if (vozNiega(m.voz_artefacto, a))
            return { ...a, efecto: conAlcance(efecto, a.nombre), bloqueada: 'La voz del artefacto te lo niega.' };
        const conTablero = conAlcance(efecto, a.nombre), pots = rasgos.length && efecto.efecto === 'dano' ? potenciadoresDisponibles(m, conTablero, rasgos) : [];
        return { ...a, efecto: conTablero, ...(d ? { bloqueada: motivoEtapa(m, d.etapas[0], a.progreso_id) } : {}), ...(pots.length ? { potenciadores: pots } : {}) };
    }).map(a => a.efecto.usos_encuentro && (m.usos_accion?.[a.id] || 0) >= a.efecto.usos_encuentro ? { ...a, bloqueada: a.bloqueada || 'Sin usos en este encuentro.' } : a);
}
/** Una acción ligada a una manifestación solo aparece en quien puede usarla ahora (unido o separado). */
export function visibleRemoto(m, e) {
    if (m.manifestacion)
        return !e.manifestacion;
    const r = e.remoto;
    if (e.manifestacion && m.separado)
        return false;
    if (!r)
        return true;
    if (r.emisor === 'manifestacion')
        return false;
    if (r.requiere === 'separado' || r.reunir || r.intercambiar)
        return !!m.separado;
    if (r.requiere === 'unido')
        return !m.separado;
    return true;
}
/** Manos libres para el desarmado: un objeto separado no ocupa la mano (aunque la reserve para el equipo). */
export function manosParaDesarmado(m) {
    if (!m.separado)
        return manosLibres(m);
    const equipamiento = { ...m.configuracion.equipamiento };
    delete equipamiento[m.separado.slot];
    return manosLibres({ ...m, configuracion: { ...m.configuracion, equipamiento } });
}
/** Transformación por grafo: una acción por cada forma a la que se puede ir
 * desde la actual. La vuelta a la realidad es «volver_forma». Cambiar entre formas
 * solo cuesta lo que marque su transición; entrar desde la realidad, además, el coste
 * de la acción. Una cadena («uno») sigue siendo de un uso por encuentro; el cambio
 * libre («ambos») desde la realidad se puede repetir. */
function opcionesDeForma(m, a, d) {
    const activa = m.transformacion;
    if (activa && activa.definicion_id !== d.id)
        return [{ ...a, bloqueada: 'Otra transformación está activa.' }];
    const g = migrarTransformacion(d), desde = activa ? activa.etapa_id : ID_REALIDAD;
    // Solo formas guardadas: datos antiguos con ids repetidos se ven con sufijo en el grafo, pero no existen en el motor.
    const conectadas = formasAlcanzables(g, desde).filter(id => id !== ID_REALIDAD && d.etapas.some(e => e.id === id));
    if (!conectadas.length)
        return activa ? [] : [{ ...a, bloqueada: 'No hay ninguna forma conectada a la realidad.' }];
    // Las fases que la copia aún no alcanza no se muestran: el portador no sabe que existen.
    const destinos = conectadas.filter(id => !etapaOculta(m, d.etapas.find(e => e.id === id), a.progreso_id));
    return destinos.map(id => {
        const f = g.formas.find(x => x.id === id), t = transicionEntre(g, desde, id);
        const etapa = d.etapas.find(e => e.id === id);
        const libre = d.descenso_libre && d.etapas.findIndex(e => e.id === id) < d.etapas.findIndex(e => e.id === desde) && !t?.coste?.ph && !t?.coste?.fatiga;
        const ph = (activa ? 0 : a.efecto.coste_ph || 0) + Math.max(0, t?.coste?.ph || 0), fatiga = (activa ? 0 : a.efecto.coste_fatiga || 0) + Math.max(0, t?.coste?.fatiga || 0);
        const bloqueada = f.control ? 'Esta forma solo se manifiesta al perder el control.'
            : d.tipo === 'forma' && m.vidas_formas?.[claveVidaForma(d.id, id)] === 0 ? 'Forma rota: no puede volver a ella en este encuentro.'
                : (m.cooldowns?.[a.id] || 0) > 0 ? 'Habilidad en enfriamiento.'
                    : !activa && t?.sentido === 'uno' && m.transformaciones_usadas?.includes(usoCadena(d.id, id)) ? 'Ya utilizada en este encuentro.' : motivoEtapa(m, etapa, a.progreso_id);
        return { ...a, id: `${a.id}>${id}`, nombre: activa ? `Cambiar a ${f.nombre}` : `${a.nombre} · ${f.nombre}`, forma_destino: id,
            efecto: { ...a.efecto, coste_ph: ph, coste_fatiga: fatiga }, ...(libre ? { presupuesto: 'libre' } : {}), ...(bloqueada ? { bloqueada } : {}) };
    });
}
const claveVidaForma = (defId, etapa) => `${defId}:${etapa}`;
/** Marca de uso de una cadena de un grafo: por transformación y forma de entrada. */
const usoCadena = (defId, destino) => `${defId}>${destino}`;
/** En una transformación por grafo de tipo forma, cada forma tiene su propia barra de vida
 * durante el encuentro: al salir de ella se guarda lo que le quedaba (0 si se rompió). */
function guardarVidaForma(m, vida = m.vida) {
    const activa = m.transformacion;
    if (!activa || activa.tipo !== 'forma' || !definicionEnCombate(m)?.transiciones?.length)
        return;
    m.vidas_formas = { ...m.vidas_formas, [claveVidaForma(activa.definicion_id, activa.etapa_id)]: Math.max(0, vida) };
}
/** Al entrar en una forma ya usada, recupera la vida que tenía; una forma nueva empieza llena. */
function restaurarVidaForma(m, d, destino) {
    const activa = m.transformacion;
    if (!activa || activa.tipo !== 'forma')
        return;
    const guardada = m.vidas_formas?.[claveVidaForma(d.id, destino)];
    const max = Math.max(1, Math.trunc(m.stats.vida ?? m.stats.hp ?? 1));
    m.vida = guardada === undefined ? max : Math.min(max, guardada);
    activa.vida_forma = m.vida;
}
/** Coste de volver a la realidad: solo el que marque una transición directa. */
function costeVuelta(m) {
    const d = definicionEnCombate(m);
    if (!d?.transiciones?.length || !m.transformacion)
        return { ph: 0, fatiga: 0 };
    const t = transicionEntre(migrarTransformacion(d), m.transformacion.etapa_id, ID_REALIDAD);
    return { ph: Math.max(0, t?.coste?.ph || 0), fatiga: Math.max(0, t?.coste?.fatiga || 0) };
}
/** El GM devuelve a un personaje a su cuerpo original, incluso desde una forma
 * que ha tomado el control. No gasta la acción ni cuesta recursos. */
export function volverALaRealidadGM(c, actorId) {
    return registrar(c, () => {
        const n = copia(c), a = n.miembros.find(m => m.id === actorId);
        if (!a)
            throw Error('El personaje no está en el combate.');
        if (!a.transformacion)
            throw Error('No hay transformación activa.');
        guardarVidaForma(a);
        Object.assign(a, terminarTransformacion(a));
        normalizar(a);
        log(n, `El GM devuelve a ${a.nombre} a su cuerpo original.`);
        return n;
    });
}
/** Encuentra una casilla libre desde la que un ataque con dash/salto/teletransporte alcance al blanco.
 * El dash recorre un camino ortogonal sin atravesar muros ni criaturas; los saltos
 * ignoran criaturas intermedias pero no muros, y el teletransporte solo valida la llegada.
 * El movimiento es parte de la acción y nunca consume los puntos de movimiento normal.
 */
/** IA simple y determinista para la criatura poseída. Nunca cambia su bando:
 * puede atacar aliados y enemigos indistintamente sin regalar la victoria al
 * bando original. El servidor ejecuta la acción, no el cliente del jugador. */
/** Una pausa de reacción (motor o arena) nunca se trata como un intento fallido. */
function esPausaReaccion(e) { return !(e instanceof Error) || e.pausa_reaccion === true; }
function resolverTurnoDescontrolado(c, actorId, rng) {
    let actor = c.miembros.find(m => m.id === actorId);
    if (!actor || !actor.transformacion?.descontrolada || !combatienteActivo(actor) || actor.accion_usada)
        return;
    const otros = () => c.miembros.filter(m => m.id !== actorId && combatienteActivo(m)).sort((u, v) => {
        const p = posicionesTablero(c), origen = p[actorId];
        return distanciaCasillas(origen, p[u.id]) - distanciaCasillas(origen, p[v.id]) || u.id.localeCompare(v.id);
    });
    const intentarAtacar = () => {
        const posibilidades = acciones(actor).filter(ac => ac.efecto.efecto === 'dano' && !ac.bloqueada && (actor.cooldowns[ac.id] || 0) <= 0 && phDisponibles(actor) >= (ac.efecto.coste_ph || 0) && !((ac.efecto.coste_fatiga || 0) > 0 && (actor.agotado || actor.fatiga + (ac.efecto.coste_fatiga || 0) > (estadisticas(actor).fatiga || 0))))
            .sort((u, v) => Number(v.id.startsWith('hab:')) - Number(u.id.startsWith('hab:')) || (v.efecto.cantidad || 0) * (v.efecto.caras || 0) - (u.efecto.cantidad || 0) * (u.efecto.caras || 0));
        for (const t of otros())
            for (const ac of posibilidades) {
                const p = posicionesTablero(c), area = ac.efecto.tablero;
                if (!area)
                    continue;
                if (area.forma === 'personalizada') {
                    if (!patronDelLanzador(area) && !alcanceVisibleEntreFichas(actor, p[actorId], {}, p[t.id], area.alcance, c.mapa))
                        continue;
                    const celdas = new Set(areaDesdeFicha(actor, p[actorId], p[t.id], area, dimensionesTablero(c), c.mapa).map(claveHuella));
                    if (!casillasHuella(t, p[t.id]).some(q => celdas.has(claveHuella(q))))
                        continue;
                }
                else if (!alcanceVisibleEntreFichas(actor, p[actorId], t, p[t.id], area.origen_area === 'lanzador' ? area.tamano : area.alcance, c.mapa))
                    continue;
                try {
                    if (area.movimiento_lanzador && !['aterrizaje', 'recorrido'].includes(area.origen_area || ''))
                        destinoAtaqueMovil(c, actor, t, area.movimiento_lanzador);
                    const n = actuarInterno(c, actorId, ac.id, t.id, rng, false, undefined, true);
                    Object.assign(c, n);
                    log(c, `${actor.nombre} poseído ataca sin distinguir aliados de enemigos: ${t.nombre}.`);
                    return true;
                }
                catch (e) {
                    if (esPausaReaccion(e))
                        throw e;
                    continue;
                }
            }
        return false;
    };
    if (intentarAtacar())
        return;
    // Si no llega con ninguna habilidad, se aproxima al personaje más cercano
    // utilizando las mismas reglas de movimiento y terreno que el resto.
    const objetivo = otros()[0];
    if (objetivo) {
        const p = posicionesTablero(c), origen = p[actorId], blanco = p[objetivo.id];
        const candidatos = casillasAlcanzables(c, actorId);
        const mejor = Object.entries(candidatos).map(([clave, coste]) => {
            const [x, y] = clave.split(',').map(Number), p = { x, y };
            return { p, coste, d: distanciaEntreFichas(actor, p, objetivo, blanco) };
        }).filter(x => x.d < distanciaEntreFichas(actor, origen, objetivo, blanco))
            .sort((a, b) => a.d - b.d || a.coste - b.coste || a.p.y - b.p.y || a.p.x - b.p.x)[0];
        if (mejor) {
            for (const miembro of c.miembros)
                miembro.posicion = p[miembro.id];
            actor.posicion = { ...mejor.p };
            actor.movimiento = { turno: actor.turnos, gastado: (actor.movimiento?.turno === actor.turnos ? actor.movimiento.gastado : 0) + mejor.coste };
            aplicarTerreno(c, actor, rng);
            log(c, `${actor.nombre} avanza automáticamente hacia ${objetivo.nombre}.`);
            if (actor.vida > 0 && intentarAtacar())
                return;
        }
    }
    actor = c.miembros.find(m => m.id === actorId);
    if (actor) {
        actor.accion_usada = true;
        log(c, `${actor.nombre} descontrolado no encuentra un objetivo al que golpear este turno.`);
    }
}
function candidatosAtaqueMovil(ficha, origen, m, dim, mapa, otras, reserva) {
    const ocupadas = new Set(otras.map(claveHuella));
    const libres = (p) => cabeHuella(reserva, p, dim, q => ocupadas.has(claveHuella(q)) || mapa?.celdas[claveHuella(q)] === 'muro');
    const dist = m.tipo === 'dash' ? distanciasMovimiento(origen, otras, dim.columnas, dim.filas, mapa, m.casillas, false, ficha, reserva) : undefined;
    const candidatos = [];
    for (let y = -m.casillas; y <= m.casillas; y++)
        for (let x = -m.casillas + Math.abs(y); x <= m.casillas - Math.abs(y); x++) {
            const p = origenDelBloque(ficha, origen, { x, y });
            const coste = dist && (x || y) ? dist[claveHuella(p)] : Math.abs(x) + Math.abs(y);
            if (coste === undefined || !libres(p))
                continue;
            if (m.tipo === 'salto' && !pasoSinMuros(reserva, origen, p, mapa))
                continue;
            candidatos.push({ p, coste });
        }
    return candidatos;
}
function pasoSinMuros(ficha, desde, hasta, mapa) {
    return casillasHuella(ficha, desde).every(p => lineaVisible(p, { x: p.x + hasta.x - desde.x, y: p.y + hasta.y - desde.y }, mapa));
}
function destinoAtaqueMovil(c, a, t, m) {
    if (m.tipo === 'carrera')
        throw Error('Una carrera debe utilizar el motor de trayectorias.');
    const posiciones = posicionesTablero(c), origen = posiciones[a.id], blanco = posiciones[t.id], mapa = mapaDe(c, a);
    if (!origen || !blanco)
        throw Error('La posición del atacante o del objetivo no existe.');
    const llega = (p) => alcanceVisibleEntreFichas(a, p, t, blanco, m.alcance_golpe, mapa);
    if (llega(origen))
        return { ...origen };
    const otras = casillasOtras(c.miembros, posiciones, a.id, mismoSitio(c, a));
    const candidatos = candidatosAtaqueMovil(a, origen, m, medidasDe(c, a), mapa, otras, huellaReserva(a)).filter(({ p }) => llega(p));
    candidatos.sort((u, v) => u.coste - v.coste || distanciaEntreFichas(a, u.p, t, blanco) - distanciaEntreFichas(a, v.p, t, blanco) || u.p.y - v.p.y || u.p.x - v.p.x);
    if (!candidatos.length)
        throw Error('No hay una casilla libre y alcanzable para ejecutar el movimiento del ataque.');
    return candidatos[0].p;
}
/** Calcula una embestida de recorrido o un aterrizaje antes de gastar la acción. */
export function planearAtaqueDeArea(ficha, origen, punto, t, dim, mapa, otras, reserva = huellaReserva(ficha), espejado = false) {
    const m = t.movimiento_lanzador;
    const meta = bloqueDe(ficha, origen, punto), cero = { x: 0, y: 0 };
    if (t.origen_area === 'recorrido') {
        const ocupadas = new Set(otras.map(claveHuella));
        const suelo = (p) => cabeHuella(reserva, p, dim, q => mapa?.celdas[claveHuella(q)] === 'muro');
        const pasos = Math.max(Math.abs(meta.x), Math.abs(meta.y));
        if (!pasos)
            throw Error('Elige hacia dónde correr.');
        const trayecto = [];
        let anterior = origen, bloque = cero, coste = 0, destino = origen;
        for (let i = 1; i <= Math.max(pasos, m.casillas); i++) {
            const siguiente = { x: Math.sign(meta.x) * Math.round(Math.abs(meta.x) * i / pasos), y: Math.sign(meta.y) * Math.round(Math.abs(meta.y) * i / pasos) };
            coste += distanciaCasillas(bloque, siguiente);
            if (coste > m.casillas)
                break;
            const p = origenDelBloque(ficha, origen, siguiente);
            if (!suelo(p) || !pasoSinMuros(reserva, anterior, p, mapa))
                break;
            trayecto.push(p);
            anterior = p;
            bloque = siguiente;
            if (casillasHuella(reserva, p).every(q => !ocupadas.has(claveHuella(q))))
                destino = p;
        }
        if (!trayecto.length)
            throw Error('Un muro bloquea la carrera.');
        const metaEnTablero = origenDelBloque(ficha, origen, meta);
        if (!trayecto.some(p => p.x === metaEnTablero.x && p.y === metaEnTablero.y) && distanciaCasillas(bloque, meta) > m.alcance_golpe)
            throw Error('La carrera no llega al objetivo.');
        return { destino, trayecto };
    }
    const d = (p) => distanciaCasillas(bloqueDe(ficha, origen, p), meta);
    const opciones = candidatosAtaqueMovil(ficha, origen, m, dim, mapa, otras, reserva);
    opciones.sort((u, v) => d(u.p) - d(v.p) || u.coste - v.coste || u.p.y - v.p.y || (espejado ? v.p.x - u.p.x : u.p.x - v.p.x));
    const elegido = opciones[0];
    if (!elegido || d(elegido.p) > 1)
        throw Error('No hay una casilla libre y alcanzable para aterrizar.');
    return { destino: elegido.p, trayecto: [elegido.p] };
}
export function areaAtaqueMovil(ficha, origen, punto, t, dim, plan, mapa, espejado = false) {
    if (t.origen_area === 'aterrizaje')
        return areaDesdeFicha(ficha, origen, plan.destino, t, dim, mapa, espejado);
    const m = t.movimiento_lanzador, ancho = m.ancho || 0, celdas = new Map();
    const agregar = (p) => { if (cabeHuella({}, p, dim, () => false))
        celdas.set(claveHuella(p), p); };
    for (const base of plan.trayecto)
        for (let dy = -ancho; dy <= ancho; dy++)
            for (let dx = -ancho; dx <= ancho; dx++) {
                if (Math.abs(dx) + Math.abs(dy) <= ancho)
                    casillasHuella(ficha, origenDelBloque(ficha, base, { x: dx, y: dy })).forEach(agregar);
            }
    if (distanciaAtaque(ficha, plan.trayecto[plan.trayecto.length - 1], {}, punto) <= m.alcance_golpe) {
        casillasHuella(ficha, origenDelBloque(ficha, origen, bloqueDe(ficha, origen, punto))).forEach(agregar);
    }
    if (t.forma === 'personalizada')
        areaDesdeFicha(ficha, origen, plan.destino, t, dim, mapa, espejado).forEach(agregar);
    return [...celdas.values()];
}
/** Presupuesto de acciones por turno alrededor de `actuarBase`.
 *  - Principal: la de siempre. Si el combatiente tiene más de una, al gastarla entera (sin ráfaga pendiente) se anota y,
 *    si le queda otra, `accion_usada` vuelve a `false`. Con una sola no se anota nada: los datos antiguos no cambian.
 *  - Adicional: solo en su turno, antes o después de la principal. Legendaria: dentro o fuera de su turno.
 *    Ninguna de las dos gasta la principal. */
export function definicionContencion(m) {
    return [...habilidadesDe(m), ...m.configuracion.pasivas || [], ...Object.values(piezas(m))].filter(h => !requisitosFuente(m, h).length).flatMap(h => h.efectos || []).find(e => e.solo_pasivo && e.contencion)?.contencion;
}
function comprobarContencion(c, m) {
    if (c.fase === 'preparacion' || m.contencion?.estado === 'liberada' || m.contencion?.estado === 'despertar_pendiente')
        return;
    const def = m.contencion?.def || definicionContencion(m);
    if (!def || validarContencion(def))
        return;
    if (situacionCombatiente(m) === 'muerto' || m.vida <= 0 && def.requiere_muerte_confirmada === false) {
        m.contencion = { estado: 'despertar_pendiente', turnos: m.contencion?.turnos || 0, def };
        log(c, `[GM] ${m.nombre}: la contención se rompe. El siguiente encuentro queda pendiente de preparación.`);
        return;
    }
    if (!m.contencion && m.vida * 100 <= maxVida(m) * def.umbral_pct) {
        m.contencion = { estado: 'agrietada', turnos: 0, def };
        if (def.animacion)
            encolarActivacion(c, { id: def.animacion }, m);
        log(c, `[GM] ${m.nombre}: la contención se agrieta.`);
    }
}
function desgasteContencion(c, m, rng) {
    if (!m.contencion || m.contencion.estado !== 'agrietada' || !m.contencion.def || m.vida <= 0)
        return;
    const { def } = m.contencion;
    m.contencion.turnos++;
    // El daño interno conserva su límite natural de vida y no entra en la cadena de ataques o reacciones.
    let daño = 0;
    for (let i = 0; i < m.contencion.turnos * def.dados_por_turno && daño < m.vida; i++)
        daño += rng(def.caras, 'Desgaste interno');
    const perdido = Math.min(m.vida, daño), resultado = danarTransformado(m, perdido);
    if (resultado.forma_rota)
        guardarVidaForma(m, 0);
    Object.assign(m, resultado.actor);
    if (def.animacion)
        encolarActivacion(c, { id: def.animacion }, m);
    log(c, `${m.nombre} sufre ${perdido} de daño interno.`);
    comprobarContencion(c, m);
}
export function liberarContencion(c, id) {
    return registrar(c, () => {
        const n = copia(c), m = n.miembros.find(x => x.id === id);
        if (!m || m.contencion || !combatienteActivo(m) || !definicionContencion(m))
            throw Error('La contención solo se puede liberar mientras está intacta.');
        m.contencion = { estado: 'liberada', turnos: 0 };
        log(n, `[GM] ${m.nombre}: se ha liberado la contención.`);
        return n;
    });
}
function ordenVigente(c, o) {
    const fuente = c.miembros.find(m => m.id === o.autor);
    return c.fase === 'en_curso' && o.vence > c.ronda && !!fuente && combatienteActivo(fuente) &&
        c.miembros.some(m => m.id === o.sujeto && combatienteActivo(m)) && (o.config.persiste_sin_fase || cumpleFase(fuente, o.fase));
}
function implantarOrden(c, a, t, e) {
    const config = e.orden_condicionada;
    const ordenes = (c.ordenes_condicionadas || []).filter(o => ordenVigente(c, o));
    if (ordenes.some(o => o.sujeto === t.id) || ordenes.filter(o => o.autor === a.id).length >= config.max_activas)
        throw Error('Ya existe una orden en el objetivo o se alcanzó el máximo de órdenes.');
    c.ordenes_condicionadas = [...ordenes, { autor: a.id, sujeto: t.id, vence: c.ronda + config.rondas, config, fase: e.requisito_forma }];
    log(c, `[GM] ${t.nombre} recibe una orden latente.`);
}
function resolverOrden(c, orden, actor, rng) {
    c.ordenes_condicionadas = c.ordenes_condicionadas.filter(o => o.sujeto !== actor.id);
    const s = orden.config.resistencia;
    if (s && salvacion(c, actor, s.cd, s.atributo, rng)) {
        log(c, `${actor.nombre} resiste la orden condicionada.`);
        return false;
    }
    return true;
}
function aplicarOrdenALanzar(c, actor, accion, objetivo, rng) {
    const e = accion.efecto;
    const disparador = e.efecto === 'dano' && requiereFichaApuntada(e) ? 'ataque' : accion.id.startsWith('hab:') || accion.id.startsWith('equipo:') ? 'tecnica' : null;
    const orden = c.ordenes_condicionadas?.find(o => o.sujeto === actor.id && o.config.disparador === disparador && ordenVigente(c, o));
    if (!orden)
        return;
    const n = copia(c), nueva = n.miembros.find(m => m.id === actor.id);
    if (!resolverOrden(n, orden, nueva, rng))
        return { c: n };
    if (orden.config.resultado === 'cancelar') {
        log(n, `${actor.nombre} interrumpe la técnica por una orden condicionada.`);
        return { c: n, cancela: true };
    }
    const posiciones = posicionesTablero(n), origen = posiciones[actor.id];
    const aliados = n.miembros.filter(t => t.bando === actor.bando && t.id !== actor.id && t.id !== objetivo && combatienteActivo(t) && mismoTablero(actor, t));
    const ataque = { ...accion, efecto: { ...e, tablero: { ...e.tablero, afecta: 'todos' } } };
    const destino = aliados.filter(t => !bloqueoObjetivoCombate(n, nueva, ataque, t))
        .sort((a, b) => distanciaAtaque(nueva, origen, a, posiciones[a.id]) - distanciaAtaque(nueva, origen, b, posiciones[b.id]) || a.id.localeCompare(b.id))[0];
    if (!destino) {
        log(n, `${actor.nombre} ejecuta su ataque: la orden no encuentra un aliado alcanzable.`);
        return { c: n };
    }
    log(n, `${actor.nombre} desvía el ataque hacia ${destino.nombre} por una orden condicionada.`);
    return { c: n, redirige: destino.id };
}
function actuarInterno(c, actorId, accionId, objetivoId, rng, forzar, centro, autonomo = false, potenciadores = []) {
    let canceloOrden = false;
    const base = (entrada, fueraDeTurno = false) => {
        const origen = entrada.miembros.find(m => m.id === actorId);
        const fuente = origen?.configuracion.progresion && !origen.rafaga ? acciones(origen).find(a => a.id === accionId)?.progreso_id : undefined;
        const accion = origen && entrada.ordenes_condicionadas?.length ? accionesEnCombate(entrada, origen).find(a => a.id === accionId) : undefined;
        const viable = origen && accion && !bloqueoAccion(accion, { ...origen, stats: estadisticas(origen), ph: phDisponibles(pagadorDe(entrada, origen)) }, true, presupuestoRestante(entrada, origen), forzar) &&
            !bloqueoObjetivoCombate(entrada, origen, accion, entrada.miembros.find(m => m.id === objetivoId), centro);
        const orden = viable && origen && accion && entrada.fase === 'en_curso' && (entrada.actual === actorId || fueraDeTurno) && combatienteActivo(origen) ? aplicarOrdenALanzar(entrada, origen, accion, objetivoId, rng) : undefined;
        if (orden?.cancela) {
            canceloOrden = true;
            delete orden.c.resultado;
            return orden.c;
        }
        const n = actuarBase(orden?.c || entrada, actorId, accionId, orden?.redirige || objetivoId, rng, forzar, orden?.redirige ? undefined : centro, autonomo, potenciadores, fueraDeTurno, !!orden?.redirige);
        if (orden?.redirige)
            n.objetivo_final = orden.redirige;
        if (fuente)
            progresar(n, n.miembros.find(m => m.id === actorId), 'uso', fuente);
        return n;
    };
    if (accionId.startsWith('sostener:'))
        return sostenerFoco(c, actorId, accionId, objetivoId, centro);
    if (accionId.startsWith(PREFIJO_INVOCAR))
        throw Error('La invocación se elige en su ventana.');
    const actor = c.miembros.find(m => m.id === actorId);
    // El turno automático de una criatura descontrolada no lleva cuentas de presupuesto.
    if (!actor || autonomo)
        return base(c);
    const tipo = /^(hab|equipo):/.test(accionId) ? acciones(actor).find(v => v.id === accionId)?.presupuesto || 'principal' : 'principal';
    const elegida = acciones(actor).find(v => v.id === accionId);
    if (elegida?.presupuesto === 'libre') {
        if (!combatienteActivo(actor) || actor.rafaga?.restantes || estaDominado(actor))
            throw Error('No puedes cambiar de fase ahora.');
        const n = base({ ...c, miembros: c.miembros.map(m => m.id === actorId ? { ...m, accion_usada: false } : m) });
        n.miembros.find(m => m.id === actorId).accion_usada = actor.accion_usada;
        return n;
    }
    if (tipo === 'libre')
        throw Error('Acción libre desconocida.');
    if (tipo === 'principal') {
        if (!actor.accion_usada && presupuestoRestante(c, actor).principal <= 0)
            throw Error('No le quedan acciones principales este turno.');
        const n = base(c), a = n.miembros.find(m => m.id === actorId);
        if (a)
            cerrarPrincipal(n, a);
        return n;
    }
    if (tipo === 'adicional' && (c.fase !== 'en_curso' || c.actual !== actorId))
        throw Error('Solo puede actuar el personaje de turno.');
    if (tipo === 'legendaria' && (c.fase !== 'en_curso' || !combatienteActivo(actor)))
        throw Error(`${actor.nombre} no puede usar acciones legendarias ahora.`);
    const quedan = presupuestoRestante(c, actor)[tipo];
    if (quedan <= 0)
        throw Error(tipo === 'adicional' ? 'No le quedan acciones adicionales este turno.' : 'No le quedan acciones legendarias esta ronda.');
    // Se ejecuta como si la principal estuviera libre y luego se restaura: ninguna de las dos la gasta.
    const n = base({ ...c, miembros: c.miembros.map(m => m.id === actorId ? { ...m, accion_usada: false } : m) }, tipo === 'legendaria');
    const a = n.miembros.find(m => m.id === actorId);
    a.accion_usada = actor.accion_usada;
    if (canceloOrden)
        return n;
    anotarGasto(n, a, tipo);
    log(n, `${a.nombre} usa una acción ${tipo} (quedan ${quedan - 1}).`);
    return n;
}
function actuarBase(c, actorId, accionId, objetivoId, rng, forzar, centro, autonomo, potenciadores, fueraDeTurno, redirigida = false) {
    const n = copia(c), a = n.miembros.find((m) => m.id === actorId);
    delete n.resultado;
    if (n.fase !== "en_curso" || (!fueraDeTurno && n.actual !== actorId) || !a || !combatienteActivo(a))
        throw Error("Solo puede actuar el personaje de turno.");
    if (a.transformacion?.descontrolada && !autonomo)
        throw Error('La criatura está fuera de control: su turno es automático.');
    const ojo = accionId.startsWith('hab:') || accionId.startsWith('equipo:') ? acciones(a).find(v => v.id === accionId) : undefined;
    if (ojo?.efecto.vision?.modo === 'abrir')
        return abrirOjo(n, a, ojo);
    // Ráfaga a medias: solo se puede seguir disparando (o moverse, que no pasa por aquí).
    const continua = !!a.rafaga && a.rafaga.restantes > 0;
    if (continua && accionId !== a.rafaga.accion)
        throw Error(`Ráfaga en curso (${a.rafaga.nombre}): dispara de nuevo o muévete.`);
    if (continua && potenciadores.length)
        throw Error('Los potenciadores se eligen en el primer disparo.');
    if (a.accion_usada && !continua)
        throw Error("Ya utilizó su acción.");
    if (accionId.startsWith('regla:')) {
        const clave = accionId.slice(6), entrada = reglasMotor(a).find(r => r.clave === clave);
        if (!entrada || entrada.regla.evento !== 'usar')
            throw Error('La regla activa no existe.');
        const t = n.miembros.find(m => m.id === objetivoId) || a;
        if (phDisponibles(a) < entrada.regla.coste_ph)
            throw Error('PH insuficientes.');
        const alcance = acciones(a).find(v => v.id === accionId)?.efecto.tablero;
        const posiciones = posicionesTablero(n);
        if (alcance && distanciaAtaque(a, posiciones[a.id], t, posiciones[t.id]) > alcance.alcance)
            throw Error('El destino está fuera del alcance de la habilidad.');
        if (!lineaEntreFichas(a, posiciones[a.id], t, posiciones[t.id], n.mapa))
            throw Error('Un muro bloquea la trayectoria.');
        ejecutarRegla(n, a, entrada.clave, entrada.regla, a, t, rng, undefined, 0, true);
        a.accion_usada = true;
        return n;
    }
    if (accionId === 'volver_forma') {
        if (!a.transformacion)
            throw Error('No hay transformación activa.');
        const vuelta = costeVuelta(a), cuerpo = { ...a, ...terminarTransformacion(a) }; /* el coste se paga con el cuerpo original: sus límites mandan */
        if (vuelta.fatiga && (a.agotado || a.fatiga + vuelta.fatiga > (estadisticas(cuerpo).fatiga || 0)))
            throw Error('Fatiga insuficiente para volver.');
        if (phDisponibles(cuerpo) < vuelta.ph)
            throw Error('PH insuficientes para volver.');
        guardarVidaForma(a);
        Object.assign(a, terminarTransformacion(a));
        a.ph -= vuelta.ph;
        a.fatiga += vuelta.fatiga;
        if (vuelta.fatiga)
            a.uso_fatiga = true;
        normalizar(a);
        a.accion_usada = true;
        log(n, `${a.nombre} vuelve a su cuerpo original.`);
        return n;
    }
    if (accionId === "guardia") {
        // Concepto básico «Guardia» (Apéndice D · B): por defecto +2 ARM hasta su siguiente turno, como siempre.
        const g = conceptosDe(a).guardia, manos = Object.values(piezas(a));
        if (g.condiciones.requiere_escudo && !manos.some(p => ['mano', 'dos_manos'].includes(p.slot_tipo || '') && (/escudo|broquel|rodela/i.test(p.nombre) || (p.stats.bloqueo || 0) > 0)))
            throw Error(`${g.nombre} requiere un escudo.`);
        if (g.condiciones.sin_dos_manos && (manos.some(p => p.slot_tipo === 'dos_manos') || a.arma?.efecto.arma_slot === 'dos_manos'))
            throw Error(`${g.nombre} no admite un arma a dos manos.`);
        if (phDisponibles(a) < g.coste.ph)
            throw Error('PH insuficientes.');
        const sf = estadisticas(a).fatiga || 0;
        if (g.coste.fatiga && (a.agotado || a.fatiga + g.coste.fatiga > sf))
            throw Error('Fatiga insuficiente.');
        a.ph = phDisponibles(a) - g.coste.ph;
        a.fatiga += g.coste.fatiga;
        if (g.coste.fatiga)
            a.uso_fatiga = true;
        const turnos = g.duracion.tipo === 'turnos' ? g.duracion.turnos : 1;
        const def = g.condiciones.inmovil ? { id: 'guardia', nombre: g.nombre, icono: 'escudo', categoria: 'fisico', duracion: g.duracion.tipo === 'turnos' ? { tipo: 'turnos', turnos } : { tipo: 'hasta_su_turno' }, efectos: [{ tipo: 'bonos', bonos: g.bonos }, { tipo: 'modificador_movimiento', modo: 'cero' }] } : undefined;
        estado(a, "guardia", g.nombre, turnos, { ...g.bonos }, { ...(g.duracion.tipo === 'hasta_su_turno' ? { inicio: true } : {}), ...(def ? { def } : {}) });
        if (g !== GUARDIA_BASE)
            log(n, `${a.nombre} se pone en guardia: ${g.nombre}.`);
        a.accion_usada = true;
        return n;
    }
    const act = acciones(a).find((v) => v.id === accionId);
    if (act && vozNiega(a.voz_artefacto, act))
        throw Error('La voz del artefacto te lo niega.');
    if (!act)
        throw Error("La acción no existe.");
    if (act.efecto.usos_encuentro && (a.usos_accion?.[act.id] || 0) >= act.efecto.usos_encuentro && !a.rafaga)
        throw Error("Sin usos en este encuentro.");
    if (act.efecto.remoto && !visibleRemoto(a, act.efecto))
        throw Error(act.efecto.remoto.requiere === 'unido' ? "Solo con el objeto unido." : "Necesita el objeto separado.");
    if (act.efecto.manifestacion) {
        if ((a.cooldowns[act.id] || 0) > 0)
            throw Error("Habilidad en enfriamiento.");
        return separarManifestacion(n, a, act, centro, rng);
    }
    // Las opciones de una transformación por grafo («accion>forma») comparten el enfriamiento de su acción.
    if (!continua && (a.cooldowns[act.id.split(">")[0]] || 0) > 0)
        throw Error("Habilidad en enfriamiento.");
    if (act.efecto.efecto === "transformacion") {
        const d = act.efecto.transformacion;
        if (!d)
            throw Error("Transformación sin configurar.");
        if (act.bloqueada)
            throw Error(act.bloqueada);
        if (act.forma_destino !== undefined) {
            if (act.bloqueada)
                throw Error(act.bloqueada);
            const destino = act.forma_destino, ph = act.efecto.coste_ph || 0, fatiga = act.efecto.coste_fatiga || 0;
            if (fatiga && (a.agotado || a.fatiga + fatiga > (estadisticas(a).fatiga || 0)))
                throw Error("Fatiga insuficiente para transformarse.");
            if (phDisponibles(a) < ph)
                throw Error("PH insuficientes.");
            const nombre = d.etapas.find(x => x.id === destino)?.nombre || destino;
            if (d.tipo === 'forma' && a.vidas_formas?.[claveVidaForma(d.id, destino)] === 0)
                throw Error('Forma rota: no puede volver a ella en este encuentro.');
            if (a.transformacion) {
                const vidaSaliente = a.vida, origen = a.transformacion.etapa_id;
                const cambio = cambiarEtapaTransformacion(a, d, destino);
                if (!aplicarFormaConEspacio(n, a, { ...cambio, ph: cambio.ph - ph }, rng))
                    throw Error('No hay espacio para esa transformación.');
                a.vidas_formas = { ...a.vidas_formas, ...(d.tipo === 'forma' ? { [claveVidaForma(d.id, origen)]: vidaSaliente } : {}) };
                restaurarVidaForma(a, d, destino);
                log(n, `${a.nombre} cambia a ${nombre}.`);
            }
            else {
                // El cambio libre se puede repetir; solo la entrada a una cadena («uno») se marca como usada,
                // por destino, para que usar una parte del grafo no gaste la otra (ver opcionesDeForma).
                const usadas = a.transformaciones_usadas || [], libre = { ...a, transformaciones_usadas: usadas.filter(x => x !== d.id) };
                if (!aplicarFormaConEspacio(n, a, activarTransformacion(libre, { ...d, coste_ph: ph, duracion_turnos: act.efecto.duracion || d.duracion_turnos }, destino), rng))
                    throw Error('No hay espacio para esa transformación.');
                const entrada = transicionEntre(migrarTransformacion(d), ID_REALIDAD, destino);
                a.transformaciones_usadas = entrada?.sentido === 'uno' ? [...usadas.filter(x => x !== d.id), usoCadena(d.id, destino)] : usadas.filter(x => x !== d.id);
                restaurarVidaForma(a, d, destino);
                log(n, `${a.nombre} activa ${d.nombre}: ${nombre}.`);
            }
            a.fatiga += fatiga;
            if (fatiga)
                a.uso_fatiga = true;
        }
        else {
            if (!a.transformacion) {
                const fatiga = act.efecto.coste_fatiga || 0;
                if (fatiga && (a.agotado || a.fatiga + fatiga > (estadisticas(a).fatiga || 0)))
                    throw Error("Fatiga insuficiente para transformarse.");
                a.fatiga += fatiga;
                if (fatiga)
                    a.uso_fatiga = true;
            }
            if (a.transformacion) {
                if (a.transformacion.definicion_id !== d.id)
                    throw Error("Otra transformación está activa.");
                const indice = d.etapas.findIndex(x => x.id === a.transformacion?.etapa_id);
                if (indice < 0 || indice === d.etapas.length - 1)
                    throw Error("No hay otra etapa.");
                if (d.etapas[indice + 1].descontrolada)
                    throw Error('Esta etapa solo puede activarse tras fallar la salvación de posesión.');
                if (!aplicarFormaConEspacio(n, a, cambiarEtapaTransformacion(a, d, d.etapas[indice + 1].id), rng))
                    throw Error('No hay espacio para esa transformación.');
                log(n, `${a.nombre} avanza a ${d.etapas[indice + 1].nombre}.`);
            }
            else {
                if (a.transformaciones_usadas?.includes(d.id))
                    throw Error("Transformación ya utilizada en esta partida.");
                if (phDisponibles(a) < (act.efecto.coste_ph || 0))
                    throw Error("PH insuficientes.");
                if (!aplicarFormaConEspacio(n, a, activarTransformacion(a, { ...d, coste_ph: act.efecto.coste_ph, duracion_turnos: act.efecto.duracion || d.duracion_turnos }), rng))
                    throw Error('No hay espacio para esa transformación.');
                log(n, `${a.nombre} activa ${d.nombre}.`);
            }
        }
        if (a.transformacion && !a.transformacion.creado_turno)
            a.transformacion.creado_turno = a.turnos;
        if (a.transformacion && d.etapas.some(e => e.mantenimiento)) {
            a.desgaste_etapas ||= {};
            if (!a.desgaste_etapas[d.id])
                a.desgaste_etapas[d.id] = { maximo_base: maxVida(a), turnos: 0, merma: 0, ultimo_turno: a.turnos };
        }
        // Una reacción al daño de crecimiento puede romper la forma ya aplicada.
        if (a.transformacion && !a.transformacion.etapa_id)
            throw Error('Etapa inválida.');
        if (act.enfriamiento)
            a.cooldowns[act.id.split(">")[0]] = act.enfriamiento + 1;
        a.accion_usada = true;
        normalizar(a);
        return n;
    }
    let e = act.efecto;
    if (redirigida && e.tablero)
        e = { ...e, tablero: { ...e.tablero, afecta: 'todos' } };
    if (selloMagico(a) && esMagica(e))
        throw Error('El colapso energético bloquea las habilidades mágicas.');
    if (e.requiere_zona && !continua && !(n.zonas || []).some(z => z.creador === a.id && z.def.id === e.requiere_zona))
        throw Error(`${act.nombre} necesita una zona activa: ${e.requiere_zona.replace(/_/g, ' ')}.`);
    if (e.remoto && !continua && (e.remoto.reunir || e.remoto.intercambiar) && !manifestacionDe(n, a))
        throw Error(`${act.nombre} necesita el objeto separado.`);
    if (e.remoto?.reunir === 'antes' && !continua)
        reunirPorTeletransporte(n, a, rng);
    if (e.remoto?.intercambiar && !continua)
        intercambiarConManifestacion(n, a);
    const disparos = disparosRafaga(e);
    if (e.rafaga && !disparos)
        throw Error("El ataque múltiple solo es para acciones de daño.");
    if (disparos) {
        if (!Number.isInteger(disparos) || disparos < 2 || disparos > 20)
            throw Error("Un ataque múltiple necesita entre 2 y 20 dados (uno por disparo).");
        if (e.tablero && e.tablero.forma !== "individual")
            throw Error("Cada disparo de un ataque múltiple va a un solo objetivo: usa alcance individual.");
        // Cada disparo es un ataque de un dado con su propia tirada para impactar.
        e = { ...e, cantidad: 1 };
    }
    // Potenciadores de rasgos (Apéndice C): el coste se paga una vez; los componentes se suman a la técnica.
    let extra = { ph: 0, fatiga: 0, recursos: [] };
    if (potenciadores.length) {
        if (e.efecto !== "dano")
            throw Error("Solo las técnicas de daño aceptan potenciadores.");
        const r = potenciar(e, rasgosDe(a), potenciadores);
        e = { ...r.efecto, ...(r.estados.length ? { estados_potenciador: r.estados } : {}), ...(r.capas.length ? { capas_potenciador: r.capas } : {}) };
        extra = r.coste;
        for (const capa of r.capas)
            if (capa.momento === 'lanzar')
                encolarActivacion(n, capa, a);
        for (const p of extra.recursos) {
            const d = recursosDe(a).find(x => x.id === p.id);
            if (!d || saldoRecurso(a, d) < p.cantidad)
                throw Error(`${p.nombre}: saldo insuficiente.`);
        }
    }
    const s = estadisticas(a), coste = continua ? 0 : (e.coste_ph || 0) + extra.ph, fatiga = continua ? 0 : (e.coste_fatiga || 0) + extra.fatiga, t = n.miembros.find((m) => m.id === objetivoId);
    if (coste > 0 && (s.silencio_ph || 0) > 0)
        throw Error('Silencio del Núcleo impide gastar PH.');
    const pagador = pagadorDe(n, a);
    const propia = t && !continua && e.conexion?.cable && manifestacionDe(n, a)?.id === t.id ? t : undefined;
    if (propia) {
        const accionCable = { ...act, objetivos_excepcion: [propia.id] };
        const fallo = bloqueoObjetivoCombate(n, a, accionCable, propia);
        if (fallo)
            throw Error(fallo);
        if (phDisponibles(pagador) < coste)
            throw Error('PH insuficientes.');
        if (fatiga && (a.agotado || a.fatiga + fatiga > (s.fatiga || 0)))
            throw Error('Fatiga insuficiente.');
        pagador.ph = phDisponibles(pagador) - coste;
        a.fatiga += fatiga;
        if (fatiga)
            a.uso_fatiga = true;
        a.accion_usada = true;
        if (act.enfriamiento)
            a.cooldowns[act.id] = act.enfriamiento + 1;
        if (e.usos_encuentro)
            a.usos_accion = { ...a.usos_accion, [act.id]: (a.usos_accion?.[act.id] || 0) + 1 };
        log(n, `${act.nombre}: coste ${coste} PH.`);
        tenderCable(n, a, propia, e.conexion);
        return n;
    }
    if (e.dimension) {
        if (phDisponibles(pagador) < coste)
            throw Error('PH insuficientes.');
        if (fatiga && (a.agotado || a.fatiga + fatiga > (s.fatiga || 0)))
            throw Error('Fatiga insuficiente.');
        usarDimension(n, a, t, e, rng);
        pagador.ph = phDisponibles(pagador) - coste;
        a.fatiga += fatiga;
        if (fatiga)
            a.uso_fatiga = true;
        a.accion_usada = true;
        if (act.enfriamiento)
            a.cooldowns[act.id] = act.enfriamiento + 1;
        if (e.usos_encuentro)
            a.usos_accion = { ...a.usos_accion, [act.id]: (a.usos_accion?.[act.id] || 0) + 1 };
        return n;
    }
    if (e.descarga && !continua && !(t && (n.conexiones || []).some(k => k.tipo === 'objetivo' && k.clave === e.descarga.clave && k.origen === a.id && k.destino === t.id)))
        throw Error(`${act.nombre} solo puede dirigirse a un objetivo conectado.`);
    const tactica = e.tablero;
    const remota = !!tactica && ['manifestacion', 'corredor', 'dos_emisores'].includes(tactica.origen_area || '');
    if (tactica) {
        const fallo = validarTactica(e);
        if (fallo)
            throw Error(fallo);
    }
    const posiciones = posicionesTablero(n), origen = posiciones[a.id];
    // Pisos: el objetivo (o el piso elegido al apuntar una casilla) decide a qué piso llega el efecto.
    if (t && t.id !== a.id && !mismoTablero(a, t) && !e.dimension)
        throw Error(`${t.nombre} está en otra dimensión: no lo alcanzas.`);
    const capaA = pisoDe(n, a), otro = !!t && t.id !== a.id;
    const capaObjetivo = capaA && ((otro && tactica?.forma === 'individual' ? pisoDe(n, t) : centro?.capa) || (otro ? pisoDe(n, t) : capaA));
    if (capaA && capaObjetivo && capaObjetivo !== capaA && tactica?.origen_area !== 'lanzador') {
        const oculto = otro && ocultoEnNubes(n.mapa, capaObjetivo, casillasHuella(t, posiciones[t.id]).map(claveHuella));
        const fallo = bloqueoPisosAccion(capaA, capaObjetivo, e, oculto);
        if (fallo)
            throw Error(fallo);
    }
    const mapaA = mapaDe(n, a), mapaArea = a.en_dimension ? mapaA : mapaDeCapa(n.mapa, capaObjetivo), enPiso = (m) => mismoTablero(a, m) && (!capaObjetivo || pisoDe(n, m) === capaObjetivo);
    const objetivoEnAlcance = t && tactica && casillasHuella(t, posiciones[t.id])
        .filter(q => alcanceVisibleEntreFichas(a, origen, {}, q, tactica.alcance, mapaA))
        .sort((p, q) => distanciaAtaque(a, origen, {}, p) - distanciaAtaque(a, origen, {}, q) || distanciaEntreFichas(a, origen, {}, p) - distanciaEntreFichas(a, origen, {}, q))[0];
    const patron = patronDelLanzador(tactica);
    const apuntaPatron = patron && tactica?.patron?.orientacion === 'apuntar';
    const apuntado = apuntaPatron ? (centro || (t && t.id !== a.id ? posiciones[t.id] : undefined))
        : tactica?.origen_area === 'lanzador' ? origen : centro || objetivoEnAlcance || (t ? posiciones[t.id] : undefined);
    const dimensiones = a.en_dimension ? medidasDe(n, a) : dimensionesTablero(n);
    const requiereAreaMovil = tactica?.origen_area === 'aterrizaje' || tactica?.origen_area === 'recorrido';
    const plan = requiereAreaMovil && tactica?.movimiento_lanzador && apuntado ? planearAtaqueDeArea(a, origen, apuntado, tactica, dimensiones, mapaA, casillasOtras(n.miembros, posiciones, a.id, mismoSitio(n, a))) : undefined;
    let punto = patron ? origen : tactica?.origen_area === 'aterrizaje' && plan ? plan.destino : apuntado;
    let objetivos = t ? [t] : [];
    let areaZona;
    const geometria = e.vfx?.secuencia && origen ? {
        origen, objetivo: apuntado ?? (t && posiciones[t.id]), patron: patron || tactica?.forma === 'linea' || tactica?.origen_area === 'recorrido',
        girar: apuntaPatron, tablero: dimensiones, impactos: [],
    } : undefined;
    if (geometria)
        geometriaPendiente.set(n, geometria);
    if (e.portal && tactica && apuntado) {
        const destino = origenDelBloque(a, origen, bloqueDe(a, origen, apuntado));
        if (!alcanceVisibleEntreFichas(a, origen, {}, apuntado, tactica.alcance, mapaA) || !cabeFichaEn(n, a, destino, posiciones))
            throw Error('El umbral necesita una casilla libre visible dentro del alcance.');
        if (phDisponibles(a) < coste)
            throw Error('PH insuficientes.');
        a.ph = phDisponibles(a) - coste;
        a.posicion = destino;
        a.accion_usada = true;
        aplicarTerreno(n, a, rng);
        log(n, a.nombre + ' cruza el Umbral Espacial.');
        return n;
    }
    const dash = e.efecto === 'desplazamiento';
    if (dash && (!centro || !tactica || !Number.isInteger(tactica.alcance) || tactica.alcance < 1 || tactica.alcance > 30 || !casillasAlcanzables(n, a.id, tactica.alcance)[centro.x + ',' + centro.y]))
        throw Error('Elige una casilla libre y alcanzable para el dash.');
    if (tactica && remota) {
        // Áreas de dos emisores: centradas en la manifestación, en el corredor entre ambos o en casillas alternas.
        const emisor = a.manifestacion ? a : manifestacionDe(n, a);
        const pm = emisor ? posiciones[emisor.id] : undefined;
        if (tactica.origen_area !== 'dos_emisores' && (!pm || emisor === a && tactica.origen_area === 'corredor'))
            throw Error(`${act.nombre} necesita el objeto separado.`);
        const forma = { ...tactica, origen_area: 'objetivo' };
        let area;
        if (tactica.origen_area === 'manifestacion')
            area = areaDesdeFicha(emisor, pm, pm, forma, dimensiones);
        else if (tactica.origen_area === 'corredor')
            area = casillasCorredor(origen, pm, tactica.ancho_corredor ?? 1, dimensiones);
        else {
            const par = tactica.paridad;
            const sinEmisor = (c0, celdas) => par.incluye_emisor ? celdas : celdas.filter(p => p.x !== c0.x || p.y !== c0.y);
            area = sinEmisor(origen, filtrarParidad(areaDesdeFicha(a, origen, origen, forma, dimensiones), par.portador, par.referencia, origen));
            if (pm && emisor !== a)
                area = [...area, ...sinEmisor(pm, filtrarParidad(areaDesdeFicha(emisor, pm, pm, forma, dimensiones), opuesta(par.portador), par.referencia, pm))];
        }
        area = [...new Map(area.filter(p => n.mapa?.celdas[claveHuella(p)] !== 'muro').map(p => [claveHuella(p), p])).values()];
        areasPendientes.set(n, area);
        if (geometria)
            geometria.area = area;
        const celdas = new Set(area.map(claveHuella));
        const excluidos = new Set(e.efecto === 'dano' ? [a.id, emisor?.id, a.manifestacion?.portador].filter((x) => !!x) : [emisor && emisor !== a ? emisor.id : ''].filter(Boolean));
        objetivos = n.miembros.filter(m => !excluidos.has(m.id) && !m.manifestacion?.unida && enPiso(m) && (m.vida > 0 || e.efecto === 'curacion' && situacionCombatiente(m) !== 'muerto')
            && (e.efecto !== 'dano' || objetivoDelArea(a, m, e)) && (e.efecto === 'dano' || objetivoDelArea(a, m, { ...e, tablero: { ...tactica, forma: 'individual' } }))
            && !!posiciones[m.id] && casillasHuella(m, posiciones[m.id]).some(q => celdas.has(claveHuella(q))));
        if (e.zona) {
            areaZona = area;
            if (e.zona.solo_zona)
                objetivos = [];
        }
        if (!objetivos.length && !e.zona && !e.remoto?.reunir)
            throw Error('No hay objetivos válidos en el área.');
        for (const m of n.miembros)
            m.posicion = posiciones[m.id];
        punto = pm || origen;
        const centroArea = punto;
        objetivos.sort((u, v) => distanciaCasillas(posiciones[u.id], centroArea) - distanciaCasillas(posiciones[v.id], centroArea) || u.id.localeCompare(v.id));
    }
    else if (tactica && !dash) {
        if (apuntaPatron && (!apuntado || !origen || (distanciaAtaque(a, origen, {}, apuntado) === 0) || !cabeHuella({}, apuntado, dimensiones, () => false)))
            throw Error('Elige una casilla para orientar el patrón desde el lanzador.');
        if (!apuntado || (!patron && (!cabeHuella({}, apuntado, dimensiones, () => false) || distanciaAtaque(a, origen, {}, apuntado) > tactica.alcance)))
            throw Error('El destino está fuera del alcance de la habilidad.');
        if (!patron && !alcanceVisibleEntreFichas(a, origen, {}, apuntado, tactica.alcance, mapaA))
            throw Error('Un muro bloquea la trayectoria.');
        if (!punto || requiereAreaMovil && !plan)
            throw Error('No hay un destino válido para el movimiento ofensivo.');
        const area = plan ? areaAtaqueMovil(a, origen, apuntado, tactica, dimensiones, plan, mapaArea)
            : areaDesdeFicha(a, origen, patron ? apuntado : punto, tactica, dimensiones, mapaArea);
        areasPendientes.set(n, area);
        if (geometria)
            geometria.area = area;
        const celdas = new Set(area.map(claveHuella));
        objetivos = n.miembros.filter(m => {
            const p = m.id === a.id && plan ? plan.destino : posiciones[m.id];
            return !(e.suelo && capaCombatiente(m) === 'aire') && enPiso(m) && (m.vida > 0 || e.efecto === 'curacion' && situacionCombatiente(m) !== 'muerto')
                && objetivoDelArea(a, m, e) && casillasHuella(m, p).some(q => celdas.has(claveHuella(q)));
        });
        if (e.zona) {
            areaZona = area;
            if (e.zona.solo_zona)
                objetivos = [];
        }
        if (!objetivos.length && !e.zona && !e.remoto?.reunir)
            throw Error('No hay objetivos válidos en el área.');
        for (const m of n.miembros)
            m.posicion = posiciones[m.id];
        objetivos.sort((u, v) => tactica.origen_area === 'recorrido'
            ? distanciaCasillas(posiciones[u.id], origen) - distanciaCasillas(posiciones[v.id], origen) || u.id.localeCompare(v.id)
            : (e.efecto === 'dano' && tactica.forma !== 'individual' ? Number(u.id === a.id) - Number(v.id === a.id) : 0) || distanciaCasillas(posiciones[u.id], punto) - distanciaCasillas(posiciones[v.id], punto) || u.id.localeCompare(v.id));
    }
    // Movimiento forzado con «no ataca a la fuente» (Asustado): ni de frente ni dentro de un área.
    const temidos = a.estados.filter(s => s.fuente && primitivas(definicionDe(s), 'movimiento_forzado').some(p => p.no_ataca_fuente)).map(s => s.fuente);
    if (temidos.length && e.efecto === 'dano') {
        if (t && temidos.includes(t.id) && !tactica?.forma || t && temidos.includes(t.id) && tactica?.forma === 'individual')
            throw Error(`${a.nombre} está asustado: no puede atacar a su fuente.`);
        objetivos = objetivos.filter(o => !temidos.includes(o.id));
        if (tactica && !objetivos.length)
            throw Error('No hay objetivos válidos en el área.');
    }
    if (e.requiere_dominio) {
        const d = dominioDe(a), sometidos = a.dominio_activo?.controlados || [];
        if (!d || !origen || a.en_dimension)
            throw Error('Esta técnica requiere un dominio activo.');
        const celdas = new Set(casillasDominio(origen, d, dimensiones));
        if (!punto || !celdas.has(claveHuella(punto)))
            throw Error('Apunta dentro del dominio activo.');
        objetivos = objetivos.filter(o => sometidos.includes(o.id) && casillasHuella(o, posiciones[o.id]).some(q => celdas.has(claveHuella(q))));
        if (!objetivos.length)
            throw Error('No hay objetivos sometidos en esta parte del dominio.');
    }
    if (e.contacto_visual && objetivos.some(t => !contactoEntre(n, a, t, posiciones)))
        throw Error('Se requiere contacto visual mutuo.');
    if (e.requiere_control_fuente && objetivos.some(t => controlDe(t)?.fuente !== a.id))
        throw Error('El objetivo debe estar bajo tu control.');
    if (e.requiere_punto_debil && objetivos.some(t => !golpeOcular(n, a, t)))
        throw Error('Ataca desde una dirección débil visible.');
    const picado = ataqueEnVuelo(capaCombatiente(a), e) === 'picado';
    if (picado && !destinoDelPicado(n, a, origen))
        throw Error('Necesitas una casilla libre cerca para aterrizar después del ataque.');
    if (typeof coste !== 'number' || !Number.isFinite(coste) || coste < 0)
        throw Error('Coste de PH inválido.');
    if (phDisponibles(pagador) < coste)
        throw Error("PH insuficientes.");
    pagador.ph = phDisponibles(pagador);
    if (e.efecto !== "crear_arma" && !t && !tactica && !e.remoto?.intercambiar)
        throw Error("Elige un objetivo.");
    const forzando = fatiga > 0 && (a.agotado || a.fatiga + fatiga > (s.fatiga || 0));
    const desviar = e.efecto === 'dano' && tactica && apuntado && !plan && !continua && !e.zona && !e.cadena && !e.conexion && !e.descarga &&
        !patron && (!tactica.origen_area || tactica.origen_area === 'objetivo') && tiene(a, 'disonancia_perceptiva');
    if (desviar) {
        const celdas = areaDesde(apuntado, apuntado, { ...tactica, forma: 'circulo', tamano: 2 }, dimensiones);
        const desvio = celdas.find(p => (p.x !== apuntado.x || p.y !== apuntado.y) && mapaA?.celdas[claveHuella(p)] !== 'muro' &&
            alcanceVisibleEntreFichas(a, origen, {}, p, tactica.alcance, mapaA));
        if (desvio) {
            quitarEstado(a, 'disonancia_perceptiva');
            punto = desvio;
            impactoPendiente.set(n, desvio);
            const area = areaDesdeFicha(a, origen, desvio, tactica, dimensiones, mapaArea);
            areasPendientes.set(n, area);
            if (geometria) {
                geometria.area = area;
                geometria.objetivo = desvio;
            }
            const claves = new Set(area.map(claveHuella));
            objetivos = n.miembros.filter(m => combatienteActivo(m) && enPiso(m) && !(e.suelo && capaCombatiente(m) === 'aire') && objetivoDelArea(a, m, e) &&
                casillasHuella(m, posiciones[m.id]).some(p => claves.has(claveHuella(p))));
            if (objetivos.length === 1)
                n.objetivo_final = objetivos[0].id;
            log(n, `${a.nombre}: la falsa percepción desvía el ataque a (${desvio.x + 1}, ${desvio.y + 1}).`);
        }
    }
    if (forzando && !forzar)
        throw Error("Agotamiento: activa Forzar natural para usarla sufriendo 1d4 de daño.");
    if (e.recurso && !continua) {
        const { nombre, inicial, cambio } = e.recurso;
        if (!nombre.trim() || !Number.isSafeInteger(inicial) || inicial < 0 || !Number.isSafeInteger(cambio))
            throw Error('Recurso inválido.');
        const recursos = a.recursos_especiales ??= {};
        const previo = Object.hasOwn(recursos, nombre) ? recursos[nombre] : inicial;
        if (e.recurso.descargar) {
            if (e.efecto !== 'dano' || previo < 1)
                throw Error('Necesitas energía almacenada para descargarla.');
            e = { ...e, modificador: e.modificador + previo };
            log(n, 'Descarga de ' + previo + ' puntos de ' + nombre + '.');
        }
        // Si un rasgo define un recurso con esta misma clave, comparte su saldo y no supera su tope.
        const definido = recursosDe(a).find(d => d.id === nombre);
        const saldo = e.recurso?.descargar ? 0 : definido && cambio > 0 ? Math.min(topeRecurso(definido, s), previo + cambio) : previo + cambio;
        if (saldo < 0)
            throw Error((definido?.nombre || nombre) + ': saldo insuficiente.');
        a.recursos_especiales = { ...recursos, [nombre]: saldo };
        log(n, (definido?.nombre || nombre) + ': ' + saldo + (definido ? '/' + topeRecurso(definido, s) : ''));
    }
    for (const p of extra.recursos) {
        const d = recursosDe(a).find(x => x.id === p.id);
        a.recursos_especiales = { ...a.recursos_especiales, [d.id]: gastarRecurso(d, saldoRecurso(a, d), p.cantidad) };
        log(n, `${a.nombre} gasta ${p.cantidad} ${d.nombre} (quedan ${a.recursos_especiales[d.id]}).`);
    }
    pagador.ph -= coste;
    if (!continua)
        cobrarVidaObjeto(n, a, act, rng);
    if (coste > 0 && (s.retribucion || 0) > 0) {
        const golpe = Math.min(6, coste);
        Object.assign(a, danarTransformado(a, golpe).actor);
        log(n, 'Retribución Universal causa ' + golpe + ' de daño.');
        if (a.vida <= 0) {
            a.accion_usada = true;
            return n;
        }
    }
    a.fatiga = Math.min(s.fatiga || 0, a.fatiga + fatiga);
    if (fatiga)
        a.uso_fatiga = true;
    a.accion_usada = true;
    if (fatiga && a.fatiga >= (s.fatiga || 0))
        a.agotado = true;
    if (act.enfriamiento && !continua)
        a.cooldowns[act.id] = act.enfriamiento + 1;
    if (e.usos_encuentro && !continua)
        a.usos_accion = { ...a.usos_accion, [act.id]: (a.usos_accion?.[act.id] || 0) + 1 };
    if (disparos) {
        const restantes = continua ? a.rafaga.restantes - 1 : disparos - 1;
        const numero = disparos - restantes;
        if (restantes > 0)
            a.rafaga = { accion: act.id, nombre: act.nombre, total: disparos, restantes };
        else
            delete a.rafaga;
        log(n, `${act.nombre}: disparo ${numero} de ${disparos}${t ? ` contra ${t.nombre}` : ""}.`);
    }
    if (forzando) {
        const v = dados(n, 1, 4, rng, "Daño por agotamiento", "Daño por agotamiento");
        Object.assign(a, danarTransformado(a, v).actor);
        if (!a.vida) {
            log(n, `${a.nombre} cae por agotamiento antes de ejecutar la habilidad.`);
            return n;
        }
    }
    if (!continua)
        log(n, `${act.nombre}: coste ${coste} PH y ${fatiga} Fatiga${pagador !== a ? ` (paga ${pagador.nombre})` : ''}.`);
    if (e.remoto?.intercambiar && !tactica && !t)
        return n;
    // Misma frase que la vista previa del menú de potenciadores: lo previsto y lo registrado coinciden.
    if (potenciadores.length)
        log(n, `Técnica potenciada: ${describirPotenciado(e.nombre || act.nombre, e, extra)}.`);
    eventoRecurso(n, a, "usar_etiqueta", etiquetasDe(e));
    if (!continua && resolverDeclaracionEnergetica(n, a, act, e, rng)) {
        delete a.rafaga;
        return n;
    }
    if (e.vision?.modo === 'con_accion')
        activarVision(n, a, e);
    if (dash && centro) {
        for (const m of n.miembros)
            m.posicion = posiciones[m.id];
        a.posicion = { ...centro };
        aplicarTerreno(n, a, rng);
        log(n, a.nombre + ' se desplaza sin gastar movimiento.');
        return n;
    }
    if (tactica?.movimiento_lanzador) {
        const blanco = t && objetivos.some(m => m.id === t.id) ? t : objetivos[0];
        const destino = plan?.destino || (blanco && combatienteActivo(blanco) ? destinoAtaqueMovil(n, a, blanco, tactica.movimiento_lanzador) : undefined);
        if (!destino)
            throw Error('Elige un destino válido para el movimiento ofensivo.');
        const previo = posicionesTablero(n)[a.id];
        a.posicion = { ...destino };
        const recorrido = distanciaAtaque(a, previo, {}, destino);
        if (recorrido) {
            log(n, `${a.nombre}: ${tactica.movimiento_lanzador.tipo} ${recorrido} casillas hasta (${destino.x + 1}, ${destino.y + 1}) antes de golpear.`);
            aplicarTerreno(n, a, rng);
        }
        if (a.vida <= 0)
            return n;
    }
    if (e.aprendizaje) {
        const objetivo = objetivos[0], clave = objetivo && a.hechizos_observados?.[objetivo.id];
        const fuente = objetivo?.configuracion.habilidades?.find(h => (h.forja_id || h.id) === clave);
        if (!clave || !fuente)
            throw Error('Selecciona al lanzador de un hechizo que hayas visto durante este encuentro.');
        if (requisitosFuente(a, fuente).length)
            throw Error('Faltan requisitos para aprender este hechizo.');
        if (a.configuracion.habilidades?.some(h => (h.forja_id || h.id) === clave))
            throw Error('Ya conoces ese hechizo.');
        const { cd, bono } = e.aprendizaje;
        if (!Number.isInteger(cd) || cd < 1 || cd > 100 || !Number.isInteger(bono) || Math.abs(bono) > 100)
            throw Error('Aprendizaje sin una CD válida.');
        const tirada = rng(20, "Aprendizaje");
        log(n, a.nombre + ' intenta aprender ' + fuente.nombre + ': ' + tirada + ' + ' + bono + ' contra CD ' + cd + '.');
        if (tirada + bono >= cd) {
            a.configuracion.habilidades = [...(a.configuracion.habilidades || []), { ...copia(fuente), id: clave, forja_id: clave }];
            a.hechizos_aprendidos = [...new Set([...(a.hechizos_aprendidos || []), clave])];
            log(n, a.nombre + ' aprende ' + fuente.nombre + '.');
        }
        else
            log(n, 'No logra aprender el hechizo.');
        return n;
    }
    const magia = habilidadesDe(a).find(h => h.id !== FUENTE_PROPIAS && accionId === 'hab:' + h.id + ':' + e.id);
    const claveMagia = magia?.forja_id || magia?.id;
    if (claveMagia && (e.naturaleza === 'magica' || coste > 0) && !normalizarReaccion(e).reaccion) {
        for (const testigo of n.miembros) {
            if (testigo.id === a.id || !combatienteActivo(testigo) || tiene(testigo, 'ciego') || !habilidadesDe(testigo).some(h => h.efectos?.some(ef => ef.aprendizaje)))
                continue;
            if (lineaVisible(posiciones[testigo.id], origen, n.mapa))
                testigo.hechizos_observados = { ...testigo.hechizos_observados, [a.id]: claveMagia };
        }
    }
    if (e.efecto === "crear_arma") {
        if (e.tabla_armas) {
            const tabla = e.tabla_armas;
            if (!Number.isInteger(tabla.caras) || tabla.caras < 2 || tabla.caras > 100 || !Array.isArray(tabla.resultados) || tabla.resultados.length !== tabla.caras || new Set(tabla.resultados.map(r => r.cara)).size !== tabla.caras || tabla.resultados.some(r => !Number.isInteger(r.cara) || r.cara < 1 || r.cara > tabla.caras))
                throw Error('La tabla de armas está incompleta.');
            const cara = dados(n, 1, tabla.caras, rng, 'Creación de arma', 'Creación de arma');
            const r = tabla.resultados.find(r => r.cara === cara);
            if (!r || !r.nombre?.trim() || !Number.isInteger(r.cantidad) || r.cantidad < 1 || r.cantidad > 100 || !Number.isInteger(r.caras) || r.caras < 2 || r.caras > 1000 || !Number.isInteger(r.modificador) || Math.abs(r.modificador) > 1000000 || !['mano_der', 'mano_izq', 'dos_manos'].includes(r.arma_slot))
                throw Error('Arma del resultado inválida.');
            e = { ...e, tabla_armas: undefined, arma_nombre: r.nombre, cantidad: r.cantidad, caras: r.caras, modificador: r.modificador, tipo_dano: r.tipo_dano, elemento: r.elemento, arma_slot: r.arma_slot };
            log(n, `${act.nombre}: d${tabla.caras} → ${cara}: ${r.nombre}.`);
        }
        a.arma = {
            efecto: { ...e },
            nombre: e.arma_nombre || "Arma temporal",
            slot: e.arma_slot === "mano_izq" ? "mano_izq" : "mano_der",
            restantes: e.duracion,
            creada: a.turnos,
        };
        log(n, `${a.nombre} crea ${a.arma.nombre} durante ${e.duracion} turnos.`);
        normalizar(a);
        return n;
    }
    if (e.zona && areaZona && !continua)
        crearZona(n, a, e.zona, areaZona, rng);
    if (punto && tactica && tactica.forma !== 'individual')
        for (const objetivo of objetivos)
            if (objetivo.id !== a.id)
                dispararReacciones(n, [objetivo], 'apuntado_por_area', rng, { efecto: e, protegido: () => objetivo });
    if (picado) {
        e = { ...e, modificador: (e.modificador || 0) + BONO_DANO_PICADO };
        log(n, `${a.nombre} ataca en picado: +${BONO_DANO_PICADO} al daño.`);
    }
    for (const objetivo of objetivos) {
        if (a.vida <= 0)
            break;
        resolverEfecto(n, a, objetivo, e, act, rng, punto);
    }
    if (e.cadena && objetivos.length === 1 && a.vida > 0 && !continua)
        resolverCadena(n, a, objetivos[0], e, act, rng);
    if (e.conexion && a.vida > 0)
        for (const objetivo of objetivos) {
            if (objetivo.id === a.id || objetivo.manifestacion || !combatienteActivo(objetivo))
                continue;
            if (salvacion(n, objetivo, e.conexion.salvacion.cd, e.conexion.salvacion.atributo, rng))
                log(n, `${objetivo.nombre} evita ${e.conexion.nombre}.`);
            else
                conectar(n, a, objetivo, e.conexion);
        }
    if (e.descarga?.salvacion_romper && t && combatienteActivo(t) && salvacion(n, t, e.descarga.salvacion_romper.cd, e.descarga.salvacion_romper.atributo, rng)) {
        n.conexiones = (n.conexiones || []).filter(k => !(k.tipo === 'objetivo' && k.clave === e.descarga.clave && k.origen === a.id && k.destino === t.id));
        if (!n.conexiones.length)
            delete n.conexiones;
        log(n, `${t.nombre} rompe la conexión.`);
    }
    if (picado && capaCombatiente(a) === 'aire')
        terminarPicado(n, a, rng);
    if (e.remoto?.reunir === 'despues' && a.vida > 0 && manifestacionDe(n, a) && !continua)
        reunirPorTeletransporte(n, a, rng);
    if (tactica && punto)
        log(n, `${act.nombre}: ${patron ? 'patrón desde' : tactica.origen_area === 'recorrido' ? 'recorrido' : 'centro'} (${punto.x + 1}, ${punto.y + 1}), ${objetivos.length} objetivos afectados.`);
    return n;
}
function resolverEfecto(n, a, t, e, act, rng, centro) {
    const s = estadisticas(a);
    if (e.efecto === "transformacion")
        throw Error("Transformación solo puede ejecutarse sobre el usuario.");
    if (e.inmunidad_ocular && nivelDeTransformacion(t, e.inmunidad_ocular) >= 5)
        return n;
    if (e.transfiere_ph) {
        const drenado = Math.min(phDisponibles(t), dados(n, e.cantidad, e.caras, rng, act.nombre, "Drenaje de PH"));
        t.ph = phDisponibles(t) - drenado;
        a.ph = Math.min(estadisticas(a).ph || 0, phDisponibles(a) + drenado);
        log(n, `${a.nombre} drena ${drenado} PH de ${t.nombre}.`);
        return n;
    }
    if (e.efecto !== "dano") {
        // Inmunidad completa: se bloquea ANTES de la salvación (no hay tirada).
        if (e.orden_condicionada) {
            const error = validarOrden(e.orden_condicionada);
            if (error)
                throw Error(error);
            const def = { id: 'orden_condicionada', nombre: 'Orden condicionada', categoria: 'mental', subcategoria: 'control', duracion: { tipo: 'combate' }, efectos: [] };
            if (puedeAplicar(n, t, def.id, def, e) === 'no')
                return n;
            if (!e.salvacion || !salvacion(n, t, e.salvacion.cd, e.salvacion.atributo, rng))
                implantarOrden(n, a, t, e);
            return n;
        }
        const defEstado = e.efecto === "estado" && !e.aterrizar && !e.vuelo && !e.aprendizaje ? (e.estado_def || definicionBase(e.estado_tipo || "")) : undefined;
        const claveEstado = e.estado_def ? e.estado_def.id : (e.estado_tipo || "narrativo") === "narrativo" ? "estado:" + e.id : e.estado_tipo;
        const permiso = e.efecto === "estado" && !e.aterrizar && !e.vuelo && !e.aprendizaje ? puedeAplicar(n, t, claveEstado, defEstado, e) : 'si';
        if (permiso === 'no') {
            normalizar(t);
            return n;
        }
        const supera = e.salvacion
            ? salvacion(n, t, e.salvacion.cd, e.salvacion.atributo, rng)
            : false;
        if (e.aterrizar) {
            if (!tiene(t, 'vuelo'))
                throw Error('Elige un objetivo en vuelo.');
            quitarEstado(t, 'vuelo');
            aplicarTerreno(n, t, rng);
            log(n, t.nombre + ' aterriza de forma controlada.');
            return n;
        }
        if (e.vuelo) {
            estado(t, 'vuelo', 'En vuelo', 2, {});
            log(n, t.nombre + ' alza el vuelo durante dos turnos.');
            return n;
        }
        if (e.efecto === "estado") {
            if (e.desplaza_sin_estado || !e.estado && !e.estado_def && !e.estado_tipo && e.tablero?.desplazamiento) {
                secundariosTablero(n, a, t, e, centro, supera);
                return n;
            }
            if (supera) {
                log(n, `${t.nombre} evita el estado.`);
                return n;
            }
            const tipo = e.estado_tipo || "narrativo";
            const legado = !e.estado_def && TIPOS_ESTADO_LEGADO.includes(tipo);
            let turnos = legado || !defEstado ? Math.max(1, e.duracion) : turnosIniciales(defEstado, e.duracion);
            if (permiso === 'resiste' && turnos > 1) {
                turnos = Math.max(1, Math.floor(turnos / 2));
                log(n, `${t.nombre} resiste el estado: dura ${turnos} turno(s).`);
            }
            estado(t, claveEstado, e.estado || defEstado?.nombre || tipo, turnos, { ...bonosDefinicion(legado ? undefined : defEstado), ...(e.bonos_estado || {}) }, {
                ...(e.estado_def ? { def: e.estado_def } : { cantidad: e.cantidad, caras: e.caras }),
                cd: e.salvacion?.cd || 12,
                atributo: e.salvacion?.atributo || "salvacion",
                fuente: a.id,
                ...(e.sostiene_estado_en_forma && e.requisito_forma ? { fuente_fase: e.requisito_forma } : {}),
                ...(defEstado?.duracion.tipo === "hasta_su_turno" ? { inicio: true } : {}),
            });
            if (!legado)
                encolarEstado(n, t, defEstado);
            if (defEstado && primitivas(defEstado, "cesion_control").length)
                log(n, `${t.nombre} pierde el control: ${primitivas(defEstado, "cesion_control")[0].controlador === "gm" ? "el GM decide sus actos" : `${a.nombre} decide sus actos`}.`);
        }
        else {
            let v = Math.max(0, dados(n, e.cantidad, e.caras, rng, act.nombre, e.efecto === 'curacion' ? 'Curación' : e.efecto === 'recuperar_ph' ? 'Recuperación de PH' : 'Reducción de Fatiga') + e.modificador);
            if (supera && e.salvacion?.exito === "mitad")
                v = Math.floor(v / 2);
            if (supera && e.salvacion?.exito === "anula")
                v = 0;
            if (e.efecto === "curacion") {
                if (e.cura_objeto)
                    curarObjetos(t, v);
                else
                    curarCombatiente(t, v);
            }
            if (e.efecto === "recuperar_ph")
                t.ph = Math.min(estadisticas(t).ph || 0, t.ph + v);
            if (e.efecto === "reducir_fatiga" && !t.agotado)
                t.fatiga = Math.max(0, t.fatiga - v);
            log(n, `${t.nombre}: ${e.efecto} ${v}.`);
        }
        secundariosTablero(n, a, t, e, centro, supera);
        normalizar(a);
        normalizar(t);
        return n;
    }
    emitirMotor(n, 'atacar', a, a, t, rng, e);
    if (a.vida <= 0)
        return n;
    if (a.id !== t.id) {
        // Un aliado cercano puede interponerse (solo ante ataques a un único objetivo) o proteger.
        if (!e.tablero || e.tablero.forma === "individual") {
            const objetivo = t;
            for (const w of n.miembros.filter(w => w.id !== objetivo.id && w.id !== a.id && w.bando === objetivo.bando)) {
                let interpuesto = false;
                for (const previa of evaluarReacciones(n, w, "aliado_atacado", { efecto: e, cerca: objetivo })) {
                    const d = disponibilidad(n, w, previa.p, previa.r);
                    if (!d || !ofrecer(n, w, d, rng, "aliado_atacado"))
                        continue;
                    const seInterpone = !!d.r.principal?.interponerse;
                    if (!resolverPrincipal(n, w, d, rng, { protegido: seInterpone ? w : objetivo }))
                        continue;
                    if (seInterpone) {
                        log(n, `${w.nombre} se interpone y recibe el ataque dirigido a ${objetivo.nombre}.`);
                        interpuesto = true;
                        // Las reducciones ya pagadas por otros aliados viajan con el golpe: no se pierden los PH.
                        if (objetivo.reduccion_reaccion?.length) {
                            (w.reduccion_reaccion ||= []).push(...objetivo.reduccion_reaccion);
                            delete objetivo.reduccion_reaccion;
                        }
                        n.objetivo_final = w.id;
                        break;
                    }
                }
                if (interpuesto) {
                    t = w;
                    break;
                }
            }
        }
        // Intercambio con la manifestación: el ataque se redirige al objeto separado.
        if (t.separado && (!e.tablero || e.tablero.forma === "individual"))
            for (const previa of evaluarReacciones(n, t, "antes_ser_atacado", { efecto: e }).filter(x => x.r.principal?.intercambiar)) {
                const d = disponibilidad(n, t, previa.p, previa.r);
                if (!d || !ofrecer(n, t, d, rng, "antes_ser_atacado"))
                    continue;
                try {
                    const m = intercambiarConManifestacion(n, t);
                    log(n, `El ataque de ${a.nombre} se redirige a ${m.nombre}.`);
                    n.objetivo_final = m.id;
                    t = m;
                }
                catch (err) {
                    log(n, `${t.nombre}: ${err instanceof Error ? err.message : 'no puede intercambiarse'}.`);
                }
                break;
            }
        if (retornoAlSerAtacado(n, t, 'al_ser_atacado', rng)) {
            n.resultado = "Fallo";
            return n;
        }
        dispararReacciones(n, [t], "antes_ser_atacado", rng, { efecto: e, victima: a, protegido: () => t, hasta: () => a.vida <= 0 });
        if (a.vida <= 0) {
            log(n, `${a.nombre} cae por una reacción antes de impactar.`);
            return n;
        }
        emitirMotor(n, 'ser_atacado', t, a, t, rng, e);
        if (a.vida <= 0) {
            log(n, `${a.nombre} cae antes de impactar.`);
            return n;
        }
        if (gastarAnulacion(n, t, 'intento')) {
            n.resultado = "Fallo";
            emitirMotor(n, 'fallar', a, a, t, rng, e);
            return n;
        }
    }
    const elemento = (estadisticas(t).transmutar || 0) > 0 && e.naturaleza === 'magica' ? 'hielo' : elementoDe(e), antes = reactivas(t, e, "recibir_ataque");
    activarReglas(n, a, t, antes, rng);
    if (a.vida <= 0) {
        log(n, `${a.nombre} cae por una reacción antes de impactar.`);
        return n;
    }
    let arm = (estadisticas(t).armadura || 0) +
        antes.reduce((v, r) => v + (r.bonos.armadura || 0), 0) + coberturaEntre(n, a, t);
    const debil = golpeOcular(n, a, t);
    const anticipa = anticipacion(n, t, a);
    if (anticipa) {
        arm += anticipa;
        log(n, `${t.nombre} anticipa el golpe con su ojo: +${anticipa} ARM.`);
    }
    if (debil)
        log(n, `${a.nombre} ve un punto débil de ${t.nombre} (${debil.ojos.join(', ')}) y ataca desde el ${NOMBRE_DIRECCION[debil.direccion]}: ${describirRecompensa(debil.recompensa)}.`);
    if (!esMagica(e) && e.naturaleza !== 'natural')
        arm = Math.max(0, arm - (s.perforacion_fisica || 0));
    if (debil?.recompensa.perforar)
        arm = Math.floor(arm * (100 - debil.recompensa.perforar) / 100);
    if (tiene(t, "escarcha"))
        arm = Math.floor(arm / 2);
    arm = Math.max(0, arm -
        Math.max(...(e.componentes?.length ? e.componentes.map(x => x.elemento) : [elemento]).map(x => definicionElemento(x, e.elemento_def)?.ignora_armadura || 0)));
    if (antes.length)
        log(n, `${t.nombre}: defensas reactivas ${antes.map((r) => r.nombre).join(", ")}; ARM contra este ataque ${arm}.`);
    let totalAtaque;
    let alteroDado = false;
    let acierta = true, critico = false, supera = false;
    if (e.salvacion) {
        supera = salvacion(n, t, e.salvacion.cd, e.salvacion.atributo, rng);
        acierta = !(supera && e.salvacion.exito === "anula");
        n.resultado = acierta ? "Impacto" : "Fallo";
    }
    else if (n.regla === "impacto") {
        let d = rng(20, "Ataque");
        // Iluminación: quien no ve a su objetivo tira con desventaja; quien ataca sin ser visto, con ventaja.
        const sombra = sombraDelAtaque(n, a, t);
        if (sombra && sombra.ventaja !== sombra.desventaja) {
            const segundo = rng(20, sombra.ventaja ? "Ventaja por la oscuridad" : "Desventaja por la oscuridad");
            log(n, sombra.ventaja ? `${a.nombre} ataca sin ser visto: ventaja (${d} y ${segundo}).` : `${a.nombre} no distingue a su objetivo: desventaja (${d} y ${segundo}).`);
            d = sombra.ventaja ? Math.max(d, segundo) : Math.min(d, segundo);
        }
        let apoyoVentaja = false;
        if (e.naturaleza === 'magica' && a.ronda_asistida !== n.ronda) {
            const apoyo = habilidadesDe(a).flatMap(h => h.efectos || []).find(p => p.companero_magico)?.companero_magico;
            if (apoyo) {
                const segundo = rng(20, "Ventaja en ataque");
                log(n, apoyo + ' concede ventaja: ' + d + ' y ' + segundo);
                d = Math.max(d, segundo);
                apoyoVentaja = true;
                a.ronda_asistida = n.ronda;
            }
        }
        if (debil?.recompensa.ventaja) {
            const segundo = rng(20, "Ventaja por punto débil");
            log(n, `Ventaja por el punto débil: ${d} y ${segundo}.`);
            d = Math.max(d, segundo);
        }
        const ventajaFisica = (s.ventaja_fisica || 0) > 0 && !esMagica(e) && e.naturaleza !== 'natural' && !debil?.recompensa.ventaja;
        if (ventajaFisica)
            d = Math.max(d, rng(20, "Ventaja física"));
        if (ataqueEnVuelo(capaCombatiente(a), e) === 'distancia' && !sombra?.ventaja && !sombra?.desventaja && !apoyoVentaja && !debil?.recompensa.ventaja && !ventajaFisica) {
            const segundo = rng(20, 'Ventaja desde el aire');
            log(n, `${a.nombre} ataca a distancia desde el aire con ventaja (${d} y ${segundo}).`);
            d = Math.max(d, segundo);
        }
        if (a.id !== t.id && !esMagica(e) && e.naturaleza !== 'natural') {
            const posiciones = posicionesTablero(n);
            if (lineaEntreFichas(t, posiciones[t.id], a, posiciones[a.id], n.mapa) && !tiene(t, 'ciego'))
                for (const p of efectosConReaccion(t)) {
                    const r = p.reaccion, disponible = r?.dado_menor ? disponibilidad(n, t, p, r) : null;
                    if (!disponible || !ofrecer(n, t, disponible, rng, 'despues_ser_atacado'))
                        continue;
                    const segundo = rng(20, "Desventaja en ataque");
                    log(n, `${p.nombre}: conserva el menor de ${d} y ${segundo}.`);
                    d = Math.min(d, segundo);
                    alteroDado = true;
                    encolarActivacion(n, r?.principal?.animacion ? { id: r.principal.animacion } : undefined, t);
                    break;
                }
        }
        const impacto = d + (s.bono_impacto || 0) + (debil?.recompensa.impacto || 0);
        totalAtaque = impacto;
        critico = d === 20 || (!!debil?.recompensa.critico && d !== 1) || (!!sombra?.emboscada && d !== 1);
        if (sombra?.emboscada && d !== 1)
            log(n, `¡Emboscada! ${t.nombre} no sabía que ${a.nombre} estaba ahí: crítico.`);
        acierta = critico || (d !== 1 && impacto >= arm);
        n.resultado =
            d === 1
                ? "Fallo critico"
                : critico
                    ? "Critico"
                    : acierta
                        ? "Impacto"
                        : "Fallo";
        log(n, `${n.resultado}: d20 ${d} + impacto ${s.bono_impacto || 0} = ${impacto}, ARM ${arm}.`);
        if (!acierta && a.id !== t.id)
            for (const r of evaluarReacciones(n, a, "tras_fallar_ataque", { efecto: e })) {
                if (!ofrecer(n, a, r, rng, "tras_fallar_ataque"))
                    continue;
                const d2 = rng(20, "Repetición de ataque"), impacto2 = d2 + (s.bono_impacto || 0) + (debil?.recompensa.impacto || 0);
                totalAtaque = impacto2;
                critico = d2 === 20 || (!!debil?.recompensa.critico && d2 !== 1);
                acierta = critico || (d2 !== 1 && impacto2 >= arm);
                n.resultado = d2 === 1 ? "Fallo critico" : critico ? "Critico" : acierta ? "Impacto" : "Fallo";
                log(n, `${a.nombre} repite la tirada: d20 ${d2} + impacto ${s.bono_impacto || 0} = ${impacto2}, ARM ${arm}: ${n.resultado}.`);
                break;
            }
    }
    else
        n.resultado = "Impacto";
    // A blind penalty is consumed by the next attempted attack, even on a miss.
    quitarEstado(a, "ciego");
    quitarEstado(t, "escarcha");
    if (!acierta) {
        emitirMotor(n, 'fallar', a, a, t, rng, e);
        return n;
    }
    if (a.id !== t.id && retornoAlSerAtacado(n, t, 'al_ser_impactado', rng)) {
        n.resultado = "Fallo";
        return n;
    }
    if (a.id !== t.id && gastarAnulacion(n, t, 'impacto')) {
        n.resultado = "Fallo";
        emitirMotor(n, 'fallar', a, a, t, rng, e);
        return n;
    }
    let mitadPorEsquiva = false;
    if (!alteroDado && a.id !== t.id && !tiene(t, 'ciego')) {
        // Esquivas enfrentadas: las propias y las de quien protege a criaturas cercanas (a sí mismo o a su manifestación).
        const pos = posicionesTablero(n), objetivo = t;
        const cerca = (w, p) => {
            const o = p.reaccion?.esquiva_opuesta?.protege;
            if (!o || w.id === objetivo.id || w.bando !== objetivo.bando || !combatienteActivo(w))
                return null;
            const emisor = o.desde === 'manifestacion' ? manifestacionDe(n, w) : w;
            if (!emisor || !pos[emisor.id] || !pos[objetivo.id] || distanciaAtaque(emisor, pos[emisor.id], objetivo, pos[objetivo.id]) > o.alcance)
                return null;
            return emisor;
        };
        const defensas = [...efectosConReaccion(t).filter(p => p.reaccion?.esquiva_opuesta).map(p => ({ dueno: t, p, emisor: t })),
            ...n.miembros.flatMap(w => efectosConReaccion(w).filter(p => p.reaccion?.esquiva_opuesta?.protege).map(p => ({ dueno: w, p, emisor: cerca(w, p) })).filter((x) => !!x.emisor))]
            .sort((x, y) => (y.p.reaccion?.prioridad || 0) - (x.p.reaccion?.prioridad || 0));
        for (const { dueno, p, emisor } of defensas) {
            const r = p.reaccion, dadosEsquiva = r.esquiva_opuesta, forma = dueno.transformacion?.definicion_id;
            if ((r.forma && r.forma !== forma) || (r.sin_forma && r.sin_forma === forma) || (r.naturaleza && (r.naturaleza === 'magica') !== (e.naturaleza === 'magica' || e.coste_ph > 0)))
                continue;
            const disponible = disparadorDe(r) === 'despues_ser_atacado' ? disponibilidad(n, dueno, p, r) : null;
            if (!disponible || !ofrecer(n, dueno, disponible, rng, 'despues_ser_atacado', false))
                continue;
            const coste = disponible.coste;
            const ataque = totalAtaque ?? (rng(20, "Ataque opuesto") + (s.bono_impacto || 0)), esquiva = rng(dadosEsquiva.caras, "Esquiva");
            log(n, dueno.nombre + ' usa ' + p.nombre + ' (' + coste + ' PH)' + (dueno !== t ? ' para proteger a ' + t.nombre : '') + ': esquiva ' + esquiva + ' contra ataque ' + ataque + '.');
            const resultado = esquiva > ataque ? 'anula' : esquiva === ataque ? (dadosEsquiva.empate || 'anula') : (dadosEsquiva.al_fallar || 'mitad');
            if (resultado === 'anula') {
                const pa = pos[a.id], pe = pos[emisor.id];
                const contraataca = !dadosEsquiva.contra_solo_adyacente || (!!pa && !!pos[t.id] && distanciaAtaque(t, pos[t.id], a, pa) <= 1);
                if (contraataca) {
                    let contra = 0;
                    for (let i = 0; i < (dadosEsquiva.contra_cantidad || 1); i++)
                        contra += rng(dadosEsquiva.contra_caras, "Contraataque");
                    Object.assign(a, danarTransformado(a, contra).actor);
                    log(n, dueno.nombre + ' esquiva y contraataca por ' + contra + ' de daño.');
                    if (dadosEsquiva.empujar && a.vida > 0 && pe)
                        empujarDesde(n, a, pe, dadosEsquiva.empujar);
                }
                else
                    log(n, dueno.nombre + ' anula el ataque.');
                n.resultado = 'Fallo';
                emitirMotor(n, 'fallar', a, a, t, rng, e);
                return n;
            }
            if (resultado === 'mitad')
                mitadPorEsquiva = true;
            else
                log(n, 'La defensa no basta: recibe el daño completo.');
            break;
        }
    }
    const geometria = geometriaPendiente.get(n);
    if (geometria && geometria.impactos.length < 576) {
        const blanco = t.posicion ?? posicionesTablero(n)[t.id];
        if (blanco)
            geometria.impactos.push(casillasHuella(t, blanco));
    }
    for (const capa of e.capas_potenciador || [])
        if (capa.momento === 'impacto')
            encolarActivacion(n, capa, t, true);
    emitirMotor(n, 'impactar', a, a, t, rng, e);
    const permiteEstados = !(supera && e.salvacion?.exito === "solo_estado");
    let total = 0, combo = false, tipoVulnerable = "";
    const elementosGolpe = e.componentes?.length ? [...new Set(e.componentes.map(x => x.elemento))] : [elemento];
    if (e.componentes?.length) {
        if (debil?.recompensa.critico && !critico && n.regla !== "impacto")
            critico = true;
        ({ total, combo, tipoVulnerable } = danoPorComponentes(n, a, t, e, act, rng, { critico, permiteEstados, s, debil: debil?.recompensa }));
    }
    else {
        let dadosTotal = dados(n, e.cantidad, e.caras, rng, act.nombre, "Daño base");
        const defElemento = definicionElemento(elemento, e.elemento_def);
        if (defElemento?.dados_extra)
            dadosTotal += dados(n, defElemento.dados_extra.cantidad, defElemento.dados_extra.caras, rng, "Daño elemental " + (defElemento === e.elemento_def ? defElemento.nombre : elemento), "Daño elemental");
        // Primitiva «Vulnerabilidad elemental» (Mojado y los estados creados en el Yunque).
        const vulnerable = t.estados.map(s => ({ s, r: primitivas(definicionDe(s), "vulnerabilidad_elemental").flatMap(p => p.reacciones.filter(x => x.elemento === elemento).map(x => ({ p, x })))[0] })).find(v => v.r);
        combo = !!vulnerable;
        tipoVulnerable = vulnerable ? vulnerable.s.tipo || vulnerable.s.id : "";
        const reaccionElemental = vulnerable?.r.x;
        if (vulnerable?.r.p.consume) {
            quitarEstado(t, tipoVulnerable);
            log(n, `${t.nombre}: ${vulnerable.s.nombre} se consume por ${elemento}.`);
        }
        if (reaccionElemental?.dados)
            dadosTotal += dados(n, reaccionElemental.dados.cantidad, reaccionElemental.dados.caras, rng, reaccionElemental.nombre);
        if (permiteEstados && reaccionElemental?.aplica_estado) {
            const d = definicionBase(reaccionElemental.aplica_estado);
            if (d)
                aplicarDefinicion(n, t, d, a.id, undefined, {}, e);
        }
        if (tiene(t, "marca_luz")) {
            quitarEstado(t, "marca_luz");
            dadosTotal += dados(n, 1, 6, rng, "Estallido de Marca de Luz");
        }
        if (debil?.recompensa.dados && debil.recompensa.caras)
            dadosTotal += dados(n, debil.recompensa.dados, debil.recompensa.caras, rng, "Punto débil", "Daño por punto débil");
        if (debil?.recompensa.critico && !critico && n.regla !== "impacto")
            critico = true;
        total = Math.max(0, dadosTotal * (critico ? 2 : 1) + e.modificador + (s.dano || 0) + (debil?.recompensa.dano || 0));
        log(n, `Daño: dados ${dadosTotal}${critico ? " × 2 (crítico)" : ""} + modificador ${e.modificador} + bono ${s.dano || 0} = ${total}.`);
        if (reaccionElemental?.multiplicador && (!reaccionElemental.solo_corruptos || (t.corrupto ?? !!t.stats.corrupto))) {
            total *= reaccionElemental.multiplicador;
            log(n, reaccionElemental.mensaje || `${reaccionElemental.nombre}: daño × ${reaccionElemental.multiplicador}.`);
        }
    }
    if (supera && e.salvacion?.exito === "mitad")
        total = Math.floor(total / 2);
    if (n.regla === "reduccion") {
        total = Math.max(0, total - arm);
        log(n, `Tras ARM: ${total}.`);
    }
    const impacto = reactivas(t, e, "recibir_impacto");
    activarReglas(n, a, t, impacto, rng);
    if (mitadPorEsquiva) {
        total = Math.floor(total / 2);
        log(n, 'Esquiva parcial: ' + total + ' de daño antes de otras reducciones.');
    }
    recibir(n, a, t, e, total, [...antes, ...impacto], rng);
    if (e.drenaje_impacto && t.vida > 0 && !salvacion(n, t, e.drenaje_impacto.cd, 'salvacion', rng)) {
        const drenado = Math.min(phDisponibles(t), dados(n, e.drenaje_impacto.cantidad, e.drenaje_impacto.caras, rng, 'Ruptura energética'));
        t.ph = phDisponibles(t) - drenado;
        log(n, `${t.nombre} pierde ${drenado} PH.`);
    }
    if (a.id !== t.id && t.vida > 0 && a.vida > 0) {
        const blanco = t;
        dispararReacciones(n, n.miembros.filter(w => w.id !== a.id && w.id !== blanco.id && w.bando === a.bando), "aliado_ataca", rng, { efecto: e, cerca: blanco, victima: blanco, hasta: () => blanco.vida <= 0 });
    }
    // Estados que añade un potenciador (se aplican si el golpe permite estados).
    if (permiteEstados)
        for (const id of e.estados_potenciador || []) {
            const d = definicionBase(id);
            if (d)
                aplicarDefinicion(n, t, d, a.id, undefined, {}, e);
        }
    if (permiteEstados && e.estado_impacto && t.vida > 0 && !(e.estado_solo_fallo && (supera || !e.salvacion))) {
        const prueba = e.salvacion_estado_impacto;
        if (!prueba || puedeAplicar(n, t, e.estado_impacto.id, e.estado_impacto, e) !== 'no' && !salvacion(n, t, prueba.cd, prueba.atributo, rng))
            aplicarDefinicion(n, t, e.estado_impacto, a.id, undefined, {}, e);
    }
    // Elemental saves affect secondary states, never repeat the attack roll. Cada componente aplica los suyos.
    for (const elemento of elementosGolpe) {
        const eElemento = e.componentes?.length ? { ...e, componentes: undefined, elemento: elemento } : e;
        // Estados al impactar del elemento (lib/elementos.ts): fuego → Quemadura, agua → Mojado… o los de una variante.
        const defGolpe = definicionElemento(elemento, e.elemento_def);
        if (permiteEstados)
            for (const x of defGolpe?.al_impactar || []) {
                if (puedeAplicar(n, t, x.estado, x.estado_def, e) === 'no')
                    continue;
                if (x.salvacion && salvacion(n, t, x.salvacion.cd, x.salvacion.atributo, rng))
                    continue;
                impactoElemental(n, a, t, x, e);
            }
        const cadena = defGolpe?.cadena;
        if (cadena && t.grupo_cercania) {
            for (const otro of n.miembros.filter((m) => m.id !== t.id &&
                m.id !== a.id &&
                m.bando === t.bando &&
                m.vida > 0 &&
                m.grupo_cercania === t.grupo_cercania)) {
                area(n, a, otro, eElemento, cadena.dano, rng);
                log(n, `${otro.nombre}: chispa de cercanía ${cadena.dano}.`);
                if (combo && tiene(otro, tipoVulnerable)) {
                    const v = dados(n, 1, 6, rng, "Superconducción cercana");
                    area(n, a, otro, eElemento, v, rng);
                    log(n, `${otro.nombre}: Superconducción ${v}; conserva Mojado.`);
                }
            }
        }
    }
    secundariosTablero(n, a, t, e, centro, supera);
    normalizar(a);
    normalizar(t);
    return n;
}
/** Aplica un estado elemental. Los cuatro estados históricos conservan su forma exacta de instancia. */
function impactoElemental(n, a, t, x, e) {
    if (!x.estado_def && x.estado === "mojado")
        return estado(t, "mojado", "Mojado");
    if (!x.estado_def && x.estado === "quemadura")
        return estado(t, "quemadura", "Quemadura", 0, {}, { cantidad: 1, caras: 4, cd: 12, atributo: "salvacion" });
    if (!x.estado_def && x.estado === "escarcha")
        return estado(t, "escarcha", "Escarcha: ARM a la mitad hasta el próximo ataque");
    if (!x.estado_def && x.estado === "marca_luz")
        return estado(t, "marca_luz", "Marcado por la Luz");
    const d = x.estado_def || definicionBase(x.estado);
    if (d)
        aplicarDefinicion(n, t, d, a.id, undefined, {}, e);
}
const NOMBRE_COMPONENTE = { ninguno: "físico", fuego: "fuego", agua: "agua", electricidad: "electricidad", hielo: "hielo", luz_sagrada: "luz sagrada" };
/** Daño de una técnica combinada: cada componente tira sus dados, su 1d4 elemental, su inmunidad y su combo.
 * Los combos (Mojado → Superconducción) se evalúan sobre su componente, nunca sobre el total, y no se duplican. */
function danoPorComponentes(n, a, t, e, act, rng, o) {
    let total = 0, combo = false, tipoVulnerable = "";
    const partes = [], inmunidades = inmunidadesDe(t);
    // Si varios componentes reaccionan con el mismo estado, gana la reacción que aparece primero en su definición
    // (el GM decide el orden en el Yunque). Solo reacciona un componente: el combo no se duplica.
    const elementos = new Set((e.componentes || []).map(x => x.elemento));
    const vul = t.estados.map(x => ({ x, r: primitivas(definicionDe(x), "vulnerabilidad_elemental").flatMap(p => p.reacciones.filter(r => elementos.has(r.elemento)).map(r => ({ p, r })))[0] })).find(v => v.r);
    let usado = false;
    for (const comp of e.componentes || []) {
        let v = dados(n, comp.cantidad, comp.caras, rng, `${act.nombre} · ${comp.nombre || NOMBRE_COMPONENTE[comp.elemento] || comp.elemento}`, "Daño por componente");
        const defComp = definicionElemento(comp.elemento, e.elemento_def);
        if (defComp?.dados_extra)
            v += dados(n, defComp.dados_extra.cantidad, defComp.dados_extra.caras, rng, "Daño elemental " + (defComp === e.elemento_def ? defComp.nombre : comp.elemento));
        let mult = 1, nota = "";
        if (!usado && vul?.r && vul.r.r.elemento === comp.elemento) {
            {
                usado = true;
                combo = true;
                tipoVulnerable = vul.x.tipo || vul.x.id;
                if (vul.r.p.consume) {
                    quitarEstado(t, tipoVulnerable);
                    log(n, `${t.nombre}: ${vul.x.nombre} se consume por ${comp.elemento}.`);
                }
                const rx = vul.r.r;
                if (rx.dados)
                    v += dados(n, rx.dados.cantidad, rx.dados.caras, rng, rx.nombre);
                if (o.permiteEstados && rx.aplica_estado) {
                    const d = definicionBase(rx.aplica_estado);
                    if (d)
                        aplicarDefinicion(n, t, d, a.id, undefined, {}, e);
                }
                if (rx.multiplicador && (!rx.solo_corruptos || (t.corrupto ?? !!t.stats.corrupto))) {
                    mult = rx.multiplicador;
                    nota = ` (${rx.nombre} ×${mult})`;
                }
            }
        }
        if (comp.origen === "base") {
            if (tiene(t, "marca_luz")) {
                quitarEstado(t, "marca_luz");
                v += dados(n, 1, 6, rng, "Estallido de Marca de Luz");
            }
            if (o.debil?.dados && o.debil.caras)
                v += dados(n, o.debil.dados, o.debil.caras, rng, "Punto débil", "Daño por punto débil");
        }
        v *= o.critico ? 2 : 1;
        if (comp.origen === "base")
            v += e.modificador + (o.s.dano || 0) + (o.debil?.dano || 0);
        v = Math.max(0, v) * mult;
        // Cada componente se juzga por SU elemento: el tipo de daño de la técnica base no se hereda (fuego ≠ rayo).
        const inm = comprobarInmunidad(inmunidades, candidatoDano({ ...e, componentes: undefined, elemento: comp.elemento, tipo_dano: comp.origen === "base" ? e.tipo_dano : comp.elemento }, comp.elemento), e.ignora);
        if (inm.bloqueado) {
            log(n, `${t.nombre}: ${inm.motivo} (componente ${NOMBRE_COMPONENTE[comp.elemento]}).`);
            v = 0;
        }
        else if (inm.resistido)
            v = Math.floor(v / 2);
        total += v;
        partes.push(`${NOMBRE_COMPONENTE[comp.elemento] || comp.elemento} ${v}${nota}`);
    }
    log(n, `Daño por componente${o.critico ? " (crítico)" : ""}: ${partes.join(" + ")} = ${total}.`);
    return { total, combo, tipoVulnerable };
}
/** Rasgos del combatiente (habilidades —incluidas las heredadas— y objetos equipados), sin duplicar por id. */
export function rasgosDe(m) {
    const vistos = new Map();
    for (const h of habilidadesDe(m).filter(h => !requisitosFuente(m, h).length))
        for (const e of h.efectos || [])
            if (e.rasgo && !vistos.has(e.rasgo.id))
                vistos.set(e.rasgo.id, e.rasgo);
    for (const p of Object.values(piezas(m)))
        for (const e of p.efectos || [])
            if (e.rasgo && !vistos.has(e.rasgo.id))
                vistos.set(e.rasgo.id, e.rasgo);
    return [...vistos.values()];
}
export function recursosDe(m) {
    const vistos = new Map();
    for (const r of rasgosDe(m))
        for (const d of r.recursos)
            if (!vistos.has(d.id))
                vistos.set(d.id, d);
    return [...vistos.values()];
}
export const saldoRecurso = (m, d) => m.recursos_especiales?.[d.id] ?? d.inicial;
/** Estados para la tarjeta del combatiente: icono, duración y la misma frase que el editor del Yunque. */
/** Capa del tablero en la que está: la marca la primitiva «Capa» de sus estados (o el vuelo del motor). */
export const capaCombatiente = (m) => capaDeEstados(m.estados);
export function estadosVisibles(m) {
    return m.estados.map(e => { const d = definicionDe(e); const clave = d?.id || e.tipo || e.id; return { id: e.id, clave, nombre: e.nombre, icono: d ? iconoEstado(d) : clave === 'vuelo' ? 'ala' : 'libro', restantes: e.restantes, categoria: d?.categoria, frase: d ? describirEstado({ ...d, nombre: e.nombre.split(':')[0] }) : e.nombre }; });
}
/** Barra de recursos para la tarjeta y la ficha, con su nombre configurado. */
export function recursosVisibles(m, gm = false) {
    // La vida de los objetos vivos se muestra como un recurso más (barra con su máximo).
    return [...recursosDe(m).filter(d => gm || d.visible !== "gm").map(d => ({ id: d.id, nombre: d.nombre, saldo: saldoRecurso(m, d), tope: topeRecurso(d, estadisticas(m)), color: d.color, visible: d.visible || "todos" })),
        ...vidasObjetos(m).map(v => ({ id: `objeto:${v.id}`, nombre: `Vida de ${v.nombre}`, saldo: v.actual, tope: v.maxima, color: '#b0303a', visible: "todos" }))];
}
/** Genera recursos del catálogo ante un evento. Sin rasgos no hace nada (regresión). */
function eventoRecurso(c, m, evento, etiquetas = []) {
    const defs = recursosDe(m);
    if (!defs.length)
        return;
    const s = estadisticas(m);
    for (const d of defs) {
        const antes = saldoRecurso(m, d), despues = generarRecurso(d, antes, evento, s, etiquetas);
        if (despues !== antes || m.recursos_especiales?.[d.id] === undefined)
            m.recursos_especiales = { ...m.recursos_especiales, [d.id]: despues };
        if (despues !== antes)
            log(c, `${m.nombre}: ${d.nombre} ${antes} → ${despues}.`);
    }
}
function potenciadoresDisponibles(m, e, rasgos) {
    return potenciadoresPara(rasgos, e).map(({ rasgo, potenciador: p }) => {
        const k = p.coste.recurso, d = k ? rasgo.recursos.find(x => x.id === k.id) : undefined;
        return { rasgo: rasgo.id, rasgo_nombre: rasgo.nombre, potenciador: p.id, nombre: p.nombre, ph: p.coste.ph || 0, fatiga: p.coste.fatiga || 0,
            ...(k && d ? { recurso: { id: k.id, nombre: d.nombre, min: k.min, max: k.max, saldo: saldoRecurso(m, d) } } : {}), componentes: p.componentes_anadidos };
    });
}
export function actuar(c, actorId, accionId, objetivoId, rng = dadoSeguro, forzar = false, centro, potenciadores = []) {
    const actor = c.miembros.find(m => m.id === actorId), accion = actor ? acciones(actor).find(a => a.id === accionId) : undefined, efecto = accion?.efecto;
    const n = registrar(c, () => { const r = actuarInterno(c, actorId, accionId, objetivoId, rng, forzar, centro, false, potenciadores); trasActuarEnLuz(r, actorId, efecto, 'accion'); return r; }, rng, actorId);
    const animado = animarAccion(c, n, actorId, efecto, accionId, objetivoId, centro);
    // El gesto del arma sale de su esqueleto (o del concepto desarmado); el nombre solo para datos antiguos.
    if (actor && efecto?.efecto === 'dano' && animado.evento_visual && !animado.evento_visual.arma_visual) {
        const v = esqueletoDeAccion(actor, accion, accionId);
        if (v)
            animado.evento_visual = { ...animado.evento_visual, arma_visual: v, ...(esqueletoVisual(efecto) ? { esqueleto: esqueletoVisual(efecto) } : {}) };
    }
    return animado;
}
// Al suspender se conserva el estado previo. Se reutilizan las tiradas y respuestas ya decididas.
function resolverGolpe(c, orden, tiradas, respuestas, azar) {
    let dado = 0, pregunta = 0;
    const rng = (caras, motivo) => {
        const previo = tiradas[dado++];
        if (previo) {
            if (previo.caras !== caras)
                throw Error('El ataque cambió durante la reacción.');
            return previo.valor;
        }
        const valor = azar(caras, motivo);
        tiradas.push({ caras, valor });
        return valor;
    };
    class Pausa extends Error {
        oferta;
        pausa_reaccion = true;
        constructor(oferta) {
            super();
            this.oferta = oferta;
        }
    }
    rng.consultarReaccion = oferta => {
        if (pregunta === respuestas.length)
            throw new Pausa(oferta);
        return respuestas[pregunta++];
    };
    try {
        if ('turno' in orden)
            return orden.turno === 'iniciar' ? iniciar(c, rng) : siguiente(c, rng);
        if ('objeto' in orden)
            return usarObjeto(c, orden.actor, orden.objeto, orden.efecto, orden.objetivo, rng);
        return actuar(c, orden.actor, orden.accion, orden.objetivo, rng, orden.forzar, orden.centro, orden.potenciadores);
    }
    catch (e) {
        if (!(e instanceof Pausa))
            throw e;
        return { ...c, reaccion_pendiente: { oferta: e.oferta, orden, tiradas, respuestas } };
    }
}
export function actuarConReacciones(c, actor, accion, objetivo, rng = dadoSeguro, forzar = false, centro, potenciadores) {
    return resolverGolpe(c, { actor, accion, objetivo, forzar, centro, ...(potenciadores?.length ? { potenciadores } : {}) }, [], [], rng);
}
export function turnoConReacciones(c, turno, rng = dadoSeguro) {
    return resolverGolpe(c, { turno }, [], [], rng);
}
export function objetoConReacciones(c, actor, objeto, efecto, objetivo, rng = dadoSeguro) {
    return resolverGolpe(c, { actor, objeto, efecto, objetivo }, [], [], rng);
}
export function responderReaccion(c, defensor, aceptar, rng = dadoSeguro) {
    const { reaccion_pendiente: p, ...previo } = c;
    if (!p || p.oferta.defensor !== defensor)
        throw Error('La reacción no corresponde a ese combatiente.');
    return resolverGolpe(previo, p.orden, [...p.tiradas], [...p.respuestas, aceptar], rng);
}
function animarAccion(c, n, actorId, efecto, accionId, objetivoId, centro) {
    const pos = posicionesTablero(c);
    const propio = efecto?.efecto === 'transformacion' || efecto?.tablero?.afecta === 'yo' || accionId === 'volver_forma' || efecto?.vision?.modo === 'abrir';
    const final = n.objetivo_final;
    delete n.objetivo_final;
    const desde = pos[actorId], patron = patronDelLanzador(efecto?.tablero);
    const apuntaPatron = patron && efecto?.tablero?.patron?.orientacion === 'apuntar';
    const orientacion = apuntaPatron ? centro || pos[objetivoId] || desde : desde;
    const actor = c.miembros.find(m => m.id === actorId);
    const movimientos = n.evento_visual?.movimientos;
    const reunion = efecto?.remoto?.reunir && actor?.separado && !n.miembros.find(m => m.id === actorId)?.separado
        ? movimientos?.find(m => m.id === actorId) : undefined;
    const llegada = efecto?.remoto?.reunir === 'antes' ? reunion?.hasta : undefined;
    const hasta = llegada || n.evento_visual?.hasta || (patron || propio ? desde : centro || pos[final || objetivoId] || desde);
    const area = n.evento_visual?.area ?? (efecto?.tablero && desde && hasta && actor
        ? areaDesdeFicha(actor, desde, patron ? orientacion : hasta, efecto.tablero, medidasDe(c, actor), mapaDe(c, actor)) : undefined);
    const geometria = n.evento_visual?.geometria_vfx;
    if (geometria && !geometria.patron && final && pos[final])
        geometria.objetivo = pos[final];
    n.evento_visual = { ...n.evento_visual, id: n.evento_visual?.id || crypto.randomUUID(), nombre: efecto?.nombre || accionId, dados: n.evento_visual?.dados || [], animacion: efecto?.animacion || 'impacto', vfx: efecto?.vfx, emisor: actorId, desde: pos[actorId], hasta, area,
        movimientos: movimientos?.map(m => ({ ...m, tipo: m === reunion ? 'teletransporte' : m.id === actorId ? efecto?.tablero?.movimiento_lanzador?.tipo || m.tipo : m.tipo })) };
    return n;
}
export function mover(c, id, bando) {
    if (c.fase !== "preparacion")
        throw Error("Los bandos se eligen en preparación.");
    const n = copia(c), m = n.miembros.find((v) => v.id === id);
    if (!m)
        throw Error("Personaje no encontrado.");
    m.bando = bando;
    return n;
}
export function retirar(c, id) {
    if (c.fase !== "preparacion")
        throw Error("Solo se pueden retirar combatientes antes de iniciar el combate.");
    const n = copia(c), m = n.miembros.find((m) => m.id === id);
    if (!m)
        throw Error("Personaje no encontrado.");
    n.miembros = n.miembros.filter((m) => m.id !== id);
    log(n, `${m.nombre} se retira del campo. Su ficha e inventario se conservan.`);
    return n;
}
function motor(m) { return m.motor ||= { modificadores: [], habilidades: [], usos: {}, proximos: {}, progreso: [] }; }
const esMagica = (e) => e.naturaleza === 'magica' || (!e.naturaleza || e.naturaleza === 'automatica') && e.coste_ph > 0;
const selloMagico = (m) => tiene(m, 'colapso_energetico') || m.estados.some(e => (e.bonos.bloqueo_magico || 0) > 0);
function contactoEntre(c, a, t, p = posicionesTablero(c)) {
    if (a.id === t.id || !mismoTablero(a, t) || !p[a.id] || !p[t.id] || tiene(a, 'ciego') || tiene(t, 'ciego') || bajoTierra(a) || bajoTierra(t))
        return false;
    return casillasHuella(a, p[a.id]).some(u => casillasHuella(t, p[t.id]).some(v => enCono(u, v, rumboDe(a)) && enCono(v, u, rumboDe(t)) && lineaVisible(u, v, c.mapa)));
}
function resolverDeclaracionEnergetica(c, a, act, e, rng) {
    if (!esMagica(e))
        return false;
    const pos = posicionesTablero(c), desde = pos[a.id];
    if (!desde)
        return false;
    const fuente = habilidadesDe(a).find(f => f.forja_id && act.id.startsWith(`hab:${f.id}:`));
    const base = act.efecto;
    const replicable = fuente && !fuente.configuracion_invocacion && !fuente.requisitos_uso?.herencia && !fuente.requisitos_uso?.razas?.length && !fuente.requisitos_uso?.clanes?.length &&
        ['dano', 'curacion'].includes(base.efecto) && !base.no_replicable && !base.requisito_forma && !base.vision && !base.rafaga &&
        !base.recurso && !base.coste_vida_objeto && !base.usos_encuentro && !base.zona && !base.remoto && !base.transformacion &&
        !base.conexion && !base.descarga && !base.aprendizaje && !base.estado_impacto;
    for (const t of c.miembros) {
        if (t.id === a.id || !combatienteActivo(t) || tiene(t, 'ciego') || !pos[t.id])
            continue;
        const reacciones = efectosConReaccion(t).filter(p => p.reaccion?.disparador === 'declaracion_energetica');
        for (const p of reacciones) {
            const r = p.reaccion, distancia = r.alcance ?? 8;
            if (!alcanceVisibleEntreFichas(t, pos[t.id], a, desde, distancia, c.mapa))
                continue;
            const disponibles = disponibilidad(c, t, p, r);
            if (!disponibles)
                continue;
            if (r.interrumpir_oposicion) {
                if (t.bando === a.bando || !ofrecer(c, t, disponibles, rng, 'declaracion_energetica'))
                    continue;
                if (rng(20, "Salvación opuesta") + (estadisticas(t).salvacion || 0) <= rng(20, "Prueba opuesta") + (estadisticas(a).salvacion || 0))
                    continue;
                if (r.principal?.animacion)
                    encolarActivacion(c, { id: r.principal.animacion }, a);
                log(c, `${t.nombre} interrumpe ${act.nombre}.`);
                return true;
            }
            if (!r.observar_tecnica || !replicable)
                continue;
            const memoria = estadisticas(t).memoria_ocular || 0, id = `replica:${fuente.forja_id}:${base.id}`;
            const propias = t.motor?.habilidades || [];
            if (memoria < 1 || propias.some(h => h.id === id) || !ofrecer(c, t, disponibles, rng, 'declaracion_energetica'))
                continue;
            if (memoria < 5 && !salvacion(c, t, 13, 'salvacion', rng))
                continue;
            const anteriores = propias.filter(h => h.origen === 'replica_ocular');
            const replicas = anteriores.slice(Math.max(0, anteriores.length - memoria + 1));
            const copiaTecnica = { ...copia(base), no_replicable: true };
            motor(t).habilidades = [...propias.filter(h => h.origen !== 'replica_ocular'), ...replicas,
                { origen: 'replica_ocular', id, clave: id, accion: copiaTecnica, duracion: 0, creado: t.turnos, enfriamiento: act.enfriamiento }];
            if (r.principal?.animacion)
                encolarActivacion(c, { id: r.principal.animacion }, t);
            log(c, `${t.nombre} replica ${base.nombre} temporalmente.`);
            break;
        }
    }
    return false;
}
function nivelDeTransformacion(m, id) {
    const fuente = habilidadesDe(m).find(f => f.efectos?.some(e => e.transformacion && (e.transformacion.id === id || e.transformacion.familia === id)));
    return nivelDeCopia(m, fuente?.id)?.nivel ?? 0;
}
/** Una etapa por encima del nivel de su copia permanece secreta: no se ofrece ni bloqueada. */
function etapaOculta(m, etapa, copia) {
    return !!etapa && etapa.nivel_creacion_minimo !== undefined && (nivelDeCopia(m, copia)?.nivel ?? 0) < etapa.nivel_creacion_minimo;
}
function motivoEtapa(m, etapa, copia) {
    if (!etapa)
        return undefined;
    if (etapaOculta(m, etapa, copia))
        return 'Todavía no alcanzas el nivel requerido de la creación.';
    const umbral = etapa.mantenimiento?.umbral_vida_pct;
    if (umbral && m.vida * 100 <= maxVida(m) * umbral)
        return `Se requiere más del ${umbral} % de vida.`;
}
function retrocederEtapa(c, m, d, siguiente) {
    const destino = d.etapas.find(e => e.id === siguiente);
    if (destino)
        Object.assign(m, cambiarEtapaTransformacion(m, d, destino.id));
    else
        Object.assign(m, terminarTransformacion(m));
    normalizar(m);
    log(c, `${m.nombre}: ${destino ? `vuelve a ${destino.nombre}` : 'cierra la transformación'} por desgaste.`);
}
function comprobarUmbralEtapa(c, m) {
    if (!m.transformacion || m.vida <= 0)
        return;
    const d = definicionEnCombate(m), p = d?.etapas.find(e => e.id === m.transformacion?.etapa_id)?.mantenimiento;
    if (d && p?.umbral_vida_pct && m.vida * 100 <= maxVida(m) * p.umbral_vida_pct)
        retrocederEtapa(c, m, d, p.fase_anterior);
}
function mantenerEtapa(c, m) {
    const activa = m.transformacion, d = activa && definicionEnCombate(m);
    const p = d?.etapas.find(e => e.id === activa?.etapa_id)?.mantenimiento;
    if (!d || !p || !combatienteActivo(m))
        return;
    const maximo = maxVida(m), ph = p.ph_gratis_desde && nivelDeTransformacion(m, d.id) >= p.ph_gratis_desde ? 0 : p.ph || 0;
    const fatiga = p.fatiga || 0, limite = estadisticas(m).fatiga || 0;
    if (phDisponibles(m) < ph || fatiga > 0 && (m.agotado || m.fatiga + fatiga > limite)) {
        retrocederEtapa(c, m, d, p.fase_anterior);
        return;
    }
    m.ph = phDisponibles(m) - ph;
    const vida = p.vida_pct ? Math.ceil(maximo * p.vida_pct / 100) : 0;
    m.vida = Math.max(0, m.vida - vida);
    m.fatiga += fatiga;
    let merma = 0;
    if (p.merma_maxima_pct_por_turno) {
        m.desgaste_etapas ||= {};
        const progreso = m.desgaste_etapas[d.id] ||= { turnos: 0, maximo_base: maximo, merma: 0, ultimo_turno: m.turnos - 1 };
        if (progreso.ultimo_turno === m.turnos)
            return;
        progreso.turnos++;
        progreso.ultimo_turno = m.turnos;
        const pct = Math.min(p.merma_maxima_tope_pct ?? 100, progreso.turnos * p.merma_maxima_pct_por_turno);
        merma = Math.min(maximo, Math.ceil(progreso.maximo_base * pct / 100));
        progreso.merma += merma;
        m.merma_vida = (m.merma_vida || 0) + merma;
        m.fatiga += Math.min(6, progreso.turnos) * (p.fatiga_por_turno || 0);
    }
    if (fatiga || p.fatiga_por_turno) {
        m.uso_fatiga = true;
        if (m.fatiga >= limite)
            m.agotado = true;
    }
    normalizar(m);
    if (ph || vida || fatiga || merma)
        log(c, `${m.nombre} mantiene ${d.nombre}: ${ph} PH, ${vida} HP, ${fatiga} Fatiga${merma ? `, ${merma} HP máximos` : ''}.`);
    comprobarUmbralEtapa(c, m);
}
function definicionEnCombate(m) {
    const activacion = habilidadesDe(m).flatMap(h => h.efectos || []).find(e => e.transformacion?.id === m.transformacion?.definicion_id);
    return activacion?.transformacion;
}
function pasivasEtapaActiva(m) {
    const d = definicionEnCombate(m);
    return d?.etapas.find(e => e.id === m.transformacion?.etapa_id)?.reglas || [];
}
export function reglasMotor(m) {
    const fuentes = [
        { id: 'propio', reglas: m.configuracion.reglas || [] },
        ...(m.transformacion ? [{ id: `etapa:${m.transformacion.definicion_id}:${m.transformacion.etapa_id}`, reglas: pasivasEtapaActiva(m) }] : []),
        ...pasivasAplicables(m).map((p, i) => ({ id: `pasiva:${p.id || i}`, reglas: p.reglas_motor || [], fuente: p })),
        ...habilidadesDe(m).filter(p => !requisitosFuente(m, p).length).map((p, i) => ({ id: `hab:${p.id || i}`, reglas: p.reglas || [], fuente: p })),
        ...Object.entries(piezas(m)).filter(([, p]) => !requisitosFuente(m, p).length).map(([slot, p]) => ({ id: `equipo:${p.id || slot}`, reglas: p.reglas || [], fuente: p })),
    ];
    const vistos = new Set();
    return fuentes.flatMap(f => f.reglas.map(regla => ({ clave: `${f.id}:${regla.id}`, regla, fuente: f.fuente }))).filter(r => { if (vistos.has(r.clave))
        return false; vistos.add(r.clave); return true; }).sort((a, b) => b.regla.prioridad - a.regla.prioridad || a.clave.localeCompare(b.clave));
}
function sujetoMotor(ctx, s) { return s === 'actor' ? ctx.actor : s === 'objetivo' ? ctx.objetivo : ctx.yo; }
function valorMotor(v, ctx) {
    if (typeof v === 'number')
        return v;
    if (!v)
        return 0;
    const m = sujetoMotor(ctx, v.desde || 'yo');
    const n = (v.bono || 0) + (v.dados ? dados(ctx.c, v.dados, v.caras || 6, ctx.rng, 'Regla') : 0) + (v.atributo ? (estadisticas(m)[v.atributo] || 0) : 0) + (v.evento ? ctx.cantidad : 0);
    const total = n * (v.escala ?? 1);
    if (!Number.isFinite(total) || Math.abs(total) > 100000000)
        throw Error('La fórmula produjo un valor fuera de rango.');
    return total;
}
function tieneMotor(m, clave) { return m.estados.some(e => e.tipo === clave || e.nombre === clave) || !!m.motor?.modificadores.some(e => e.clave === clave); }
function condicionMotor(c, ctx) {
    if (ctx.profundidad > 8)
        throw Error('Demasiados niveles de reglas.');
    const sub = { ...ctx, profundidad: ctx.profundidad + 1 };
    switch (c.tipo) {
        case 'siempre': return true;
        case 'estado_terminado': return ctx.estado_terminado === c.clave;
        case 'todas': return c.condiciones.every(x => condicionMotor(x, sub));
        case 'alguna': return c.condiciones.some(x => condicionMotor(x, sub));
        case 'no': return !condicionMotor(c.condicion, sub);
        case 'estado': return tieneMotor(sujetoMotor(ctx, c.sujeto), c.estado);
        case 'elemento': return elementoDe(ctx.efecto) === c.elemento;
        case 'probabilidad': return ctx.rng(100, "Activación de regla") <= c.porcentaje;
        case 'distancia': {
            const otro = sujetoMotor(ctx, c.sujeto), p = posicionesTablero(ctx.c);
            if (!p[ctx.yo.id] || !p[otro.id])
                return false;
            const d = distanciaEntreFichas(ctx.yo, p[ctx.yo.id], otro, p[otro.id]);
            return c.operador === '<=' ? d <= c.valor : d >= c.valor;
        }
        case 'comparar': {
            const m = sujetoMotor(ctx, c.sujeto), s = estadisticas(m);
            const actual = c.atributo === 'vida_actual' ? m.vida : c.atributo === 'ph_actual' ? m.ph : c.atributo === 'fatiga_actual' ? m.fatiga : s[c.atributo] || 0;
            const max = c.atributo === 'vida_actual' ? maxVida(m) : c.atributo === 'ph_actual' ? s.ph : c.atributo === 'fatiga_actual' ? s.fatiga : 100;
            const a = c.porcentaje ? (max ? actual / max * 100 : 0) : actual;
            return c.operador === '<' ? a < c.valor : c.operador === '<=' ? a <= c.valor : c.operador === '>' ? a > c.valor : c.operador === '>=' ? a >= c.valor : a === c.valor;
        }
    }
}
let profundidadMotor = 0;
function emitirMotor(c, evento, yo, actor, objetivo, rng, efecto, cantidad = 0, estadoTerminado) {
    if (['recibir_dano', 'matar', 'fin_combate'].includes(evento))
        progresar(c, yo, evento, undefined, actor);
    if (evento === 'recibir_dano' && cantidad > 0 && yo.vida > 0 && yo.vida * 4 <= maxVida(yo))
        progresar(c, yo, 'sobrevivir_impacto', undefined, actor);
    if (profundidadMotor >= 8) {
        log(c, 'Se detuvo una cadena de reglas al alcanzar 8 eventos.');
        return;
    }
    profundidadMotor++;
    try {
        for (const { clave, regla } of reglasMotor(yo))
            if (regla.evento === evento)
                ejecutarRegla(c, yo, clave, regla, actor, objetivo, rng, efecto, cantidad, false, estadoTerminado);
    }
    finally {
        profundidadMotor--;
    }
}
function ejecutarRegla(c, yo, clave, r, actor, objetivo, rng, efecto, cantidad = 0, manual = false, estadoTerminado) {
    const ctx = { alcanceManual: manual ? conAlcance({ ...basico(), efecto: 'estado', nombre: r.nombre, coste_ph: r.coste_ph }).tablero?.alcance : undefined, c, yo, actor, objetivo, rng, efecto, cantidad, profundidad: 0, fuente: clave.startsWith('equipo:') ? clave.split(':').slice(0, 2).join(':') : undefined, estado_terminado: estadoTerminado }, m = motor(yo);
    const cantidadEnTurno = m.usos_turno?.[clave]?.turno === yo.turnos ? m.usos_turno[clave].cantidad : 0;
    const error = (r.limite_por_turno || 0) > 0 && cantidadEnTurno >= (r.limite_por_turno || 0) ? 'Límite de usos por turno alcanzado.' : typeof r.coste_ph !== 'number' || !Number.isFinite(r.coste_ph) || r.coste_ph < 0 ? 'Coste de PH inválido.' : !condicionMotor(r.condicion, ctx) ? 'No se cumplen las condiciones.' : r.usos > 0 && (m.usos[clave] || 0) >= r.usos ? 'Sin usos restantes.' : (m.proximos[clave] || 0) > yo.turnos ? 'Regla en enfriamiento.' : phDisponibles(yo) < r.coste_ph ? 'PH insuficientes.' : r.coste_fatiga > 0 && (yo.agotado || yo.fatiga + r.coste_fatiga > (estadisticas(yo).fatiga || 0)) ? 'Fatiga insuficiente.' : '';
    if (error) {
        if (manual)
            throw Error(error);
        return;
    }
    yo.ph = phDisponibles(yo) - r.coste_ph;
    yo.fatiga += r.coste_fatiga;
    if (r.coste_fatiga) {
        yo.uso_fatiga = true;
        if (yo.fatiga >= (estadisticas(yo).fatiga || 0))
            yo.agotado = true;
    }
    m.usos[clave] = (m.usos[clave] || 0) + 1;
    if ((r.limite_por_turno || 0) > 0) {
        m.usos_turno ||= {};
        m.usos_turno[clave] = { turno: yo.turnos, cantidad: cantidadEnTurno + 1 };
    }
    m.proximos[clave] = yo.turnos + r.enfriamiento + 1;
    // Sin enfriamiento, distintas muertes durante un mismo turno sí cuentan.
    if (!r.enfriamiento)
        m.proximos[clave] = yo.turnos;
    log(c, `${yo.nombre} · ${r.nombre}`);
    // Tras comprobar y pagar la regla, antes de que sus efectos cambien la posición o la forma.
    encolarActivacion(c, r.animacion, yo);
    efectosMotor(r.efectos, ctx, clave);
    const [origen, id] = clave.split(':');
    if (id && ['pasiva', 'hab', 'equipo'].includes(origen))
        progresar(c, yo, 'activar_regla', id);
}
/** «Aplicar estado» de una regla con un estado de verdad: inmunidades, duración y primitivas como en una acción. */
function aplicarEstadoRegla(ctx, t, e, clave) {
    const def = e.estado_def && e.estado_def.id === clave ? e.estado_def : definicionBase(clave);
    if (!def)
        return false;
    const nombre = e.nombre?.trim() || def.nombre.split(':')[0];
    const permiso = puedeAplicar(ctx.c, t, def.id, def);
    if (permiso === 'no')
        return true;
    let turnos = turnosIniciales(def, e.duracion || 0);
    if (permiso === 'resiste' && turnos > 1) {
        turnos = Math.max(1, Math.floor(turnos / 2));
        log(ctx.c, `${t.nombre} resiste el estado: dura ${turnos} turno(s).`);
    }
    estado(t, def.id, nombre, turnos, bonosDefinicion(def), { ...(e.estado_def ? { def: e.estado_def } : {}), cd: 12, atributo: 'salvacion', fuente: ctx.yo.id, ...(def.duracion.tipo === 'hasta_su_turno' ? { inicio: true } : {}) });
    log(ctx.c, `${t.nombre} sufre ${nombre}.`);
    encolarEstado(ctx.c, t, def);
    return true;
}
function efectosMotor(efectos, ctx, origen) {
    if (ctx.profundidad > 8)
        throw Error('Demasiadas ramas de efectos.');
    for (const [indice, e] of efectos.entries()) {
        const pc = e.destino === 'cercanos' ? posicionesTablero(ctx.c) : undefined;
        const destinos = e.destino === 'cercanos' ? ctx.c.miembros.filter(m => m.id !== ctx.yo.id && combatienteActivo(m) && !m.manifestacion && !!pc[m.id] && !!pc[ctx.yo.id] && distanciaEntreFichas(ctx.yo, pc[ctx.yo.id], m, pc[m.id]) <= (e.radio || 1))
            : ['aliados', 'enemigos', 'todos'].includes(e.destino) ? ctx.c.miembros.filter(m => (m.vida > 0 || e.tipo === 'curar' && situacionCombatiente(m) !== 'muerto') && (e.destino === 'todos' || (e.destino === 'aliados' ? m.bando === ctx.yo.bando : m.bando !== ctx.yo.bando))) : [sujetoMotor(ctx, e.destino)];
        for (const t of destinos) {
            if (ctx.alcanceManual !== undefined && t.id !== ctx.yo.id && ['dano', 'estado', 'perder_accion'].includes(e.tipo)) {
                const p = posicionesTablero(ctx.c);
                if (distanciaAtaque(ctx.yo, p[ctx.yo.id], t, p[t.id]) > ctx.alcanceManual)
                    continue;
            }
            const v = () => valorMotor(e.valor, ctx), m = motor(t), clave = e.clave || `${origen}:${indice}`;
            switch (e.tipo) {
                case 'salvacion':
                case 'condicional': {
                    const exito = e.tipo === 'salvacion' ? salvacion(ctx.c, t, e.cd || 12, e.atributo || 'salvacion', ctx.rng) : condicionMotor(e.condicion || { tipo: 'siempre' }, ctx);
                    efectosMotor((exito ? e.exito : e.fallo) || [], { ...ctx, objetivo: t, profundidad: ctx.profundidad + 1 }, `${origen}:${indice}:${exito}`);
                    break;
                }
                case 'perder_accion':
                    t.accion_usada = true;
                    delete t.rafaga;
                    log(ctx.c, `${t.nombre} pierde su acción del turno.`);
                    break;
                case 'mensaje':
                    log(ctx.c, `${t.nombre}: ${e.nombre || 'Efecto activado'}`);
                    break;
                case 'curar':
                    curarCombatiente(t, v());
                    break;
                case 'ph': {
                    const limite = Math.max(0, estadisticas(t).ph || 0);
                    t.ph = Math.max(0, Math.min(limite, phDisponibles(t) + v()));
                    break;
                }
                case 'fatiga': {
                    const n = v();
                    if (n > 0 || !t.agotado)
                        t.fatiga += n;
                    if (t.fatiga >= (estadisticas(t).fatiga || 0) && t.fatiga > 0)
                        t.agotado = true;
                    break;
                }
                case 'dano': {
                    const antes = t.vida, perdido = Math.min(antes, Math.max(0, v()));
                    Object.assign(t, danarTransformado(t, perdido).actor);
                    log(ctx.c, `${t.nombre}: ${perdido} daño directo por regla (sin impacto ni ARM).`);
                    if (perdido > 0) {
                        emitirMotor(ctx.c, 'recibir_dano', t, ctx.yo, t, ctx.rng, undefined, perdido);
                        if (t.id !== ctx.yo.id)
                            emitirMotor(ctx.c, 'causar_dano', ctx.yo, ctx.yo, t, ctx.rng, undefined, perdido);
                    }
                    if (antes > 0 && t.vida <= 0) {
                        emitirMotor(ctx.c, 'morir', t, ctx.yo, t, ctx.rng);
                        if (t.id !== ctx.yo.id && t.bando !== ctx.yo.bando)
                            emitirMotor(ctx.c, 'matar', ctx.yo, ctx.yo, t, ctx.rng);
                    }
                    break;
                }
                case 'quitar_estado': {
                    const existia = tieneMotor(t, clave);
                    m.modificadores = m.modificadores.filter(x => x.clave !== clave);
                    m.habilidades = m.habilidades.filter(x => x.clave !== clave);
                    t.estados = t.estados.filter(x => !!x.foco || x.tipo !== clave && x.nombre !== clave);
                    normalizar(t);
                    if (existia)
                        emitirMotor(ctx.c, 'fin_efecto', t, ctx.yo, t, ctx.rng, undefined, 0, clave);
                    break;
                }
                case 'habilidad':
                    if (e.accion) {
                        m.habilidades = m.habilidades.filter(x => x.id !== `${origen}:${indice}`);
                        m.habilidades.push({ origen: ctx.fuente, id: `${origen}:${indice}`, clave, accion: copia(e.accion), duracion: e.duracion || 0, creado: t.turnos });
                    }
                    break;
                case 'estado':
                case 'transformar':
                case 'atributo': {
                    // Un estado real (catálogo o copia del grimorio) se aplica con sus primitivas; una clave propia sigue siendo un modificador.
                    if (e.tipo === 'estado' && aplicarEstadoRegla(ctx, t, e, clave))
                        break;
                    const cambios = e.tipo === 'atributo' ? [{ atributo: e.atributo || 'vida', operacion: e.operacion || 'sumar', valor: v() }] : e.tipo === 'transformar' ? (e.cambios || []).map(x => ({ ...x, valor: valorMotor(x.valor, ctx) })) : [];
                    if (e.permanente) {
                        for (const cambio of cambios) {
                            let delta = cambio.valor;
                            if (e.limite) {
                                const ganado = m.progreso.filter(x => x.regla === clave && x.atributo === cambio.atributo).reduce((a, x) => a + x.delta, 0);
                                delta = Math.max(0, Math.min(delta, e.limite - ganado));
                            }
                            if (delta) {
                                t.stats[cambio.atributo] = (t.stats[cambio.atributo] || 0) + delta;
                                m.progreso.push({ id: crypto.randomUUID(), atributo: cambio.atributo, delta, regla: clave });
                                log(ctx.c, `${t.nombre}: ${cambio.atributo} ${delta > 0 ? '+' : ''}${delta} permanente.`);
                            }
                        }
                    }
                    else {
                        if (!e.acumular)
                            m.modificadores = m.modificadores.filter(x => x.clave !== clave);
                        if (!e.limite || m.modificadores.filter(x => x.clave === clave).length < e.limite)
                            m.modificadores.push({ origen: ctx.fuente, clave, nombre: e.nombre || clave, creado: t.turnos, duracion: e.duracion || 0, cambios });
                    }
                    break;
                }
            }
            normalizar(t);
        }
    }
}
function caducarMotor(c, m, rng) {
    if (!m.motor)
        return;
    const terminados = [];
    m.motor.modificadores = m.motor.modificadores.filter(x => { if (x.duracion === 0 || x.creado >= m.turnos || --x.duracion > 0)
        return true; terminados.push(x.clave); return false; });
    m.motor.habilidades = m.motor.habilidades.filter(x => x.duracion === 0 || x.creado >= m.turnos || --x.duracion > 0);
    for (const clave of new Set(terminados))
        if (!m.motor.modificadores.some(x => x.clave === clave)) {
            m.motor.habilidades = m.motor.habilidades.filter(x => x.clave !== clave);
            normalizar(m);
            emitirMotor(c, 'fin_efecto', m, m, m, rng, undefined, 0, clave);
        }
}
export const ESPACIOS_EQUIPO = {
    casco: { nombre: 'Cabeza', tipos: ['casco'] }, pechera: { nombre: 'Torso', tipos: ['pechera'] }, pantalones: { nombre: 'Piernas', tipos: ['pantalones'] }, zapatos: { nombre: 'Botas', tipos: ['zapatos'] }, capa: { nombre: 'Capa', tipos: ['capa'] },
    mano_der: { nombre: 'Mano derecha', tipos: ['mano', 'dos_manos'] }, mano_izq: { nombre: 'Mano izquierda', tipos: ['mano', 'dos_manos'] },
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`acc_${i + 1}`, { nombre: `Accesorio ${i + 1}`, tipos: ['accesorio'] }])), titulo: { nombre: 'Título', tipos: ['titulo'] }
};
function manosSinAntorcha(m) {
    if (m.arma?.efecto.arma_slot === 'dos_manos')
        return 0;
    const equipo = { ...piezas(m) };
    if (Object.values(equipo).some(p => p.slot_tipo === 'dos_manos'))
        return 0;
    if (m.arma)
        equipo[m.arma.slot] = { nombre: m.arma.nombre, stats: {} };
    return Number(!equipo.mano_der) + Number(!equipo.mano_izq);
}
/** La antorcha en la mano ocupa una de las manos libres. */
export function manosLibres(m) {
    return Math.max(0, manosSinAntorcha(m) - (m.antorcha ? 1 : 0));
}
function activarEquipo(c, m, rng, ids) {
    for (const { clave, regla } of reglasMotor(m))
        if (regla.evento === 'equipar' && clave.startsWith('equipo:') && (!ids || ids.has(clave.split(':')[1])))
            ejecutarRegla(c, m, clave, regla, m, m, rng);
}
export function seleccionEquipo(m) { return Object.fromEntries(Object.entries(m.configuracion.equipamiento || {}).filter(([, p]) => p.id).map(([slot, p]) => [slot, p.id])); }
function bonosDeEquipo(equipo) {
    const bonos = {};
    for (const p of Object.values(equipo))
        for (const [k, v] of Object.entries(p.stats || {}))
            if (!['peso', 'durabilidad', 'dados_dano', 'caras_dano', 'dano', 'vida_objeto_actual'].includes(k))
                bonos[k] = (bonos[k] || 0) + v;
    return bonos;
}
export function cambiarEquipo(c, actorId, seleccion, rng = dadoSeguro) {
    return registrar(c, () => {
        const n = copia(c), m = n.miembros.find(v => v.id === actorId);
        if (!m)
            throw Error('Personaje inexistente.');
        if (n.fase === 'finalizado')
            throw Error('El encuentro ha terminado.');
        if (n.fase === 'en_curso' && (n.actual !== m.id || presupuestoRestante(n, m).principal <= 0 || m.vida <= 0))
            throw Error('Cambiar equipo requiere tu turno y una acción disponible.');
        const anterior = m.configuracion.equipamiento || {}, reserva = new Map([...(m.configuracion.reserva || []), ...Object.values(anterior)].filter(p => p.id).map(p => [p.id, p]));
        const elegido = {}, usados = new Set();
        for (const [slot, id] of Object.entries(seleccion)) {
            if (!id)
                continue;
            const espacio = ESPACIOS_EQUIPO[slot], pieza = reserva.get(id);
            if (!espacio || !pieza || (pieza.tipo_creacion && !['objeto', 'titulo'].includes(pieza.tipo_creacion)) || !espacio.tipos.includes(pieza.slot_tipo || 'ninguno'))
                throw Error('Objeto incompatible o fuera del inventario.');
            if (usados.has(id))
                throw Error('Una misma pieza no puede ocupar dos espacios.');
            usados.add(id);
            const faltan = requisitosFuente(m, pieza);
            if (faltan.length)
                throw Error(`${pieza.nombre}: ${faltan.join('; ')}`);
            elegido[slot] = pieza;
        }
        if (n.fase === 'en_curso' && n.politica?.modo !== 'entrenamiento' && (anterior.titulo?.id || '') !== (elegido.titulo?.id || ''))
            throw Error('El título solo se puede cambiar fuera de combate.');
        if (m.separado && (anterior[m.separado.slot]?.id || '') !== (elegido[m.separado.slot]?.id || ''))
            throw Error(`${anterior[m.separado.slot]?.nombre || 'El objeto'} está separado: únelo antes de cambiarlo.`);
        const manifestada = m.separado ? n.miembros.find(x => x.id === m.separado.manifestacion) : undefined;
        const liberaManos = !!manifestada && !manifestada.manifestacion?.def.reservar_manos;
        const dosManos = (slot) => elegido[slot]?.slot_tipo === 'dos_manos' && !(liberaManos && slot === m.separado?.slot);
        if ((dosManos('mano_der') && elegido.mano_izq) || (dosManos('mano_izq') && elegido.mano_der))
            throw Error('Un arma de dos manos ocupa ambas manos.');
        if (JSON.stringify(Object.entries(seleccionEquipo(m)).sort()) === JSON.stringify(Object.entries(seleccion).filter(([, id]) => id).sort()))
            throw Error('No hay cambios de equipamiento.');
        const antiguos = new Set(Object.values(anterior).map(p => p.id).filter(Boolean)), nuevos = new Set(Object.values(elegido).map(p => p.id).filter(Boolean));
        for (const { clave, regla } of reglasMotor(m))
            if (regla.evento === 'desequipar' && clave.startsWith('equipo:') && !nuevos.has(clave.split(':')[1]))
                ejecutarRegla(n, m, clave, regla, m, m, rng);
        if (m.motor) {
            const retirar = (origen) => !!origen && origen.startsWith('equipo:') && !nuevos.has(origen.slice(7));
            m.motor.modificadores = m.motor.modificadores.filter(x => !retirar(x.origen));
            m.motor.habilidades = m.motor.habilidades.filter(x => !retirar(x.origen));
        }
        const viejos = bonosDeEquipo(anterior), actuales = bonosDeEquipo(elegido);
        for (const k of new Set([...Object.keys(viejos), ...Object.keys(actuales)])) {
            const delta = -(viejos[k] || 0) + (actuales[k] || 0);
            m.stats[k] = (m.stats[k] || 0) + delta;
            if (m.transformacion)
                m.transformacion.stats_originales[k] = (m.transformacion.stats_originales[k] || 0) + delta;
        }
        const cambianManos = ['mano_der', 'mano_izq'].some(k => anterior[k]?.id !== elegido[k]?.id);
        if (cambianManos)
            delete m.arma;
        m.configuracion.habilidades = m.configuracion.habilidades?.filter(h => !h.id || !reserva.has(h.id) || ['habilidad', 'pasiva'].includes(reserva.get(h.id)?.tipo_creacion || ''));
        m.configuracion.equipamiento = elegido;
        m.configuracion.bonos_equipamiento = actuales;
        m.configuracion.reserva = [...reserva.values()];
        activarEquipo(n, m, rng, new Set([...nuevos].filter((id) => !!id && !antiguos.has(id))));
        normalizar(m);
        if (n.fase === 'en_curso') {
            m.accion_usada = true;
            cerrarPrincipal(n, m);
        }
        log(n, `${m.nombre} cambia su equipamiento${n.fase === 'en_curso' ? ' y consume su acción' : ''}. Manos libres: ${manosLibres(m)}.`);
        return n;
    });
}
export function accionesObjeto(m, p) {
    if (p.tipo_creacion && p.tipo_creacion !== 'objeto')
        return [];
    if (requisitosFuente(m, p).length)
        return [];
    p = fuenteConNivel(m, p);
    const equipado = Object.values(m.configuracion.equipamiento || {}).some(v => v.id === p.id);
    if (!equipado && !p.consumible && p.slot_tipo && p.slot_tipo !== 'ninguno')
        return [];
    return [...(p.efectos || []).filter(e => !e.solo_pasivo && !reaccionDe(normalizarReaccion(e))).filter(e => cumpleFase(m, e.requisito_forma)).map(e => ({ id: e.id, nombre: e.nombre, coste_ph: e.coste_ph || 0, coste_fatiga: e.coste_fatiga || 0 })), ...(p.reglas || []).filter(r => r.evento === 'usar').map(r => ({ id: 'regla:' + r.id, nombre: r.nombre, coste_ph: r.coste_ph, coste_fatiga: r.coste_fatiga }))].map(a => ({ ...a, bloqueada: phDisponibles(m) < a.coste_ph ? 'PH insuficientes.' : a.coste_fatiga > 0 && (m.agotado || m.fatiga + a.coste_fatiga > (estadisticas(m).fatiga || 0)) ? 'Fatiga insuficiente.' : undefined }));
}
export function usarObjeto(c, actorId, objetoId, efectoId, objetivoId, rng = dadoSeguro) {
    const n = registrar(c, () => {
        const n = copia(c), m = n.miembros.find(x => x.id === actorId);
        // La acción disponible la decide el presupuesto (actuarInterno): un objeto adicional o legendario no exige la principal.
        if (!m || n.fase !== 'en_curso' || n.actual !== m.id || m.vida <= 0)
            throw Error('Usar un objeto requiere tu turno y una acción disponible.');
        const p = m.configuracion.reserva?.find(p => p.id === objetoId);
        if (!p || !accionesObjeto(m, p).some(a => a.id === efectoId))
            throw Error('Este objeto no está disponible o debes equiparlo primero.');
        const objetivo = n.miembros.find(v => v.id === objetivoId);
        if (!objetivo || situacionCombatiente(objetivo) === 'muerto')
            throw Error('Selecciona un objetivo vivo.');
        const slot = Object.entries(m.configuracion.equipamiento || {}).find(([, v]) => v.id === p.id)?.[0];
        const temporal = 'inventario-' + p.id;
        if (!slot)
            (m.configuracion.habilidades ||= []).push({ ...fuenteConNivel(m, p), id: temporal });
        const id = efectoId.startsWith('regla:') ? `regla:${slot ? 'equipo:' + p.id : 'hab:' + temporal}:${efectoId.slice(6)}` : slot ? `equipo:${slot}:${efectoId}` : `hab:${temporal}:${efectoId}`;
        // Mismo presupuesto que cualquier acción: con varias principales no se pierde la siguiente, y las adicionales no gastan la principal.
        const resultado = actuarInterno(n, m.id, id, objetivoId, rng, false, undefined, false, []), actor = resultado.miembros.find(v => v.id === actorId);
        actor.configuracion.habilidades = actor.configuracion.habilidades?.filter(h => h.id !== temporal);
        if (!slot) {
            progresar(resultado, actor, 'uso', objetoId);
            if (efectoId.startsWith('regla:'))
                progresar(resultado, actor, 'activar_regla', objetoId);
        }
        if (p.consumible) {
            actor.configuracion.reserva = actor.configuracion.reserva?.filter(v => v.id !== p.id);
            actor.configuracion.consumidos = [...new Set([...(actor.configuracion.consumidos || []), p.id])];
            if (slot) {
                // Solo los objetos no equipables deben marcarse consumibles.
                throw Error('Guarda el objeto antes de consumirlo.');
            }
            log(resultado, `${actor.nombre} consume ${p.nombre}.`);
        }
        else
            log(resultado, `${actor.nombre} usa ${p.nombre}.`);
        return resultado;
    });
    const efecto = c.miembros.find(m => m.id === actorId)?.configuracion.reserva?.find(p => p.id === objetoId)?.efectos?.find(e => e.id === efectoId);
    return animarAccion(c, n, actorId, efecto, efectoId, objetivoId);
}
/** Prefijo de las acciones de invocar en la barra: `invocar:<id de la habilidad>`. */
export const PREFIJO_INVOCAR = 'invocar:';
function cumpleFase(m, r) {
    if (!r)
        return true;
    const formas = [...habilidadesDe(m), ...Object.values(piezas(m))].flatMap(f => (f.efectos || []).flatMap(e => e.transformacion ? [e.transformacion] : []));
    const defineAtributo = (e) => Object.hasOwn(e.stats, r.atributo) || Object.hasOwn(e.bonos || {}, r.atributo);
    if (!formas.some(d => d.etapas.some(defineAtributo)))
        return (estadisticas(m)[r.atributo] || 0) >= r.minimo;
    const etapa = formas.find(d => d.id === m.transformacion?.definicion_id)?.etapas.find(e => e.id === m.transformacion?.etapa_id);
    return !!etapa && defineAtributo(etapa) && ((etapa.stats[r.atributo] || 0) + (etapa.bonos?.[r.atributo] || 0)) >= r.minimo;
}
/** Habilidades del combatiente que traen una criatura. */
export function fuentesInvocacion(m) {
    return habilidadesDe(m).filter(h => !!h.id && !!h.configuracion_invocacion && typeof h.configuracion_invocacion === 'object' && !requisitosFuente(m, h).length && cumpleFase(m, h.configuracion_invocacion.requisito_forma));
}
/** Criaturas en pie que `actorId` mantiene (opcionalmente, de una habilidad). */
export function invocacionesDe(c, actorId, habilidad) {
    return c.miembros.filter(m => m.invocacion?.invocador === actorId && (!habilidad || m.invocacion.habilidad === habilidad) && m.vida > 0);
}
/** Por qué no se puede invocar con esta habilidad ahora (sin contar turno ni acción disponible). */
export function motivoNoInvocar(c, actor, habilidad) {
    const config = habilidad.configuracion_invocacion;
    if (!config)
        return 'Esta habilidad no invoca.';
    const faltan = requisitosFuente(actor, habilidad);
    if (faltan.length)
        return faltan.join('; ');
    if (!cumpleFase(actor, config.requisito_forma))
        return 'Requiere una fase superior activa.';
    const maxActivas = config.maxActivas ?? 1;
    if (invocacionesDe(c, actor.id, habilidad.id).length >= maxActivas)
        return maxActivas === 1 ? 'Ya tienes esta criatura en el campo.' : `Ya tienes ${maxActivas} criaturas de esta habilidad en el campo.`;
    const ph = config.costePh ?? 0, fatiga = config.costeFatiga ?? 0;
    if (phDisponibles(actor) < ph)
        return `PH insuficientes: necesitas ${ph}.`;
    if (fatiga > 0 && (actor.agotado || actor.fatiga + fatiga > (estadisticas(actor).fatiga || 0)))
        return 'Fatiga insuficiente para invocar.';
    if (c.miembros.length >= 100)
        return 'Máximo cien participantes.';
    return undefined;
}
/** Acciones de invocar de `acciones()` con los límites que dependen del combate (criaturas activas, recursos, aforo). */
export function accionesInvocacion(c, m) {
    return acciones(m).filter(a => a.invocacion).map(a => ({ ...a, bloqueada: a.bloqueada || motivoNoInvocar(c, m, a.invocacion) }));
}
/** Las acciones del combatiente para la barra, con las invocaciones ya limitadas. */
export function accionesEnCombate(c, m) {
    const stats = estadisticas(m), sellada = selloMagico(m), posiciones = posicionesTablero(c);
    return [...acciones(m).map(a => {
            const e = a.efecto;
            const bloqueada = a.bloqueada || (a.invocacion ? motivoNoInvocar(c, m, a.invocacion) :
                sellada && esMagica(e) && e.efecto !== 'transformacion' ? 'El colapso energético bloquea las habilidades mágicas.' :
                    (e.coste_ph || 0) > 0 && (stats.silencio_ph || 0) > 0 && e.efecto !== 'transformacion' ? 'Silencio del Núcleo impide gastar PH.' :
                        ataqueEnVuelo(capaCombatiente(m), e) === 'picado' && !destinoDelPicado(c, m, posiciones[m.id], posiciones) ? 'Necesitas una casilla libre cerca para aterrizar.' :
                            e.requiere_zona && !(c.zonas || []).some(z => z.creador === m.id && z.def.id === e.requiere_zona) ? 'Requiere una zona activa.' : undefined);
            const enfriamiento = a.regla ? Math.max(0, (m.motor?.proximos[a.regla] || 0) - m.turnos) : m.cooldowns[a.id.split('>')[0]] || 0;
            const temidos = e.efecto === 'dano' ? m.estados.filter(s => s.fuente && primitivas(definicionDe(s), 'movimiento_forzado').some(p => p.no_ataca_fuente)).map(s => s.fuente) : [];
            const bloqueos_objetivo = e.contacto_visual || e.requiere_punto_debil || e.requiere_control_fuente || e.descarga || temidos.length ? Object.fromEntries(c.miembros.flatMap(t => {
                if (!mismoTablero(m, t))
                    return [];
                const motivo = temidos.includes(t.id) ? 'El miedo impide atacar a este objetivo.' :
                    e.contacto_visual && !contactoEntre(c, m, t, posiciones) ? 'Se requiere contacto visual mutuo.' :
                        e.requiere_punto_debil && !golpeOcular(c, m, t) ? 'Ataca desde una dirección débil visible.' :
                            e.requiere_control_fuente && controlDe(t)?.fuente !== m.id ? 'El objetivo debe estar bajo tu control.' :
                                e.descarga && !(c.conexiones || []).some(k => k.tipo === 'objetivo' && k.clave === e.descarga.clave && k.origen === m.id && k.destino === t.id) ? 'El objetivo debe estar conectado.' : undefined;
                return motivo ? [[t.id, motivo]] : [];
            })) : undefined;
            const emisor = e.conexion?.cable ? manifestacionDe(c, m) : undefined;
            return { ...a, bloqueada, enfriamiento, bloqueos_objetivo, ...(emisor ? { objetivos_excepcion: [emisor.id] } : {}) };
        }), ...accionesSostener(c, m)];
}
/** Las criaturas cuyo invocador cae o deja el combate se desvanecen al instante. */
function desvanecerHuerfanas(n) {
    for (const m of n.miembros) {
        if (!m.invocacion || m.vida <= 0 || m.manifestacion)
            continue;
        const dueno = n.miembros.find(x => x.id === m.invocacion.invocador);
        if (dueno && combatienteActivo(dueno))
            continue;
        m.invocacion.retirada = true;
        m.vida = 0;
        log(n, `${m.nombre} se desvanece: ${dueno?.nombre || 'quien la invocó'} ya no puede sostenerla.`);
    }
}
/** Resuelve únicamente una derrota real, antes de retirar la ficha del campo. */
function resolverCaidasInvocacion(n, rng) {
    const caidas = n.miembros.filter(m => m.vida <= 0 && m.invocacion?.al_caer && !m.invocacion.retirada);
    if (!caidas.length)
        return;
    const posiciones = posicionesTablero(n);
    for (const m of caidas) {
        const invocacion = m.invocacion, caida = invocacion.al_caer;
        invocacion.retirada = true;
        const origen = posiciones[m.id] ?? m.posicion, creador = n.miembros.find(a => a.id === invocacion.invocador);
        if (!origen || !creador)
            continue;
        const celdas = casillasHuella(m, origen).flatMap(p => areaDesde(p, p, { alcance: 0, forma: 'circulo', tamano: caida.radio, afecta: 'todos' }, dimensionesTablero(n)))
            .filter(p => n.mapa?.celdas[claveHuella(p)] !== 'muro' && lineaEntreFichas(m, origen, {}, p, n.mapa));
        encolarActivacion(n, caida.animacion, origen, true);
        const zona = crearZona(n, creador, caida.zona, celdas, rng);
        if (zona)
            aplicarContacto(n, zona, false);
    }
}
/** Las invocaciones caídas o terminadas dejan el campo (salvo la que aún tiene el turno, que se va al cerrarlo). */
function retirarInvocaciones(n) {
    n.miembros = n.miembros.filter(m => !(m.invocacion && m.vida <= 0 && m.id !== n.actual));
}
/** Valida forma y tamaño de lo que propone un jugador (la clase la valida la pantalla del GM). */
function propuestaSegura(p) {
    if (p === undefined || p === null)
        return undefined;
    const x = p;
    const lista = (v) => Array.isArray(v) && v.length <= 20 && v.every(i => typeof i === 'string' && i.length <= 80) ? v : null;
    const stats = x.stats && typeof x.stats === 'object' && !Array.isArray(x.stats) ? Object.entries(x.stats) : null;
    if (typeof x.nombre !== 'string' || x.nombre.length > 60 || (x.apariencia !== undefined && (typeof x.apariencia !== 'string' || x.apariencia.length > 500)) || !stats || stats.length > 60
        || stats.some(([k, v]) => k.length > 40 || typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1000000) || !lista(x.habilidades) || !lista(x.pasivas))
        throw Error('Propuesta de invocación inválida.');
    return { nombre: x.nombre.trim(), ...(x.apariencia ? { apariencia: String(x.apariencia) } : {}), stats: Object.fromEntries(stats), habilidades: [...x.habilidades], pasivas: [...x.pasivas] };
}
/** El jugador pide invocar en su turno: queda pendiente hasta que la pantalla del GM la valide. No paga nada todavía. */
export function solicitarInvocacion(c, actorId, habilidadId, propuesta) {
    const actor = c.miembros.find(m => m.id === actorId);
    if (c.fase !== 'en_curso' || c.actual !== actorId || !actor || !combatienteActivo(actor) || presupuestoRestante(c, actor).principal <= 0)
        throw Error('Solo puedes invocar durante tu turno con una acción disponible.');
    if (c.reaccion_pendiente)
        throw Error('Hay una reacción pendiente de respuesta.');
    if (c.solicitud_invocacion)
        throw Error('Ya hay una invocación esperando validación.');
    const h = habilidadesDe(actor).find(x => x.id === habilidadId && x.configuracion_invocacion);
    if (!h)
        throw Error('Esa habilidad no invoca o no la tienes.');
    const motivo = motivoNoInvocar(c, actor, h);
    if (motivo)
        throw Error(motivo);
    const p = propuestaSegura(propuesta);
    if (h.configuracion_invocacion.modo === 'jugador_en_combate' && !p)
        throw Error('Diseña tu criatura antes de invocarla.');
    const n = copia(c);
    n.solicitud_invocacion = { id: crypto.randomUUID(), actor: actorId, habilidad: habilidadId, ronda: c.ronda, ...(p && h.configuracion_invocacion.modo === 'jugador_en_combate' ? { propuesta: p } : {}) };
    if (n.invocacion_rechazada?.actor === actorId)
        delete n.invocacion_rechazada;
    log(n, `${actor.nombre} empieza a invocar con ${h.nombre}…`);
    return n;
}
/** Retira la solicitud pendiente: la cancela quien la pidió o la rechaza el GM (con motivo). */
export function cancelarInvocacion(c, actorId, motivo) {
    const sol = c.solicitud_invocacion;
    if (!sol || sol.actor !== actorId)
        throw Error('No hay una invocación pendiente.');
    const n = copia(c);
    delete n.solicitud_invocacion;
    const actor = n.miembros.find(m => m.id === actorId);
    if (motivo) {
        n.invocacion_rechazada = { id: sol.id, actor: actorId, motivo };
        log(n, `La invocación de ${actor?.nombre || 'un combatiente'} no se completa: ${motivo}`);
    }
    else
        log(n, `${actor?.nombre || 'Un combatiente'} cancela su invocación.`);
    return n;
}
/** Invocar es una acción atómica: el llamador valida la propuesta antes de pagar. */
export function incorporarInvocacion(c, actorId, habilidad, preparado, duracion, maxActivas = 1, rng = dadoSeguro, apariencia) {
    const actor = c.miembros.find(m => m.id === actorId);
    if (c.fase !== "en_curso" || c.actual !== actorId || !actor || !combatienteActivo(actor) || presupuestoRestante(c, actor).principal <= 0)
        throw Error("Solo puedes invocar durante tu turno con una acción disponible.");
    // La configuración sale de la habilidad que tiene equipada, nunca de la que llega del cliente.
    const equipada = habilidadesDe(actor).find(h => h.id === habilidad.id && h.configuracion_invocacion);
    if (!equipada)
        throw Error("Habilidad no equipada.");
    const config = equipada.configuracion_invocacion;
    if (!config || !Number.isInteger(duracion) || duracion < 1 || !Number.isInteger(maxActivas) || maxActivas < 1)
        throw Error("Configuración de invocación inválida.");
    if (config.duracionTurnos != null && duracion !== config.duracionTurnos || maxActivas !== (config.maxActivas ?? 1))
        throw Error("Los límites de invocación cambiaron.");
    if (actor.rafaga?.restantes)
        throw Error("No puedes invocar en este momento.");
    if (config.al_caer) {
        const { radio, zona } = config.al_caer;
        if (!Number.isInteger(radio) || radio < 0 || radio > 6)
            throw Error('Radio al caer inválido.');
        const error = validarZona(zona);
        if (error)
            throw Error(error);
    }
    const ph = config.costePh ?? 0, fatiga = config.costeFatiga ?? 0;
    if (!Number.isInteger(ph) || !Number.isInteger(fatiga) || ph < 0 || fatiga < 0)
        throw Error("Costes inválidos.");
    const motivo = motivoNoInvocar(c, actor, equipada);
    if (motivo)
        throw Error(motivo.startsWith('PH') || motivo.startsWith('Fatiga') ? "No tienes recursos suficientes para invocar." : motivo.startsWith('Ya tienes') ? "Ya alcanzaste el límite de invocaciones activas." : motivo);
    return registrar(c, () => {
        const posiciones = posicionesTablero(c);
        const temporal = { ...c, fase: "preparacion", miembros: c.miembros.map(m => ({ ...m, posicion: posiciones[m.id] })) };
        const plantilla = { ...preparado, id: crypto.randomUUID() };
        const vinculos = config.modo === 'plantilla_temporal' ? config.reflejar_vinculos : undefined;
        if (vinculos) {
            const base = plantilla.configuracion;
            const idFuente = (f) => f.forja_id || f.id || '';
            const conocidas = new Set(base.habilidades?.map(idFuente));
            const habilidades = habilidadesDe(actor).filter(h => vinculos.habilidades?.includes(idFuente(h)) && !requisitosFuente(actor, h).length && !conocidas.has(idFuente(h)));
            const equipo = Object.fromEntries(Object.entries(piezas(actor)).filter(([slot, p]) => !base.equipamiento?.[slot] && !(p.consumible || p.tipo_creacion !== 'objeto') && !actor.configuracion.consumidos?.includes(p.id || '') &&
                p.efectos?.some(e => e.origen && vinculos.plantillas_equipo?.includes(e.origen.plantilla))));
            const bonos = bonosDeEquipo(equipo);
            plantilla.stats = { ...plantilla.stats };
            const bonosTotales = { ...base.bonos_equipamiento };
            for (const [k, v] of Object.entries(bonos)) {
                plantilla.stats[k] = (plantilla.stats[k] || 0) + v;
                bonosTotales[k] = (bonosTotales[k] || 0) + v;
            }
            plantilla.configuracion = { ...base, raza: actor.configuracion.raza, linaje_raza: actor.configuracion.linaje_raza,
                habilidades: [...base.habilidades || [], ...copia(habilidades)], equipamiento: { ...base.equipamiento, ...copia(equipo) },
                bonos_equipamiento: bonosTotales, reserva: [...base.reserva || Object.values(base.equipamiento || {}), ...copia(Object.values(equipo))] };
        }
        const n = agregar(temporal, plantilla, actor.bando, rng);
        n.fase = c.fase;
        const criatura = n.miembros[n.miembros.length - 1], p = posicionesTablero(n)[criatura.id];
        if (!p)
            throw Error('No hay espacio libre para la ficha invocada.');
        criatura.posicion = p;
        const a = n.miembros.find(m => m.id === actorId);
        a.ph = phDisponibles(a) - ph;
        a.fatiga += fatiga;
        if (fatiga)
            a.uso_fatiga = true;
        a.accion_usada = true;
        cerrarPrincipal(n, a);
        delete a.solicitud_invocacion;
        if (equipada.id)
            progresar(n, a, 'uso', equipada.id);
        const imagen = (config.reflejar_apariencia && a.configuracion.imagen_url) || config.imagen;
        if (imagen)
            criatura.configuracion.imagen_url = imagen;
        if (config.modo === 'plantilla_temporal' && config.acciones?.length)
            criatura.configuracion.acciones_personaje = copia(config.acciones);
        if (config.reflejar_apariencia)
            criatura.nombre = `Copia de ${a.nombre}`;
        criatura.invocacion = { invocador: actorId, habilidad: equipada.id, restantes: duracion,
            ...(apariencia ? { apariencia } : {}), ...(config.al_caer ? { al_caer: copia(config.al_caer) } : {}) };
        encolarActivacion(n, config.entrada, criatura);
        if (n.solicitud_invocacion?.actor === actorId)
            delete n.solicitud_invocacion;
        if (n.invocacion_rechazada?.actor === actorId)
            delete n.invocacion_rechazada;
        log(n, `${a.nombre} invoca a ${criatura.nombre} durante ${duracion} turnos propios.`);
        return n;
    });
}
/** Tablero inicial sin editor de mapas. Las posiciones se guardan en el encuentro. */
/** Columnas y filas del tablero (sin zonas ni cables). */
function medidasTablero(c) {
    return c.mapa ? { columnas: c.mapa.columnas, filas: c.mapa.filas } : { columnas: 12, filas: Math.max(8, Math.ceil(c.miembros.length / 8) + 2) };
}
export function dimensionesTablero(c) {
    // Los cables entre emisores se pintan como franjas en el tablero (mismo canal visual que las zonas).
    const cables = c.conexiones?.filter(k => k.tipo === 'cable') || [];
    const pos = cables.length ? posicionesTablero(c) : {};
    const franjas = cables.flatMap(k => pos[k.origen] && pos[k.destino] ? [{ uid: k.uid, nombre: k.nombre, color: 'violeta', aspecto: 'tormenta', bando: c.miembros.find(m => m.id === k.origen)?.bando || '',
            celdas: casillasSegmento(pos[k.origen], pos[k.destino]).map(claveCasilla), restantes: 0, frase: `${k.nombre}: daña a quien lo toque.` }] : []);
    const portadores = c.miembros.filter(m => !!dominioDe(m));
    const dimensiones = medidasTablero(c), posiciones = portadores.length ? posicionesTablero(c) : {};
    const dominios = portadores.flatMap(m => {
        const d = dominioDe(m), p = posiciones[m.id];
        return d && p ? [{ uid: `dominio:${m.id}`, nombre: 'Dominio ocular', color: 'rojo', aspecto: 'campo', bando: m.bando,
                celdas: casillasDominio(p, d, dimensiones), restantes: 0, frase: `Dominio ocular · CD ${d.cd}` }] : [];
    });
    const todas = [...(c.zonas?.length ? zonasParaTablero(c.zonas) : []), ...franjas, ...dominios];
    const zonas = todas.length ? { zonas: todas } : {};
    return c.mapa ? { columnas: c.mapa.columnas, filas: c.mapa.filas, ...zonas } : { columnas: 12, filas: Math.max(8, Math.ceil(c.miembros.length / 8) + 2), ...zonas };
}
// ── Primitiva «Manifestación remota» (lib/manifestacion.ts): un objeto equipado que actúa como entidad propia. ──
/** Portador de una manifestación (o undefined). */
export function portadorDe(c, m) {
    return m.manifestacion ? c.miembros.find(x => x.id === m.manifestacion.portador) : undefined;
}
/** Manifestación separada de un portador (o undefined). */
export function manifestacionDe(c, m) {
    const id = m.separado?.manifestacion;
    return id ? c.miembros.find(x => x.id === id && !x.manifestacion?.unida) : undefined;
}
/** Quién paga los PH de lo que hace `m`: una manifestación puede cargar el coste a su portador. */
export function pagadorDe(c, m) {
    if (m.manifestacion?.def.paga !== 'portador')
        return m;
    return portadorDe(c, m) || m;
}
/** Efectos de una pieza que usa la manifestación (los demás siguen en el portador). */
const efectosDeManifestacion = (p) => (p.efectos || []).filter(e => e.remoto?.emisor === 'manifestacion');
/** Trayectos de esta resolución (para el barrido del cable). */
const trayectosPendientes = new WeakMap();
function anotarTrayecto(n, id, puntos) {
    if (puntos.length < 2)
        return;
    const t = trayectosPendientes.get(n) || {};
    t[id] = [...(t[id] || []), ...puntos.map(p => ({ ...p }))];
    trayectosPendientes.set(n, t);
}
/** Separa la pieza de la acción como entidad en `centro`. Pagan coste y acción como cualquier acción. */
function separarManifestacion(n, a, act, centro, rng) {
    const def = act.efecto.manifestacion;
    if (a.separado)
        throw Error('El objeto ya está separado.');
    if (a.manifestacion)
        throw Error('Una manifestación no puede separar otra.');
    const [origen, slot] = act.id.split(':');
    const pieza = origen === 'equipo' ? piezas(a)[slot] : undefined;
    if (!pieza)
        throw Error('Solo un objeto equipado puede separarse.');
    if (!centro || !Number.isInteger(centro.x) || !Number.isInteger(centro.y))
        throw Error('Elige la casilla donde aparece.');
    const pos = posicionesTablero(n), desde = pos[a.id];
    if (!desde || distanciaEntreFichas(a, desde, {}, centro) > def.alcance_separar)
        throw Error(`Debe aparecer a ${def.alcance_separar} casillas o menos.`);
    const dims = dimensionesTablero(n), ocupadas = new Set(casillasOtras(n.miembros, pos, '').map(claveHuella));
    const muro = (q) => q.x < 0 || q.y < 0 || q.x >= dims.columnas || q.y >= dims.filas || n.mapa?.celdas[claveHuella(q)] === 'muro';
    if (!lineaEntreFichas(a, desde, {}, centro, n.mapa))
        throw Error('Un muro bloquea la trayectoria.');
    // Lanzamiento: recorre la línea hasta la casilla elegida y, si está ocupada, sigue hasta la siguiente libre.
    let destino = { ...centro };
    const recorrido = def.lanzamiento ? [...casillasSegmento(desde, centro), { ...centro }] : [];
    if (def.lanzamiento && !muro(centro) && ocupadas.has(claveHuella(centro))) {
        const paso = { x: Math.sign(centro.x - desde.x), y: Math.sign(centro.y - desde.y) };
        let q = { ...centro }, libre = false;
        for (let i = 0; i < 60 && (paso.x || paso.y); i++) {
            q = { x: q.x + paso.x, y: q.y + paso.y };
            if (muro(q))
                break;
            recorrido.push({ ...q });
            if (!ocupadas.has(claveHuella(q))) {
                libre = true;
                break;
            }
        }
        if (!libre)
            throw Error('No hay una casilla libre al final de la trayectoria.');
        destino = q;
    }
    if (muro(destino) || ocupadas.has(claveHuella(destino)))
        throw Error('La casilla está ocupada o fuera del tablero.');
    const coste = act.efecto.coste_ph || 0, fatiga = act.efecto.coste_fatiga || 0;
    if (phDisponibles(a) < coste)
        throw Error('PH insuficientes.');
    if (fatiga && (a.agotado || a.fatiga + fatiga > (estadisticas(a).fatiga || 0)))
        throw Error('Fatiga insuficiente.');
    a.ph = phDisponibles(a) - coste;
    a.fatiga += fatiga;
    if (fatiga)
        a.uso_fatiga = true;
    const id = `manifestacion:${a.id}:${slot}:${n.ronda}:${a.turnos}`;
    const temporal = { ...n, fase: 'preparacion', miembros: n.miembros.map(m => ({ ...m, posicion: pos[m.id] })) };
    const nombre = def.nombre?.trim() || pieza.nombre;
    const r = agregar(temporal, { id, forja_id: null, nombre, stats: { vida: def.vida, ph: def.ph, armadura: def.armadura, movimiento: def.movimiento, salvacion: 0, bono_impacto: estadisticas(a).bono_impacto || 0, iniciativa: 0 },
        configuracion: { tipo_creacion: 'personaje', imagen_url: pieza.imagen_url, habilidades: [{ id: pieza.id || slot, nombre: pieza.nombre, stats: {}, efectos: copia(efectosDeManifestacion(pieza)), imagen_url: pieza.imagen_url }] } }, a.bando, rng);
    r.fase = n.fase;
    const m = r.miembros.find(x => x.id === id);
    m.posicion = { ...destino };
    m.invocacion = { invocador: a.id, habilidad: `manifestacion:${slot}`, restantes: 0 };
    m.manifestacion = { portador: a.id, slot, objeto_id: pieza.id, def: copia(def) };
    const portador = r.miembros.find(x => x.id === a.id);
    portador.separado = { manifestacion: id, slot };
    portador.accion_usada = true;
    if (act.enfriamiento)
        portador.cooldowns[act.id] = act.enfriamiento + 1;
    const geo = geometriaPendiente.get(n);
    if (geo)
        geometriaPendiente.set(r, geo);
    n = r;
    anotarTrayecto(n, id, [desde, ...recorrido.length ? recorrido : [destino]]);
    if (def.lanzamiento)
        n.evento_visual = { ...(n.evento_visual || { id: crypto.randomUUID(), nombre: pieza.nombre, dados: [] }), movimientos: [...(n.evento_visual?.movimientos || []), { id, desde, hasta: destino, tipo: 'dash' }] };
    log(n, `${portador.nombre} ${def.lanzamiento ? 'lanza' : 'separa'} ${pieza.nombre}: aparece en (${destino.x + 1}, ${destino.y + 1}) con iniciativa ${m.iniciativa}.`);
    if (def.lanzamiento)
        danarAlLanzar(n, m, portador, recorrido, def.lanzamiento, rng);
    emitirMotor(n, 'separarse', portador, portador, m, rng);
    return n;
}
/**
 * Une la manifestación con su portador: la entidad deja el tablero (o se marca para irse al cerrar su turno),
 * los cables que dependen de ella se cortan y el portador recibe el evento «Al unirse» una sola vez.
 */
function unirManifestacion(n, m, motivo, rng) {
    if (!m.manifestacion || m.manifestacion.unida)
        return;
    const p = portadorDe(n, m);
    m.manifestacion.unida = true;
    m.vida = 0;
    delete m.posicion;
    if (n.actual !== m.id)
        n.miembros = n.miembros.filter(x => x.id !== m.id);
    if (n.conexiones?.length) {
        const antes = n.conexiones.length;
        n.conexiones = n.conexiones.filter(k => k.origen !== m.id && k.destino !== m.id);
        if (n.conexiones.length < antes)
            log(n, 'El cable se corta al desaparecer uno de sus extremos.');
        if (!n.conexiones.length)
            delete n.conexiones;
    }
    if (!p) {
        log(n, `${m.nombre} se desvanece.`);
        return;
    }
    if (p.separado?.manifestacion === m.id)
        delete p.separado;
    log(n, `${m.nombre} vuelve con ${p.nombre} (${motivo}).`);
    if (combatienteActivo(p))
        emitirMotor(n, 'unirse', p, p, p, rng);
}
/** Manifestaciones sin vida o sin portador activo vuelven; portadores con una manifestación perdida se reconcilian. */
function reconciliarManifestaciones(n, rng) {
    for (const m of [...n.miembros]) {
        if (!m.manifestacion || m.manifestacion.unida)
            continue;
        const p = portadorDe(n, m);
        if (!p || !combatienteActivo(p))
            unirManifestacion(n, m, 'su portador ya no puede sostenerla', rng);
        else if (m.vida <= 0)
            unirManifestacion(n, m, 'sin fuerza para seguir separada', rng);
    }
    for (const p of n.miembros)
        if (p.separado && !manifestacionDe(n, p))
            delete p.separado;
    if (n.conexiones?.length) {
        n.conexiones = n.conexiones.filter(k => [k.origen, k.destino].every(id => { const x = n.miembros.find(v => v.id === id); return !!x && combatienteActivo(x); }));
        if (!n.conexiones.length)
            delete n.conexiones;
    }
}
/** Intercambia las casillas del portador y su manifestación (sin unirlos). */
function intercambiarConManifestacion(n, a) {
    const m = manifestacionDe(n, a);
    if (!m)
        throw Error('El objeto no está separado.');
    const pos = posicionesTablero(n), pa = pos[a.id], pm = pos[m.id];
    if (!pa || !pm)
        throw Error('No hay posiciones para el intercambio.');
    for (const x of n.miembros)
        x.posicion = pos[x.id];
    a.posicion = { ...pm };
    m.posicion = { ...pa };
    if (!cabeFichaEn(n, a, pm) || !cabeFichaEn(n, m, pa)) {
        a.posicion = pa;
        m.posicion = pm;
        throw Error('No caben en la casilla del otro.');
    }
    anotarTrayecto(n, a.id, [pa, pm]);
    anotarTrayecto(n, m.id, [pm, pa]);
    log(n, `${a.nombre} y ${m.nombre} intercambian posiciones.`);
    return m;
}
/** El portador se teletransporta a la casilla de su manifestación y se unen. */
function reunirPorTeletransporte(n, a, rng) {
    const m = manifestacionDe(n, a);
    if (!m)
        throw Error('El objeto no está separado.');
    const pos = posicionesTablero(n), destino = pos[m.id], desde = pos[a.id];
    for (const x of n.miembros)
        x.posicion = pos[x.id];
    a.posicion = { ...destino };
    unirManifestacion(n, m, 'teletransporte', rng);
    if (!cabeFichaEn(n, a, destino))
        throw Error('El portador no cabe en la casilla de su manifestación.');
    anotarTrayecto(n, a.id, [desde, destino]);
    n.evento_visual = { ...(n.evento_visual || { id: crypto.randomUUID(), nombre: a.nombre, dados: [] }), movimientos: [...(n.evento_visual?.movimientos || []), { id: a.id, desde, hasta: destino, tipo: 'teletransporte' }] };
    log(n, `${a.nombre} se teletransporta a (${destino.x + 1}, ${destino.y + 1}).`);
    aplicarTerreno(n, a, rng);
}
/**
 * Recorrido de una manifestación que atraviesa criaturas: camino más corto por casillas sin muro (ocupadas
 * incluidas), se corta al tocar al portador y, si termina en una casilla ocupada, avanza a la siguiente libre.
 */
function planRecorridoManifestacion(c, m, destino) {
    const def = m.manifestacion.def, pos = posicionesTablero(c), inicio = pos[m.id], dims = dimensionesTablero(c);
    const portador = portadorDe(c, m);
    const celdasPortador = new Set(portador && pos[portador.id] ? casillasHuella(portador, pos[portador.id]).map(claveHuella) : []);
    const ocupadas = new Set(casillasOtras(c.miembros, pos, m.id, mismoSitio(c, m)).map(claveHuella));
    const atraviesa = !!def.atravesar;
    const muro = (p) => p.x < 0 || p.y < 0 || p.x >= dims.columnas || p.y >= dims.filas || c.mapa?.celdas[claveHuella(p)] === 'muro';
    const limite = movimientoRestante(m);
    const previo = { [claveHuella(inicio)]: null }, dist = { [claveHuella(inicio)]: 0 }, cola = [inicio];
    for (let i = 0; i < cola.length; i++) {
        const p = cola[i], k = claveHuella(p);
        if (dist[k] >= limite)
            continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const q = { x: p.x + dx, y: p.y + dy }, kq = claveHuella(q);
            if (muro(q) || kq in dist)
                continue;
            if (!atraviesa && ocupadas.has(kq) && !celdasPortador.has(kq))
                continue;
            dist[kq] = dist[k] + 1;
            previo[kq] = k;
            cola.push(q);
        }
    }
    const kd = claveHuella(destino);
    if (!(kd in dist) || kd === claveHuella(inicio))
        throw Error('Casilla fuera del movimiento disponible de la manifestación.');
    const camino = [];
    for (let k = kd; k; k = previo[k]) {
        const [x, y] = k.split(',').map(Number);
        camino.unshift({ x, y });
    }
    const corte = camino.findIndex((p, i) => i > 0 && celdasPortador.has(claveHuella(p)));
    if (corte > 0)
        return { camino: camino.slice(0, corte + 1), coste: corte, une: true };
    const coste = camino.length - 1;
    if (ocupadas.has(kd)) {
        if (def.atravesar?.al_terminar_ocupada !== 'avanzar')
            throw Error('No puede detenerse en una casilla ocupada.');
        const a = camino[camino.length - 2], paso = { x: Math.sign(destino.x - a.x), y: Math.sign(destino.y - a.y) };
        let p = { ...destino };
        for (let i = 0; i < 60; i++) {
            p = { x: p.x + paso.x, y: p.y + paso.y };
            if (muro(p))
                throw Error('No hay una casilla libre más allá en esa dirección.');
            camino.push({ ...p });
            if (celdasPortador.has(claveHuella(p)))
                return { camino, coste, une: true };
            if (!ocupadas.has(claveHuella(p)))
                return { camino, coste, une: false };
        }
        throw Error('No hay una casilla libre más allá en esa dirección.');
    }
    return { camino, coste, une: false };
}
/** Daño de la manifestación a quienes atraviesa (una vez por objetivo en cada turno suyo; nunca al portador). */
function danarAlAtravesar(n, m, camino, rng) {
    const at = m.manifestacion.def.atravesar;
    if (!at)
        return;
    const registro = m.manifestacion.atravesados?.turno === m.turnos ? m.manifestacion.atravesados : { turno: m.turnos, ids: [] };
    m.manifestacion.atravesados = registro;
    const pos = posicionesTablero(n);
    const dano = { ...basico(), id: 'atravesar', nombre: `${m.nombre} · atravesar`, efecto: 'dano', tipo_dano: at.tipo_dano || 'cortante', ...(at.elemento ? { elemento: at.elemento } : {}) };
    for (const p of camino.slice(1)) {
        const k = claveHuella(p);
        for (const t of n.miembros) {
            if (t.id === m.id || t.id === m.manifestacion.portador || !combatienteActivo(t) || !pos[t.id] || registro.ids.includes(t.id))
                continue;
            if (at.afecta === 'enemigos' && t.bando === m.bando || at.afecta === 'aliados' && t.bando !== m.bando)
                continue;
            if (!casillasHuella(t, pos[t.id]).some(q => claveHuella(q) === k))
                continue;
            registro.ids.push(t.id);
            const v = Math.max(0, dados(n, at.cantidad, at.caras, rng, dano.nombre) + (at.modificador || 0));
            log(n, `${m.nombre} atraviesa a ${t.nombre}: ${v}.`);
            if (at.animacion)
                encolarActivacion(n, { id: at.animacion }, t, true);
            recibir(n, m, t, dano, v, [], rng);
        }
    }
}
/** Daño del lanzamiento al separarse: cada criatura de la trayectoria una sola vez, salvación a la mitad.
 *  No se anota como «atravesada»: en su primer turno la manifestación puede volver a dañarla. */
function danarAlLanzar(n, m, portador, camino, l, rng) {
    const pos = posicionesTablero(n), celdas = new Set(camino.map(claveHuella));
    const dano = { ...basico(), id: 'lanzamiento', nombre: `${m.nombre} · lanzamiento`, efecto: 'dano', tipo_dano: l.tipo_dano || 'cortante', ...(l.elemento ? { elemento: l.elemento } : {}) };
    const golpeados = n.miembros.filter(t => t.id !== m.id && t.id !== portador.id && combatienteActivo(t) && !!pos[t.id]
        && !(l.afecta === 'enemigos' && t.bando === portador.bando || l.afecta === 'aliados' && t.bando !== portador.bando)
        && casillasHuella(t, pos[t.id]).some(q => celdas.has(claveHuella(q))));
    for (const t of golpeados) {
        let v = Math.max(0, dados(n, l.cantidad, l.caras, rng, dano.nombre) + (l.modificador || 0));
        if (l.salvacion && salvacion(n, t, l.salvacion.cd, l.salvacion.atributo, rng)) {
            v = Math.floor(v / 2);
            log(n, `${t.nombre} esquiva en parte el lanzamiento.`);
        }
        log(n, `${m.nombre} golpea a ${t.nombre} al pasar: ${v}.`);
        recibir(n, m, t, dano, v, [], rng);
    }
}
/** Mueve una manifestación con su política de recorrido. */
function moverManifestacion(c, actorId, destino, rng) {
    return registrar(c, () => {
        const m0 = c.miembros.find(x => x.id === actorId);
        if (c.fase !== 'en_curso' || c.actual !== actorId || !m0 || !combatienteActivo(m0))
            throw Error('Solo puedes moverte durante tu turno.');
        if (!destino || !Number.isInteger(destino.x) || !Number.isInteger(destino.y))
            throw Error('Casilla inválida.');
        const plan = planRecorridoManifestacion(c, m0, destino);
        const n = copia(c), pos = posicionesTablero(c);
        for (const x of n.miembros)
            x.posicion = pos[x.id];
        const m = n.miembros.find(x => x.id === actorId);
        m.movimiento = { turno: m.turnos, gastado: (m.movimiento?.turno === m.turnos ? m.movimiento.gastado : 0) + plan.coste };
        anotarTrayecto(n, m.id, plan.camino);
        const final = plan.camino[plan.camino.length - 1];
        log(n, `${m.nombre} se mueve ${plan.camino.length - 1} casillas.`);
        danarAlAtravesar(n, m, plan.une ? plan.camino.slice(0, -1) : plan.camino, rng);
        if (plan.une) {
            unirManifestacion(n, m, 'entra en su casilla', rng);
            return n;
        }
        m.posicion = { ...final };
        aplicarTerreno(n, m);
        return n;
    }, rng);
}
/** Casillas a las que puede ir una manifestación (también la del portador, para unirse). */
function alcanzablesManifestacion(c, m) {
    const resultado = {}, dims = dimensionesTablero(c);
    const limite = movimientoRestante(m);
    if (!limite)
        return {};
    const p0 = posicionesTablero(c)[m.id];
    if (!p0)
        return {};
    for (let y = Math.max(0, p0.y - limite); y <= Math.min(dims.filas - 1, p0.y + limite); y++)
        for (let x = Math.max(0, p0.x - limite); x <= Math.min(dims.columnas - 1, p0.x + limite); x++) {
            if (distanciaCasillas(p0, { x, y }) > limite || (x === p0.x && y === p0.y))
                continue;
            try {
                const plan = planRecorridoManifestacion(c, m, { x, y });
                resultado[`${x},${y}`] = plan.coste;
            }
            catch { /* inalcanzable */ }
        }
    return resultado;
}
/** Carga de «Anular ataques» que se gasta con este momento (intento o impacto). */
function gastarAnulacion(n, t, momento) {
    for (const s of t.estados) {
        const p = primitivas(definicionDe(s), 'anular_ataques').find(x => x.consume === momento);
        if (!p)
            continue;
        s.cargas_usadas = (s.cargas_usadas || 0) + 1;
        const quedan = p.cargas - s.cargas_usadas;
        if (quedan <= 0)
            quitarEstado(t, s.tipo || s.id);
        log(n, `${t.nombre}: ${s.nombre} anula el ataque${quedan > 0 ? ` (quedan ${quedan})` : ''}.`);
        return true;
    }
    return false;
}
/** Retorno automático de una manifestación atacada. Devuelve true si el ataque queda sin blanco. */
function retornoAlSerAtacado(n, t, momento, rng) {
    if (!t.manifestacion || t.manifestacion.unida || t.manifestacion.def.retorno !== momento)
        return false;
    log(n, `El ataque alcanza a ${t.nombre}, que regresa de inmediato.`);
    unirManifestacion(n, t, momento === 'al_ser_atacado' ? 'la atacaron' : 'la impactaron', rng);
    return true;
}
// ── Primitiva «Conexión» (lib/manifestacion.ts): enlaces con objetivos y cable entre emisores. ──
function conectar(n, a, t, def) {
    const lista = n.conexiones ||= [];
    if (lista.some(k => k.tipo === 'objetivo' && k.clave === def.clave && k.origen === a.id && k.destino === t.id))
        return;
    if (def.max_conexiones) {
        const mias = lista.filter(k => k.tipo === 'objetivo' && k.clave === def.clave && k.origen === a.id);
        for (const vieja of mias.slice(0, Math.max(0, mias.length - def.max_conexiones + 1)))
            n.conexiones = n.conexiones.filter(k => k.uid !== vieja.uid);
    }
    (n.conexiones ||= []).push({ uid: `${def.clave}:${a.id}:${t.id}:${n.ronda}`, clave: def.clave, nombre: def.nombre, tipo: 'objetivo', origen: a.id, destino: t.id, turno_creacion: a.turnos });
    log(n, `${t.nombre} queda conectado a ${a.nombre} (${def.nombre}).`);
}
function tenderCable(n, a, m, def) {
    n.conexiones = (n.conexiones || []).filter(k => !(k.tipo === 'cable' && k.origen === a.id && k.clave === def.clave));
    n.conexiones.push({ uid: `cable:${def.clave}:${a.id}:${n.ronda}:${a.turnos}`, clave: def.clave, nombre: def.nombre, tipo: 'cable', origen: a.id, destino: m.id, turno_creacion: a.turnos, cable: copia(def.cable) });
    log(n, `${a.nombre} tiende ${def.nombre} hasta ${m.nombre}.`);
}
/** Conexiones activas de un combatiente (para la interfaz). */
export function conexionesDe(c, id) {
    return (c.conexiones || []).filter(k => k.origen === id || k.destino === id);
}
/** Al terminar el turno de quien tiende el cable: paga el mantenimiento o el cable se corta. */
function mantenerCables(n, a) {
    if (!n.conexiones?.length)
        return;
    for (const k of [...n.conexiones]) {
        if (k.tipo !== 'cable' || k.origen !== a.id || a.turnos <= k.turno_creacion)
            continue;
        const ph = k.cable?.mantenimiento_ph || 0;
        if (phDisponibles(a) < ph) {
            n.conexiones = n.conexiones.filter(x => x.uid !== k.uid);
            log(n, `${k.nombre} se corta: ${a.nombre} no puede mantenerlo.`);
            continue;
        }
        if (ph) {
            a.ph = phDisponibles(a) - ph;
            log(n, `${a.nombre} mantiene ${k.nombre}: −${ph} PH (quedan ${a.ph}).`);
        }
    }
    if (!n.conexiones.length)
        delete n.conexiones;
}
/** Casillas cubiertas por el cable entre dos posiciones (sin los extremos). */
const celdasCable = (a, b) => new Set(casillasSegmento(a, b).map(claveCasilla));
/**
 * Contacto dinámico del cable: tras cada cambio de posición, quien cruza el segmento o queda barrido por el
 * movimiento de un extremo recibe su daño (una vez por turno si así se configura). No hay daño sin movimiento.
 */
function barrerCables(antes, n, rng) {
    const tray = trayectosPendientes.get(n);
    if (!tray || !n.conexiones?.some(k => k.tipo === 'cable'))
        return;
    const posAntes = posicionesTablero(antes), pos = posicionesTablero(n);
    for (const k of [...n.conexiones]) {
        if (k.tipo !== 'cable' || !k.cable)
            continue;
        const o = n.miembros.find(x => x.id === k.origen), d = n.miembros.find(x => x.id === k.destino);
        if (!o || !d || !pos[o.id] || !pos[d.id])
            continue;
        const previo = posAntes[o.id] && posAntes[d.id] ? celdasCable(posAntes[o.id], posAntes[d.id]) : new Set();
        const final = celdasCable(pos[o.id], pos[d.id]);
        const barrido = new Set(final);
        for (const p of tray[o.id] || [])
            for (const q of celdasCable(p, pos[d.id]))
                barrido.add(q);
        for (const p of tray[d.id] || [])
            for (const q of celdasCable(pos[o.id], p))
                barrido.add(q);
        const extremosMovidos = !!(tray[o.id] || tray[d.id]);
        const turno = `${n.ronda}:${n.actual}`;
        if (k.golpes?.turno !== turno)
            k.golpes = { turno, ids: [] };
        const dano = { ...basico(), id: 'cable', nombre: k.nombre, efecto: 'dano', tipo_dano: k.cable.tipo_dano || 'electrico', ...(k.cable.elemento ? { elemento: k.cable.elemento } : { elemento: 'electricidad' }) };
        for (const t of [...n.miembros]) {
            if (t.id === o.id || t.id === d.id || !combatienteActivo(t) || !pos[t.id])
                continue;
            if (k.cable.afecta === 'enemigos' && t.bando === o.bando || k.cable.afecta === 'aliados' && t.bando !== o.bando)
                continue;
            if (k.cable.una_vez_por_turno !== false && k.golpes.ids.includes(t.id))
                continue;
            const celdas = casillasHuella(t, pos[t.id]).map(claveHuella);
            const barridaAhora = extremosMovidos && celdas.some(q => barrido.has(q) && !previo.has(q));
            const cruza = (tray[t.id] || []).slice(1).some(p => final.has(claveCasilla(p)));
            if (!barridaAhora && !cruza)
                continue;
            k.golpes.ids.push(t.id);
            const v = Math.max(0, dados(n, k.cable.cantidad, k.cable.caras, rng, k.nombre) + (k.cable.modificador || 0));
            log(n, `${t.nombre} toca ${k.nombre}: ${v}.`);
            recibir(n, o, t, dano, v, [], rng);
        }
    }
}
/** Piezas equipadas con vida propia y su vida actual (la de este encuentro o la guardada en la instancia). */
export function vidasObjetos(m) {
    return Object.entries(m.configuracion.equipamiento || {}).flatMap(([slot, p]) => {
        const v = (p.efectos || []).find(e => e.vida_objeto)?.vida_objeto;
        if (!v)
            return [];
        const id = p.id || slot, guardada = m.vida_objetos?.[id];
        const inicial = typeof p.stats?.vida_objeto_actual === 'number' ? p.stats.vida_objeto_actual : v.maxima;
        return [{ id, slot, nombre: v.nombre?.trim() || p.nombre, actual: Math.max(0, Math.min(v.maxima, guardada ?? inicial)), maxima: v.maxima }];
    });
}
function fijarVidaObjeto(m, id, valor) {
    const v = vidasObjetos(m).find(x => x.id === id);
    if (!v)
        return;
    m.vida_objetos = { ...m.vida_objetos, [id]: Math.max(0, Math.min(v.maxima, Math.round(valor))) };
}
/** Cobra el coste en vida del objeto de una acción (Castigo del amo). Sin la pieza viva, no se puede usar. */
function cobrarVidaObjeto(n, a, act, rng) {
    const coste = act.efecto.coste_vida_objeto;
    if (!coste)
        return;
    const [origen, slot] = act.id.split(':');
    const vidas = vidasObjetos(a), v = origen === 'equipo' ? vidas.find(x => x.slot === slot) : vidas[0];
    if (!v)
        throw Error('Esta acción necesita un objeto vivo equipado.');
    if (v.actual <= 0)
        throw Error(`${v.nombre} no tiene vida que sacrificar.`);
    const pedido = Math.max(0, dados(n, coste.cantidad, coste.caras, rng, `${act.nombre} · sacrificio`) + (coste.modificador || 0));
    if (pedido > v.actual && coste.insuficiente === 'impedir')
        throw Error(`${v.nombre} solo tiene ${v.actual} de vida: el sacrificio (${pedido}) no se completa.`);
    const pagado = Math.min(v.actual, pedido);
    fijarVidaObjeto(a, v.id, v.actual - pagado);
    log(n, `${v.nombre} sacrifica ${pagado} de su vida (${v.actual - pagado}/${v.maxima}).`);
}
/** Cura la vida de los objetos vivos de `t` (efecto «Curar» con «cura al objeto»). */
function curarObjetos(t, cantidad) {
    for (const v of vidasObjetos(t))
        fijarVidaObjeto(t, v.id, v.actual + cantidad);
}
// ── Primitiva «Cadena»: rebotes con memoria de impactos por identidad. ──
function resolverCadena(n, a, primero, e, act, rng) {
    const cfg = e.cadena;
    const impactos = { [primero.id]: 1 };
    let ultimo = primero.id, desde = posicionesTablero(n)[primero.id], usosConductor = 0, saltos = 0, enConductor = false;
    const maxSaltos = cfg.max_saltos ?? n.miembros.length * cfg.max_por_objetivo, conductor = cfg.conductor_manifestacion ? manifestacionDe(n, a) : undefined;
    const golpe = { ...e, cadena: undefined, conexion: undefined, tablero: undefined };
    while (saltos < maxSaltos && desde && a.vida > 0) {
        const pos = posicionesTablero(n);
        const candidatos = n.miembros.filter(m => m.id !== a.id && !m.manifestacion && combatienteActivo(m) && pos[m.id]
            && (cfg.afecta === 'todos' || (cfg.afecta === 'enemigos') === (m.bando !== a.bando))
            && lineaVisible(desde, pos[m.id], n.mapa))
            .map(m => ({ id: m.id, pos: pos[m.id], distancia: distanciaEntreFichas({}, desde, m, pos[m.id]) }));
        const siguiente = siguienteSalto(desde, candidatos, cfg.alcance_rebote, ultimo, impactos, cfg.max_por_objetivo);
        if (!siguiente) {
            const pc = conductor && n.miembros.includes(conductor) && !conductor.manifestacion?.unida ? pos[conductor.id] : undefined;
            if (!enConductor && pc && usosConductor < (cfg.usos_conductor || 1) && distanciaCasillas(desde, pc) <= cfg.alcance_rebote) {
                usosConductor++;
                enConductor = true;
                desde = pc;
                log(n, `${act.nombre} rebota en ${conductor.nombre}.`);
                continue;
            }
            break;
        }
        enConductor = false;
        const t = n.miembros.find(m => m.id === siguiente);
        saltos++;
        impactos[t.id] = (impactos[t.id] || 0) + 1;
        ultimo = t.id;
        log(n, `${act.nombre} salta a ${t.nombre} (impacto ${impactos[t.id]} de ${cfg.max_por_objetivo}).`);
        resolverEfecto(n, a, t, golpe, act, rng);
        if (e.vfx?.impacto)
            encolarActivacion(n, { id: e.vfx.impacto, escala: e.vfx.escala }, t, true);
        desde = posicionesTablero(n)[t.id];
    }
    if (saltos >= maxSaltos)
        log(n, `${act.nombre} se detiene al alcanzar ${maxSaltos} saltos.`);
}
/** Empuja a `t` alejándolo de `desde` por casillas libres. */
function empujarDesde(c, t, desde, casillas) {
    const pos = posicionesTablero(c), dim = dimensionesTablero(c), origen = pos[t.id];
    if (!origen)
        return;
    const ocupadas = new Set(casillasOtras(c.miembros, pos, t.id, mismoSitio(c, t)).map(claveHuella));
    let p = { ...origen };
    for (let i = 0; i < casillas; i++) {
        const dx = p.x - desde.x, dy = p.y - desde.y;
        if (!dx && !dy)
            break;
        const pasos = Math.abs(dx) >= Math.abs(dy) ? [{ x: Math.sign(dx), y: 0 }, { x: 0, y: Math.sign(dy) }] : [{ x: 0, y: Math.sign(dy) }, { x: Math.sign(dx), y: 0 }];
        const sig = pasos.filter(v => v.x || v.y).map(v => ({ x: p.x + v.x, y: p.y + v.y })).find(v => cabeHuella(huellaReserva(t), v, dim, q => ocupadas.has(claveHuella(q)) || c.mapa?.celdas[claveHuella(q)] === 'muro'));
        if (!sig)
            break;
        p = sig;
    }
    for (const x of c.miembros)
        x.posicion = pos[x.id];
    t.posicion = p;
    if (distanciaCasillas(origen, p)) {
        anotarTrayecto(c, t.id, [origen, p]);
        log(c, `${t.nombre} es repelido ${distanciaCasillas(origen, p)} casillas.`);
        aplicarTerreno(c, t);
    }
}
/** Cuando cae alguien: las reglas «Cuando cae alguien cerca» de quienes estén a su alcance (sin exigir autoría). */
function muertesCercanas(antes, n, rng) {
    const caidos = n.miembros.filter(m => !m.manifestacion && m.vida <= 0 && (antes.miembros.find(x => x.id === m.id)?.vida || 0) > 0);
    if (!caidos.length)
        return;
    const pos = { ...posicionesTablero(antes), ...posicionesTablero(n) };
    for (const muerto of caidos)
        for (const w of n.miembros) {
            if (w.id === muerto.id || !combatienteActivo(w) || !pos[w.id] || !pos[muerto.id])
                continue;
            const d = distanciaEntreFichas(w, pos[w.id], muerto, pos[muerto.id]);
            for (const { clave, regla } of reglasMotor(w))
                if (regla.evento === 'muerte_cercana' && d <= (regla.alcance_evento || 1))
                    ejecutarRegla(n, w, clave, regla, w, muerto, rng);
        }
}
// ── Primitiva «Zona» (lib/zonas.ts): áreas que quedan en el tablero. ──
/** Crea la zona en las casillas del área. Si el creador supera su máximo de zonas de esa clave, se disipa la más antigua. */
function crearZona(n, a, def, area, rng) {
    const celdas = [...new Set(area.map(claveHuella))];
    if (!celdas.length)
        return;
    const zonas = n.zonas ||= [];
    for (const vieja of zonasSobrantes(zonas, { creador: a.id, def }))
        disiparZona(n, vieja, rng, 'deja paso a una nueva');
    const uid = crypto.randomUUID();
    const zona = { uid, def: copia(def), creador: a.id, bando: a.bando, celdas, restantes: def.duracion, turno_creacion: a.turnos,
        ...(def.al_contacto ? { ronda_creacion: n.ronda, contactos: [] } : {}) };
    (n.zonas ||= []).push(zona);
    log(n, `${a.nombre} crea ${def.nombre} (${celdas.length} casillas, ${def.duracion} ${def.duracion === 1 ? 'turno' : 'turnos'}).`);
    return zona;
}
/** Quita la zona y aplica su efecto de disipación a quienes siguen dentro (nunca al creador). */
function disiparZona(n, z, rng, motivo) {
    n.zonas = (n.zonas || []).filter(x => x.uid !== z.uid);
    if (!n.zonas.length)
        delete n.zonas;
    log(n, `${z.def.nombre} se disipa (${motivo}).`);
    const celdas = z.celdas.map(k => k.split(',').map(Number)).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    if (celdas.length)
        encolarActivacion(n, z.def.animacion, { x: celdas.reduce((s, [x]) => s + x, 0) / celdas.length, y: celdas.reduce((s, [, y]) => s + y, 0) / celdas.length });
    const d = z.def.al_disiparse;
    if (!d)
        return;
    const def = definicionBase(d.estado);
    if (!def) {
        log(n, `${z.def.nombre}: el estado «${d.estado}» no existe en el catálogo.`);
        return;
    }
    const pos = posicionesTablero(n);
    for (const m of n.miembros) {
        if (m.id === z.creador || !combatienteActivo(m) || !pos[m.id])
            continue;
        const aliado = m.bando === z.bando;
        if (d.afecta === 'enemigos' && aliado || d.afecta === 'aliados' && !aliado)
            continue;
        if (!zonaContiene(z, casillasHuella(m, pos[m.id]).map(claveHuella)))
            continue;
        if (d.salvacion && salvacion(n, m, d.salvacion.cd, d.salvacion.atributo, rng)) {
            log(n, `${m.nombre} evita ${def.nombre} al disiparse ${z.def.nombre}.`);
            continue;
        }
        if (aplicarDefinicion(n, m, def, z.creador, d.duracion || undefined))
            log(n, `${m.nombre} queda con ${def.nombre} al disiparse ${z.def.nombre}.`);
    }
}
/** Al terminar el turno del creador: paga el mantenimiento y gasta un turno de cada zona suya. */
function avanzarZonas(n, a, rng) {
    for (const z of [...(n.zonas || [])]) {
        if (z.creador !== a.id || a.turnos <= z.turno_creacion || z.def.al_contacto && !combatienteActivo(a))
            continue;
        const ph = z.def.mantenimiento_ph || 0;
        if (ph) {
            if (phDisponibles(a) < ph) {
                disiparZona(n, z, rng, `${a.nombre} no puede mantenerla`);
                continue;
            }
            a.ph = phDisponibles(a) - ph;
            log(n, `${a.nombre} mantiene ${z.def.nombre}: −${ph} PH (quedan ${a.ph}).`);
        }
        z.restantes--;
        if (z.restantes <= 0)
            disiparZona(n, z, rng, 'se acaba su duración');
    }
}
/** Una zona de contacto sigue contando rondas si su creador deja de tener turnos. */
function dominioDe(m) {
    const activa = m.transformacion;
    if (!activa || !combatienteActivo(m) || estaDominado(m))
        return undefined;
    const d = definicionEnCombate(m), etapa = d?.etapas.find(e => e.id === activa.etapa_id);
    return etapa?.dominio;
}
function casillasDominio(origen, d, tablero) {
    const x0 = origen.x - Math.floor((d.ancho - 1) / 2), y0 = origen.y - Math.floor((d.alto - 1) / 2);
    const celdas = [];
    for (let y = Math.max(y0, 0); y < Math.min(y0 + d.alto, tablero.filas); y++)
        for (let x = Math.max(x0, 0); x < Math.min(x0 + d.ancho, tablero.columnas); x++)
            celdas.push(claveHuella({ x, y }));
    return celdas;
}
const DOMINIO_OCULAR = { id: 'dominio_ocular', nombre: 'Dominado por el Rei-Gan', icono: 'ojo', categoria: 'mental', subcategoria: 'control',
    duracion: { tipo: 'combate' }, efectos: [{ tipo: 'cesion_control', controlador: 'fuente' }] };
function sincronizarDominios(n, rng) {
    const fuentes = n.miembros.filter(m => m.dominio_activo || dominioDe(m));
    if (!fuentes.length)
        return;
    const posiciones = posicionesTablero(n), tablero = medidasTablero(n);
    // Primero revoca lo que salió del perímetro. Las nuevas cesiones se resuelven después.
    for (const m of fuentes) {
        const d = dominioDe(m), p = posiciones[m.id], activa = m.dominio_activo;
        if (!activa)
            continue;
        const dentro = new Set(d && p ? casillasDominio(p, d, tablero) : []);
        for (const t of n.miembros) {
            if (mismoTablero(m, t) && casillasHuella(t, posiciones[t.id]).some(q => dentro.has(claveHuella(q))) && combatienteActivo(t))
                continue;
            t.estados = t.estados.filter(e => e.tipo !== DOMINIO_OCULAR.id || e.fuente !== m.id);
        }
        if (!d || !p)
            delete m.dominio_activo;
        else
            activa.controlados = activa.controlados.filter(id => n.miembros.some(t => t.id === id && t.estados.some(e => e.tipo === DOMINIO_OCULAR.id && e.fuente === m.id)));
    }
    for (const m of fuentes) {
        const d = dominioDe(m), p = posiciones[m.id];
        if (!d || !p)
            continue;
        const etapa = m.transformacion.etapa_id;
        const primera = !m.dominio_activo || m.dominio_activo.etapa !== etapa;
        const activa = primera ? { etapa, vistos: [], controlados: [] } : m.dominio_activo;
        m.dominio_activo = activa;
        if (primera)
            encolarActivacion(n, d.animacion, m);
        const dentro = new Set(casillasDominio(p, d, tablero));
        const memoria = m.dominio_memoria ||= { superaron: [], cayeron: [] };
        for (const t of n.miembros) {
            // Solo rivales del mismo tablero: el dominio no somete a los aliados ni cruza dimensiones.
            if (t.id === m.id || t.bando === m.bando || !mismoTablero(m, t) || !combatienteActivo(t) || activa.vistos.includes(t.id) ||
                !casillasHuella(t, posiciones[t.id]).some(q => dentro.has(claveHuella(q))))
                continue;
            activa.vistos.push(t.id);
            if (estaDominado(t) || t.dominio_activo || dominioDe(t) || (!!definicionEnCombate(m)?.familia && nivelDeTransformacion(t, definicionEnCombate(m).familia) >= 5) ||
                puedeAplicar(n, t, DOMINIO_OCULAR.id, DOMINIO_OCULAR) === 'no')
                continue;
            // Una salvación por criatura y encuentro: bajar y volver a Marchitado no repite la tirada.
            if (memoria.superaron.includes(t.id))
                continue;
            if (!memoria.cayeron.includes(t.id)) {
                if (salvacion(n, t, d.cd, d.atributo, rng)) {
                    memoria.superaron.push(t.id);
                    continue;
                }
                memoria.cayeron.push(t.id);
            }
            if (aplicarDefinicion(n, t, DOMINIO_OCULAR, m.id)) {
                activa.controlados.push(t.id);
                log(n, `${m.nombre} domina a ${t.nombre}.`);
            }
        }
    }
}
function sincronizarMiradas(n, rng) {
    const portadores = n.miembros.flatMap(m => {
        if (!m.transformacion || !combatienteActivo(m))
            return [];
        const d = definicionEnCombate(m), efecto = d?.etapas.find(et => et.id === m.transformacion?.etapa_id)?.al_cruzar_miradas;
        return d && efecto ? [{ m, d, efecto }] : [];
    });
    if (!portadores.length)
        return;
    const pos = posicionesTablero(n);
    for (const { m, d, efecto } of portadores) {
        const registro = m.miradas_ronda?.ronda === n.ronda ? m.miradas_ronda : { ronda: n.ronda, vistos: [] };
        m.miradas_ronda = registro;
        for (const t of n.miembros) {
            if (t.bando === m.bando || !combatienteActivo(t) || registro.vistos.includes(t.id) || !contactoEntre(n, m, t, pos) ||
                distanciaEntreFichas(m, pos[m.id], t, pos[t.id]) > efecto.alcance)
                continue;
            registro.vistos.push(t.id);
            if (d.familia && nivelDeTransformacion(t, d.familia) >= 5)
                continue;
            if (puedeAplicar(n, t, efecto.estado.id, efecto.estado) === 'no' || salvacion(n, t, efecto.cd, 'salvacion', rng))
                continue;
            aplicarDefinicion(n, t, efecto.estado, m.id);
        }
    }
}
function avanzarZonasSinCreador(n, rng) {
    for (const z of [...(n.zonas || [])]) {
        if (!z.def.al_contacto || z.ronda_creacion === n.ronda - 1 || n.miembros.some(m => m.id === z.creador && combatienteActivo(m)))
            continue;
        if (--z.restantes <= 0)
            disiparZona(n, z, rng, 'se acaba su duración');
    }
}
function aplicarContacto(n, z, soloSuelo) {
    const contacto = z.def.al_contacto;
    if (!contacto)
        return;
    const posiciones = posicionesTablero(n), vistos = z.contactos ||= [];
    const trayectos = trayectosPendientes.get(n);
    for (const m of n.miembros) {
        if (!combatienteActivo(m) || vistos.includes(m.id) || !posiciones[m.id] || soloSuelo && capaCombatiente(m) !== 'suelo')
            continue;
        const recorrido = soloSuelo ? [posiciones[m.id], ...(trayectos?.[m.id] || [])] : [posiciones[m.id]];
        if (!recorrido.some(p => zonaContiene(z, casillasHuella(m, p).map(claveHuella))))
            continue;
        vistos.push(m.id);
        if (tiene(m, contacto.estado.id))
            continue;
        if (aplicarDefinicion(n, m, contacto.estado, z.creador, undefined, { foco: { zona: z.def } }))
            log(n, `${m.nombre} queda con ${contacto.estado.nombre}.`);
    }
}
/** Dos acciones de tablero comparten el mismo coste y seleccionan un solo foco propio. */
function accionesSostener(c, m) {
    const tipos = new Map();
    for (const z of c.zonas || []) {
        if (z.creador !== m.id || !z.def.al_contacto?.coste_fatiga_sostener)
            continue;
        tipos.set(z.def.id, { def: z.def, suelo: true, objetivo: false });
    }
    for (const miembro of c.miembros)
        for (const e of miembro.estados) {
            const def = e.foco?.zona;
            if (e.fuente !== m.id || !def?.al_contacto?.coste_fatiga_sostener || !combatienteActivo(miembro))
                continue;
            tipos.set(def.id, { def, suelo: tipos.get(def.id)?.suelo ?? false, objetivo: true });
        }
    return [...tipos.values()].flatMap(({ def, suelo, objetivo }) => ['suelo', 'objetivo'].filter(tipo => tipo === 'suelo' ? suelo : objetivo).map(tipo => {
        const fatiga = def.al_contacto.coste_fatiga_sostener, nombre = `Sostener ${def.nombre} · ${tipo}`;
        const efecto = { ...basico(), efecto: 'estado', estado: def.nombre, nombre, cantidad: 0, coste_fatiga: fatiga,
            tablero: { alcance: 30, forma: tipo === 'suelo' ? 'circulo' : 'individual', tamano: 0, afecta: 'todos' } };
        return { id: `sostener:${def.id}:${tipo}`, nombre, efecto, enfriamiento: 0, presupuesto: 'libre',
            bloqueada: m.agotado || m.fatiga + fatiga > (estadisticas(m).fatiga || 0) ? 'Fatiga insuficiente.' : undefined };
    }));
}
function sostenerFoco(c, actorId, accionId, objetivoId, centro) {
    const n = copia(c), a = n.miembros.find(m => m.id === actorId);
    if (n.fase !== 'en_curso' || n.actual !== actorId || !a || !combatienteActivo(a) || a.transformacion?.descontrolada || estaDominado(a))
        throw Error('Solo puedes sostener un foco durante tu turno.');
    const accion = accionesSostener(n, a).find(v => v.id === accionId);
    if (!accion || accion.bloqueada)
        throw Error(accion?.bloqueada || 'El foco ya no arde.');
    const [, id, tipo] = accionId.split(':');
    const t = n.miembros.find(m => m.id === objetivoId && combatienteActivo(m));
    const estado = t?.estados.find(e => e.fuente === actorId && e.foco?.zona.id === id);
    const zona = centro && n.zonas?.find(z => z.creador === actorId && z.def.id === id && z.celdas.includes(claveHuella(centro)));
    const foco = tipo === 'suelo' ? zona : estado?.foco;
    const duracion = tipo === 'suelo' ? zona : estado;
    const def = tipo === 'suelo' ? zona?.def : estado?.foco?.zona;
    if (!foco || !duracion || !def)
        throw Error('Elige un foco tuyo que siga ardiendo.');
    if (a.rafaga?.restantes || foco.sostenida_en === a.turnos)
        throw Error('Puedes prolongar este foco una vez por turno, fuera de una ráfaga.');
    foco.sostenida_en = a.turnos;
    duracion.restantes++;
    a.fatiga += accion.efecto.coste_fatiga;
    a.uso_fatiga = true;
    if (a.fatiga >= (estadisticas(a).fatiga || 0))
        a.agotado = true;
    encolarActivacion(n, def.al_contacto?.animacion_sostener, tipo === 'suelo' ? centro : t);
    normalizar(a);
    log(n, `${a.nombre} sostiene ${def.nombre} en ${tipo === 'suelo' ? 'el suelo' : t.nombre} (+1 turno, ${accion.efecto.coste_fatiga} Fatiga).`);
    return n;
}
/** Recalcula quién está dentro de cada zona: los bonos son estados con origen «zona» que se quitan al salir.
 *  Una zona cuyo creador ya no está activo se disipa. */
function sincronizarZonas(n, rng) {
    const habia = !!n.zonas?.length || n.miembros.some(m => m.estados.some(e => e.origen === 'zona'));
    if (!habia)
        return;
    for (const z of [...(n.zonas || [])]) {
        const creador = n.miembros.find(m => m.id === z.creador);
        if (z.def.al_contacto)
            aplicarContacto(n, z, true);
        else if (!creador || !combatienteActivo(creador))
            disiparZona(n, z, rng, 'su creador ya no la sostiene');
    }
    const pos = posicionesTablero(n);
    for (const m of n.miembros) {
        m.estados = m.estados.filter(e => e.origen !== 'zona');
        if (!pos[m.id] || situacionCombatiente(m) === 'muerto')
            continue;
        const casillas = casillasHuella(m, pos[m.id]).map(claveHuella);
        for (const z of n.zonas || []) {
            if (!zonaContiene(z, casillas))
                continue;
            const b = bonosEnZona(z, m.bando);
            if (Object.keys(b).length)
                estado(m, claveEstadoZona(z.def), z.def.nombre, 0, b, { origen: 'zona' });
        }
        normalizar(m);
    }
}
/** Guarda espacio para volver al tamaño original incluso al moverse bajo una forma más pequeña. */
export function huellaReserva(m) {
    if (!m.transformacion)
        return m;
    const base = huellaDe({ configuracion: m.configuracion }), actual = huellaDe(m);
    // Reserva el rectángulo que contiene tanto la forma activa como la original.
    return { huella: { ancho: Math.max(base.ancho, actual.ancho), alto: Math.max(base.alto, actual.alto) } };
}
function casillasOtras(miembros, pos, id, filtro) {
    return miembros.filter(m => m.id !== id && pos[m.id] && (!filtro || filtro(m))).flatMap(m => casillasHuella(huellaReserva(m), pos[m.id]));
}
/** Dimensión de bolsillo en la que está un combatiente. */
export const dimensionDe = (c, m) => m.en_dimension ? c.dimensiones?.find(d => d.id === m.en_dimension) : undefined;
/** Piso de un combatiente cuando el mapa tiene pisos (si no, undefined: todos comparten el tablero). */
export function pisoDe(c, m) { return c.mapa?.pisos && !m.en_dimension ? capaCombatiente(m) : undefined; }
/** Mapa táctico del tablero (y piso) en el que está el combatiente. */
export const mapaDe = (c, m) => m.en_dimension ? dimensionDe(c, m)?.mapa : mapaDeCapa(c.mapa, pisoDe(c, m));
/** Medidas del tablero en el que está el combatiente. */
export function medidasDe(c, m) { const d = dimensionDe(c, m); return d ? { columnas: d.mapa.columnas, filas: d.mapa.filas } : medidasTablero(c); }
/** Tablero + piso: dos combatientes con la misma clave comparten casillas. */
export const claveSitio = (c, m) => (m.en_dimension ? 'dim:' + m.en_dimension : '') + '|' + (pisoDe(c, m) || '');
/** ¿Están en el mismo tablero (principal o la misma dimensión)? */
export const mismoTablero = (a, b) => (a.en_dimension || '') === (b.en_dimension || '');
const mismoSitio = (c, a) => { const k = claveSitio(c, a); return (m) => claveSitio(c, m) === k; };
export function cabeFichaEn(c, m, p, pos = posicionesTablero(c)) {
    const ocupadas = new Set(casillasOtras(c.miembros, pos, m.id, mismoSitio(c, m)).map(claveHuella)), mapa = mapaDe(c, m);
    return cabeHuella(huellaReserva(m), p, medidasDe(c, m), q => ocupadas.has(claveHuella(q)) || mapa?.celdas[claveHuella(q)] === 'muro');
}
/** Tamaño del participante en el encuentro actual. */
export function configurarHuellaParticipante(c, id, huella) {
    if (c.fase !== 'preparacion')
        throw Error('Configura el tamaño antes de iniciar el combate.');
    const fallo = validarHuella(huella);
    if (fallo)
        throw Error(fallo);
    const n = copia(c), m = n.miembros.find(a => a.id === id);
    if (!m)
        throw Error('No existe ese participante.');
    const config = { ...m.configuracion };
    if (huella)
        config.huella = { ...huella };
    else
        delete config.huella;
    if (!aplicarFormaConEspacio(n, m, { ...m, configuracion: config }))
        throw Error('No hay espacio para ese tamaño. Mueve la ficha antes de agrandarla.');
    return n;
}
const ID_PASIVA_ETAPA = 'etapa-evolutiva';
/**
 * Evolución permanente dentro del encuentro: el mismo combatiente (mismo id y mismo turno) cambia de etapa.
 * Conserva enfriamientos, estados y recursos actuales (solo se limitan al nuevo máximo salvo recuperación configurada).
 * Si hay una transformación temporal activa, su referencia pasa a ser la nueva etapa permanente.
 * Idempotente por `action_id`. En práctica (`entrenamiento`) o en una recreación histórica no se marca para guardar.
 */
export function evolucionarEnCombate(c, actorId, etapa, opciones) {
    if (c.fase === 'finalizado')
        throw Error('El encuentro ya terminó.');
    const previo = c.miembros.find(a => a.id === actorId);
    if (!previo)
        throw Error('No existe ese participante.');
    if (previo.evolucion?.action_id === opciones.action_id)
        return c;
    if (previo.evolucion?.etapa_id === etapa.id)
        throw Error(`${previo.nombre} ya está en ${etapa.nombre}.`);
    if (previo.vida <= 0)
        throw Error('Un combatiente caído no puede evolucionar.');
    const rng = opciones.rng || dadoSeguro;
    // Mismo registro que cualquier acción: se puede deshacer y comparte el evento visual del encuentro.
    return registrar(c, () => {
        const n = copia(c), m = n.miembros.find(a => a.id === actorId);
        const bonos = m.configuracion.bonos_equipamiento || {};
        // Sin stats_base, las estadísticas ya incluyen el equipo: se descuenta para no sumarlo dos veces.
        const origen = m.configuracion.stats_base || Object.fromEntries(Object.entries(m.stats).map(([k, v]) => [k, v - (bonos[k] || 0)]));
        const base = { ...origen, ...etapa.stats };
        if (m.stats.nivel !== undefined)
            base.nivel = m.stats.nivel;
        const permanentes = { ...base };
        for (const [k, v] of Object.entries(bonos))
            permanentes[k] = (permanentes[k] || 0) + v;
        const maximoAntes = maxVida(m), phAntes = Math.max(0, estadisticas(m).ph || 0);
        const forma = { ...m, stats: permanentes, configuracion: { ...m.configuracion, stats_base: base } };
        if (m.transformacion) {
            // La transformación conserva sus cambios propios y vuelve, al terminar, a la etapa nueva.
            const t = m.transformacion, propios = Object.fromEntries(Object.entries(m.stats).filter(([k, v]) => t.stats_originales[k] !== v));
            forma.stats = { ...permanentes, ...propios };
            forma.transformacion = { ...t, stats_originales: permanentes, vida_original: t.tipo === 'forma' ? Math.min(t.vida_original, Math.max(1, Math.trunc(permanentes.vida ?? permanentes.hp ?? 1))) : t.vida_original };
        }
        const config = forma.configuracion;
        if (etapa.retrato || etapa.sprite)
            config.imagen_url = etapa.sprite || etapa.retrato;
        if (etapa.huella)
            config.huella = { ...etapa.huella };
        if (etapa.raza)
            config.raza = etapa.raza;
        if (etapa.inmunidades)
            config.inmunidades = copia(etapa.inmunidades);
        const anteriores = m.evolucion || { habilidades: [], pasivas: [] };
        const catalogo = opciones.catalogo || [];
        const fuente = (id) => catalogo.find(f => f.id === id || f.forja_id === id);
        const nuevasHab = [...new Set([...etapa.habilidades, ...(etapa.habilidades_naturales || []), ...(etapa.magia || [])])].filter(fuente);
        const conocidas = (config.habilidades || []).filter(h => !anteriores.habilidades.includes(h.forja_id || h.id || ''));
        config.habilidades = [...conocidas, ...nuevasHab.filter(id => !conocidas.some(h => (h.forja_id || h.id) === id)).map(id => copia(fuente(id)))];
        const pasivasEtapa = etapa.pasivas.filter(fuente);
        config.pasivas = [...(config.pasivas || []).filter(p => p.id !== ID_PASIVA_ETAPA && !anteriores.pasivas.includes(p.id || '')),
            ...pasivasEtapa.filter(id => !(config.pasivas || []).some(p => p.id === id && !anteriores.pasivas.includes(id))).map(id => { const f = fuente(id); return { id, nombre: f.nombre, requisitos_uso: f.requisitos_uso, reglas: f.reglas_pasivas || [], reglas_motor: f.reglas || [] }; }),
            ...(etapa.reglas?.length ? [{ id: ID_PASIVA_ETAPA, nombre: `Etapa · ${etapa.nombre}`, reglas: [], reglas_motor: copia(etapa.reglas) }] : [])];
        if (!aplicarFormaConEspacio(n, m, forma, rng, { cantidad: 0, caras: 2 }))
            throw Error('No hay espacio en el tablero para el nuevo tamaño.');
        // Recursos: nunca curación gratuita. Solo la recuperación configurada en la transición devuelve vida o PH.
        const r = opciones.recuperacion || { modo: 'ninguna' };
        const maximo = maxVida(m), phMax = Math.max(0, estadisticas(m).ph || 0);
        if (r.modo === 'completa') {
            m.vida = maximo;
            m.ph = phMax;
        }
        else if (r.modo === 'proporcional') {
            m.vida = Math.max(1, Math.round(m.vida / maximoAntes * maximo));
            m.ph = Math.round(m.ph / Math.max(1, phAntes) * phMax);
        }
        else if (r.modo === 'fija') {
            m.vida += r.vida || 0;
            m.ph += r.ph || 0;
        }
        m.evolucion = { etapa_id: etapa.id, nombre: etapa.nombre, desde: previo.evolucion?.etapa_id ?? null, transicion_id: opciones.transicion_id ?? null, action_id: opciones.action_id,
            persistir: n.politica?.modo !== 'entrenamiento' && !!m.personaje_id && !m.etapa_historica, habilidades: nuevasHab, pasivas: pasivasEtapa };
        normalizar(m);
        log(n, `${m.nombre} evoluciona: ${etapa.nombre}.`);
        const posicion = posicionesTablero(n)[m.id];
        if (etapa.vfx?.entrada && posicion)
            activacionesPendientes.set(n, [...(activacionesPendientes.get(n) || []), { id: m.id, objetivo: m.id, animacion: etapa.vfx.entrada, posicion, escala: etapa.vfx.escala }]);
        return n;
    }, rng, null);
}
/** Evoluciones que deben guardarse en el personaje real al cerrar el encuentro (nunca en práctica). */
export function evolucionesPendientes(c) {
    if (c.politica?.modo === 'entrenamiento')
        return [];
    return c.miembros.filter(m => m.evolucion?.persistir && m.personaje_id && !m.etapa_historica).map(m => ({ personaje_id: m.personaje_id, etapa_id: m.evolucion.etapa_id, transicion_id: m.evolucion.transicion_id ?? null, action_id: m.evolucion.action_id }));
}
/**
 * Recreación de una etapa histórica en un encuentro aislado: copia efímera sin vínculo con el personaje real,
 * sin equipo real (el equipo histórico es solo un registro) y sin recompensas.
 */
export function prepararEtapaHistorica(f, etapa) {
    const stats = { ...etapa.stats };
    const { personaje_id: _omitido, ...resto } = f;
    void _omitido;
    const configuracion = { ...copia(f.configuracion), stats_base: { ...stats }, bonos_equipamiento: {}, equipamiento: {}, reserva: [], ...(etapa.retrato ? { imagen_url: etapa.retrato } : {}), ...(etapa.huella ? { huella: { ...etapa.huella } } : {}), ...(etapa.inmunidades ? { inmunidades: copia(etapa.inmunidades) } : {}),
        pasivas: [...(f.configuracion.pasivas || []), ...(etapa.reglas?.length ? [{ id: ID_PASIVA_ETAPA, nombre: `Etapa · ${etapa.nombre}`, reglas: [], reglas_motor: copia(etapa.reglas) }] : [])] };
    return { ...resto, nombre: `${f.nombre} · ${etapa.nombre}`, stats, configuracion, etapa_historica: { etapa_id: etapa.id, nombre: etapa.nombre } };
}
/** Un encuentro histórico es siempre de práctica: sin EXP, sin botín y sin escribir en fichas reales. */
export function politicaHistorica(p) {
    return { ...(p || { automatico: false, limite_rondas: 0, dificultad: 1, reparto: 'replicar', premiar_retirados: false }), modo: 'entrenamiento', exp_base: 0, exp_objetivo: 0 };
}
/** Planifica todo sin modificar el encuentro ni tirar dados. Cada desplazamiento usa una ruta ortogonal libre. */
function planEmpujeDeForma(c, m, forma, pos) {
    const origen = pos[m.id], dims = dimensionesTablero(c), nueva = huellaReserva(forma);
    const muro = (q) => c.mapa?.celdas[claveHuella(q)] === 'muro';
    if (!cabeHuella(nueva, origen, dims, muro))
        return null;
    const superficie = new Set(casillasHuella(nueva, origen).map(claveHuella));
    const miembros = c.miembros.filter(x => x.id !== m.id && pos[x.id]);
    const pendientes = miembros.filter(x => casillasHuella(huellaReserva(x), pos[x.id]).some(q => superficie.has(claveHuella(q))));
    const ubicacion = { ...pos }, visitados = new Set();
    const actual = huellaReserva(m);
    let pasosEvaluados = 0;
    const LIMITE_PASOS = 120_000;
    function salidas(t) {
        const ficha = huellaReserva(t), inicio = ubicacion[t.id];
        const ocupadas = new Set([
            ...casillasHuella(actual, origen),
            ...miembros.filter(x => x.id !== t.id).flatMap(x => casillasHuella(huellaReserva(x), ubicacion[x.id])),
        ].map(claveHuella));
        const cola = [{ p: inicio, d: 0 }], vistas = new Set([claveHuella(inicio)]), r = [];
        for (let i = 0; i < cola.length; i++) {
            const { p, d } = cola[i];
            if (d && casillasHuella(ficha, p).every(q => !superficie.has(claveHuella(q))))
                r.push({ p, d });
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                if (++pasosEvaluados > LIMITE_PASOS)
                    return r;
                const q = { x: p.x + dx, y: p.y + dy }, k = claveHuella(q);
                if (vistas.has(k) || !cabeHuella(ficha, q, dims, x => muro(x) || ocupadas.has(claveHuella(x))))
                    continue;
                vistas.add(k);
                cola.push({ p: q, d: d + 1 });
            }
        }
        return r.sort((a, b) => a.d - b.d || distanciaEntreFichas(nueva, origen, ficha, b.p) - distanciaEntreFichas(nueva, origen, ficha, a.p) || a.p.y - b.p.y || a.p.x - b.p.x);
    }
    function buscar(restan) {
        if (!restan.length)
            return [];
        // Limita la búsqueda en tableros llenos; se rechaza el cambio completo si no hay plan.
        if (visitados.size >= 2048 || pasosEvaluados > LIMITE_PASOS)
            return null;
        const k = pendientes.map(t => claveHuella(ubicacion[t.id])).join(';');
        if (visitados.has(k))
            return null;
        visitados.add(k);
        const opciones = restan.map(t => ({ t, r: salidas(t) })).filter(x => x.r.length).sort((a, b) => a.r.length - b.r.length || a.t.id.localeCompare(b.t.id));
        for (const { t, r } of opciones) {
            const desde = ubicacion[t.id];
            for (const { p: hasta } of r) {
                ubicacion[t.id] = hasta;
                const resto = buscar(restan.filter(x => x.id !== t.id));
                if (resto)
                    return [{ t, desde, hasta }, ...resto];
                ubicacion[t.id] = desde;
            }
        }
        return null;
    }
    return buscar(pendientes);
}
function aplicarFormaConEspacio(c, m, forma, rng, empuje = forma.transformacion?.empuje_huella) {
    const posiciones = posicionesTablero(c), p = posiciones[m.id];
    const plan = cabeFichaEn(c, forma, p, posiciones) ? [] : rng && empuje ? planEmpujeDeForma(c, m, forma, posiciones) : null;
    if (!plan)
        return false;
    // Fija primero todos los destinos; ninguna tirada, movimiento ni coste parcial en un plan fallido.
    for (const a of c.miembros)
        if (posiciones[a.id])
            a.posicion = posiciones[a.id];
    for (const { t, hasta } of plan)
        t.posicion = hasta;
    Object.assign(m, forma, { posicion: p });
    if (rng && empuje)
        for (const { t } of plan) {
            log(c, `${m.nombre} empuja a ${t.nombre} al crecer.`);
            if (empuje.cantidad && t.vida > 0) {
                const total = dados(c, empuje.cantidad, empuje.caras, rng, `Empuje de ${m.nombre} a ${t.nombre}`);
                recibir(c, m, t, { ...basico(), id: 'empuje-forma', naturaleza: 'fisica', efecto: 'dano' }, total, [], rng);
            }
        }
    return true;
}
export function posicionesTablero(c) {
    const d = medidasTablero(c), { columnas, filas } = d, resultado = {}, ocupadas = new Set();
    // Con pisos o dimensiones, cada tablero/piso tiene su propia ocupación, sus muros y sus medidas.
    const clave = (m, q) => claveSitio(c, m) + '|' + claveHuella(q);
    const colocar = (m, p) => {
        const ficha = huellaReserva(m), mapa = mapaDe(c, m);
        if (!p || !cabeHuella(ficha, p, medidasDe(c, m), q => ocupadas.has(clave(m, q)) || mapa?.celdas[claveHuella(q)] === 'muro'))
            return false;
        resultado[m.id] = { ...p };
        for (const q of casillasHuella(ficha, p))
            ocupadas.add(clave(m, q));
        return true;
    };
    const presentes = c.miembros.filter(m => !m.manifestacion?.unida);
    for (const m of presentes)
        colocar(m, m.posicion);
    // Con pisos, quien no cabe (aterriza sobre otro, sale de un túnel…) va a la casilla libre más cercana.
    if (c.mapa?.pisos || c.dimensiones?.length)
        for (const m of presentes)
            if (!resultado[m.id] && (m.posicion || m.en_dimension)) {
                const md = medidasDe(c, m), inicio = m.posicion && m.posicion.x < md.columnas && m.posicion.y < md.filas ? m.posicion : { x: Math.floor(md.columnas / 2), y: Math.floor(md.filas / 2) };
                const vistas = new Set([claveHuella(inicio)]), cola = [inicio];
                for (let i = 0; i < cola.length && !resultado[m.id]; i++) {
                    if (colocar(m, cola[i]))
                        break;
                    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                        const q = { x: cola[i].x + dx, y: cola[i].y + dy };
                        if (q.x >= 0 && q.y >= 0 && q.x < md.columnas && q.y < md.filas && !vistas.has(claveHuella(q))) {
                            vistas.add(claveHuella(q));
                            cola.push(q);
                        }
                    }
                }
            }
    for (const m of presentes)
        if (!resultado[m.id] && !m.en_dimension) {
            const xs = Array.from({ length: columnas }, (_, i) => m.bando === 'jugador' ? (i + 1) % columnas : (2 * columnas - 2 - i) % columnas);
            for (const x of xs) {
                for (let y = 1; y <= filas; y++)
                    if (colocar(m, { x, y: y % filas }))
                        break;
                if (resultado[m.id])
                    break;
            }
        }
    return resultado;
}
export function movimientoRestante(m) {
    const limite = movimientoPermitido(m.estados.map(definicionDe), Math.max(0, Math.min(100, Math.floor(estadisticas(m).movimiento ?? 6))));
    return Math.max(0, limite - (m.movimiento?.turno === m.turnos ? m.movimiento.gastado : 0));
}
/** Distancias ortogonales: nadie atraviesa una casilla ocupada, incluidos caídos. */
export function casillasAlcanzables(c, actorId, alcance) {
    const m = c.miembros.find(m => m.id === actorId);
    if (!m || tiene(m, 'derribado'))
        return {};
    if (m.manifestacion && alcance === undefined)
        return alcanzablesManifestacion(c, m);
    const posiciones = posicionesTablero(c), inicio = posiciones[actorId], { columnas, filas } = medidasDe(c, m);
    // El portador puede entrar en la casilla de su manifestación para unirse.
    const propia = alcance === undefined ? manifestacionDe(c, m) : undefined;
    const otras = casillasOtras(propia ? c.miembros.filter(x => x.id !== propia.id) : c.miembros, posiciones, m.id, mismoSitio(c, m));
    return distanciasMovimiento(inicio, otras, columnas, filas, mapaDe(c, m), alcance ?? movimientoRestante(m), tiene(m, 'vuelo'), m);
}
function vecinosMovimiento(ficha, p) {
    const { ancho, alto } = huellaDe(ficha);
    return [{ x: p.x + ancho, y: p.y }, { x: p.x - ancho, y: p.y }, { x: p.x, y: p.y + alto }, { x: p.x, y: p.y - alto }];
}
function costePasoMovimiento(ficha, desde, hasta, mapa, vuelo) {
    if (vuelo || !mapa)
        return 1;
    const anteriores = new Set(casillasHuella(ficha, desde).map(claveHuella));
    return casillasHuella(ficha, hasta).some(q => !anteriores.has(claveHuella(q)) && mapa.celdas[claveHuella(q)] === 'dificil') ? 2 : 1;
}
export function distanciasMovimiento(inicio, posiciones, columnas, filas, mapa, limite, vuelo, ficha = {}, reserva = huellaReserva(ficha)) {
    if (!inicio)
        return {};
    const ocupadas = new Set(posiciones.map(claveHuella)), dim = { columnas, filas };
    const bloqueada = (p) => ocupadas.has(claveHuella(p)) || mapa?.celdas[claveHuella(p)] === 'muro';
    const distancias = { [claveHuella(inicio)]: 0 }, cola = [inicio];
    for (let i = 0; i < cola.length; i++) {
        const p = cola[i], d = distancias[claveHuella(p)];
        if (d >= limite)
            continue;
        for (const q of vecinosMovimiento(ficha, p)) {
            const k = claveHuella(q);
            if (!cabeHuella(reserva, q, dim, bloqueada))
                continue;
            // Si el paso mide como máximo la huella reservada, las huellas de origen y destino
            // cubren todas las celdas barridas por el desplazamiento ortogonal.
            const coste = d + costePasoMovimiento(reserva, p, q, mapa, vuelo);
            if (coste > limite || coste >= (distancias[k] ?? Infinity))
                continue;
            distancias[k] = coste;
            cola.push(q);
        }
    }
    delete distancias[claveHuella(inicio)];
    return distancias;
}
export function rutaMovimiento(ficha, inicio, fin, distancias, mapa, vuelo = false, reserva = huellaReserva(ficha)) {
    const k = claveHuella(inicio), coste = (p) => claveHuella(p) === k ? 0 : distancias[claveHuella(p)] ?? Infinity;
    if (!Number.isFinite(coste(fin)))
        return [];
    const ruta = [fin];
    while (claveHuella(ruta[0]) !== k) {
        const actual = ruta[0];
        const anterior = vecinosMovimiento(ficha, actual).find(p => coste(p) + costePasoMovimiento(reserva, p, actual, mapa, vuelo) === coste(actual));
        if (!anterior)
            return [];
        ruta.unshift(anterior);
    }
    return ruta;
}
function trayectoFisico(ruta) {
    return ruta.length ? [ruta[0], ...ruta.slice(1).flatMap((p, i) => trazoPatron(ruta[i], p).slice(1))] : [];
}
export function desplazar(c, actorId, destino, rng = dadoSeguro) {
    if (c.miembros.find(m => m.id === actorId)?.manifestacion)
        return moverManifestacion(c, actorId, destino, rng);
    return registrar(c, () => {
        const actor = c.miembros.find(m => m.id === actorId);
        if (c.fase !== 'en_curso' || c.actual !== actorId || !actor || !combatienteActivo(actor))
            throw Error('Solo puedes moverte durante tu turno.');
        if (!destino || !Number.isInteger(destino.x) || !Number.isInteger(destino.y))
            throw Error('Casilla inválida.');
        const distancias = casillasAlcanzables(c, actorId), coste = distancias[claveHuella(destino)];
        if (!coste)
            throw Error('Casilla ocupada o fuera de tu movimiento disponible.');
        const n = copia(c), posiciones = posicionesTablero(c);
        for (const m of n.miembros)
            m.posicion = posiciones[m.id];
        const m = n.miembros.find(m => m.id === actorId);
        const orden = n.ordenes_condicionadas?.find(o => o.sujeto === m.id && o.config.disparador === 'movimiento' && ordenVigente(n, o));
        if (orden && resolverOrden(n, orden, m, rng)) {
            log(n, `${m.nombre} se detiene por una orden condicionada.`);
            return n;
        }
        m.posicion = { ...destino };
        m.rumbo = direccionAtaque(posiciones[actorId], destino) || rumboDe(m);
        m.movimiento = { turno: m.turnos, gastado: (m.movimiento?.turno === m.turnos ? m.movimiento.gastado : 0) + coste };
        const ruta = rutaMovimiento(m, posiciones[actorId], destino, distancias, mapaDe(c, m), tiene(m, 'vuelo'));
        anotarTrayecto(n, m.id, trayectoFisico(ruta));
        const propia = manifestacionDe(n, m);
        if (propia && posiciones[propia.id] && casillasHuella(m, destino).some(q => casillasHuella(propia, posiciones[propia.id]).some(r => r.x === q.x && r.y === q.y)))
            unirManifestacion(n, propia, `${m.nombre} entra en su casilla`, rng);
        aplicarTerreno(n, m);
        trasActuarEnLuz(n, m.id, undefined, 'movimiento');
        const pasos = ruta.length - 1;
        log(n, `${m.nombre} avanza ${pasos} ${pasos === 1 ? 'paso' : 'pasos'} y gasta ${coste} ${coste === 1 ? 'punto' : 'puntos'} de movimiento. Quedan ${movimientoRestante(m)}.`);
        return n;
    }, rng);
}
export { huellaDe, casillasHuella, distanciaAtaque };
export const distanciaEntreFichas = distanciaHuellas;
export const distanciaCasillas = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export function validarTactica(e) {
    const t = e.tablero;
    if (!t)
        return null;
    if (typeof t !== 'object' || !Number.isInteger(t.alcance) || t.alcance < 0 || t.alcance > 60 || !Number.isInteger(t.tamano) || t.tamano < 0 || t.tamano > 12 || !['individual', 'personalizada'].includes(t.forma) && t.tamano < 1 || !['individual', 'circulo', 'cuadrado', 'linea', 'cono', 'cruz', 'personalizada'].includes(t.forma) || !['enemigos', 'aliados', 'todos', 'yo'].includes(t.afecta) || e.efecto === 'crear_arma')
        return 'Configuración de tablero inválida.';
    if (t.forma === 'personalizada') {
        const error = validarPatron(t.patron);
        if (error)
            return error;
        const fallo = validarOrigenPatron(t, e);
        if (fallo)
            return fallo;
    }
    const avance = t.movimiento_lanzador;
    if (t.origen_area && !['objetivo', 'lanzador', 'aterrizaje', 'recorrido', 'manifestacion', 'corredor', 'dos_emisores'].includes(t.origen_area))
        return 'Origen del efecto inválido.';
    if (t.origen_area === 'dos_emisores' && (!t.paridad || !['cuadrado', 'circulo', 'cruz'].includes(t.forma)))
        return 'Dos emisores: área cuadrada, circular o en cruz y paridad configurada.';
    if (t.origen_area === 'lanzador' && t.alcance !== 0)
        return 'Los rugidos y auras deben tener alcance 0.';
    if (avance && (!['dash', 'salto', 'teletransporte', 'carrera'].includes(avance.tipo) || !Number.isInteger(avance.casillas) || avance.casillas < 1 || avance.casillas > 30 || !Number.isInteger(avance.alcance_golpe) || avance.alcance_golpe < 0 || avance.alcance_golpe > 20 || (avance.ancho !== undefined && (!Number.isInteger(avance.ancho) || avance.ancho < 0 || avance.ancho > 2)) || (t.forma !== 'individual' && !['aterrizaje', 'recorrido'].includes(t.origen_area || '')) || e.efecto !== 'dano'))
        return 'Configura correctamente salto, carrera o ataque móvil.';
    if (t.origen_area === 'aterrizaje' && (!avance || avance.tipo === 'carrera'))
        return 'El impacto de aterrizaje necesita movimiento del atacante.';
    if (t.origen_area === 'recorrido' && (!avance || !['carrera', 'dash'].includes(avance.tipo)))
        return 'El daño de recorrido necesita un dash o una carrera.';
    if (avance?.tipo === 'carrera' && t.origen_area !== 'recorrido')
        return 'Las carreras deben atacar el recorrido.';
    const d = t.desplazamiento;
    if (d && (!['atraer', 'empujar'].includes(d.tipo) || !Number.isInteger(d.casillas) || d.casillas < 1 || d.casillas > 12 || !['siempre', 'fallo_salvacion'].includes(d.cuando)))
        return 'Desplazamiento inválido.';
    if (t.derribo && !['siempre', 'fallo_salvacion'].includes(t.derribo))
        return 'Derribo inválido.';
    if ((t.derribo === 'fallo_salvacion' || d?.cuando === 'fallo_salvacion') && !e.salvacion)
        return 'Falta la salvación de la habilidad.';
    return null;
}
export function alcanceDesde(origen, t, d) {
    const resultado = [];
    for (let y = 0; y < d.filas; y++)
        for (let x = 0; x < d.columnas; x++)
            if (distanciaCasillas(origen, { x, y }) <= t.alcance)
                resultado.push({ x, y });
    return resultado;
}
export function alcanceDesdeFicha(m, origen, t, d) {
    const resultado = [];
    for (let y = 0; y < d.filas; y++)
        for (let x = 0; x < d.columnas; x++)
            if (distanciaAtaque(m, origen, {}, { x, y }) <= t.alcance)
                resultado.push({ x, y });
    return resultado;
}
export function areaDesdeFicha(m, origen, centro, t, d, mapa, espejado = false) {
    const min = bloqueDe(m, origen, { x: 0, y: 0 }), max = bloqueDe(m, origen, { x: d.columnas - 1, y: d.filas - 1 });
    const dim = { columnas: max.x - min.x + 1, filas: max.y - min.y + 1 };
    const objetivo = bloqueDe(m, origen, centro), o = { x: -min.x, y: -min.y }, p = { x: objetivo.x - min.x, y: objetivo.y - min.y };
    const espejo = ({ x, y }) => ({ x: dim.columnas - 1 - x, y });
    const propio = patronDelLanzador(t);
    const desde = espejado ? espejo(o) : o, hacia = espejado ? espejo(p) : p;
    const celdas = t.forma === 'personalizada'
        ? t.patron ? (propio ? patronDesde(t.patron, desde, hacia, dim) : patronEnCasilla(t.patron, desde, hacia, dim)) : []
        : areaDesde(desde, t.origen_area === 'lanzador' && !['linea', 'cono'].includes(t.forma) ? desde : hacia, t, dim);
    const grande = huellaDe(m).ancho > 1 || huellaDe(m).alto > 1;
    const fuente = t.forma === 'personalizada' && !propio ? centro : origen;
    const fuentesVisibles = grande && t.forma === 'personalizada'
        ? casillasHuella(m, origenDelBloque(m, origen, bloqueDe(m, origen, fuente))).filter(q => cabeHuella({}, q, d, () => false))
        : [fuente];
    return celdas.flatMap(q => {
        const bloque = espejado ? espejo(q) : q;
        return casillasHuella(m, origenDelBloque(m, origen, { x: bloque.x + min.x, y: bloque.y + min.y }))
            .filter(r => cabeHuella({}, r, d, () => false) && (t.forma === 'personalizada'
            ? fuentesVisibles.some(f => lineaVisible(f, r, mapa))
            : !grande || t.forma !== 'individual' || lineaEntreFichas(m, origen, {}, r, mapa)));
    });
}
export function lineaEntreFichas(a, pa, b, pb, mapa, atraviesa = false) {
    return casillasHuella(a, pa).some(u => casillasHuella(b, pb).some(v => atraviesa || lineaVisible(u, v, mapa)));
}
export function alcanceVisibleEntreFichas(a, pa, b, pb, alcance, mapa) {
    if (!pa || !pb)
        return false;
    return casillasHuella(b, pb).some(v => distanciaAtaque(a, pa, {}, v) <= alcance && lineaEntreFichas(a, pa, {}, v, mapa));
}
export function amenazaCuerpoACuerpo(ficha, origen, dim, mapa) {
    return vecinosMovimiento(ficha, origen).flatMap(p => casillasHuella(ficha, p))
        .filter(p => cabeHuella({}, p, dim, q => mapa?.celdas[claveHuella(q)] === 'muro') && lineaEntreFichas(ficha, origen, {}, p, mapa));
}
/** Círculo/cruz usan radio; cuadrado usa lado; línea/cono usan longitud desde el lanzador. */
export function areaDesde(origen, centro, t, d) {
    if (t.forma === 'personalizada')
        return t.patron ? patronDesde(t.patron, origen, centro, d) : [];
    const resultado = [], n = t.tamano;
    const vx = centro.x - origen.x, vy = centro.y - origen.y;
    const horizontal = Math.abs(vx) >= Math.abs(vy), signo = Math.sign(horizontal ? vx : vy) || 1;
    for (let y = 0; y < d.filas; y++)
        for (let x = 0; x < d.columnas; x++) {
            const dx = x - centro.x, dy = y - centro.y, dist = Math.abs(dx) + Math.abs(dy);
            const avance = (horizontal ? x - origen.x : y - origen.y) * signo, lateral = Math.abs(horizontal ? y - origen.y : x - origen.x);
            const dentro = t.forma === 'individual' ? dx === 0 && dy === 0 : t.forma === 'circulo' ? dist <= n : t.forma === 'cuadrado' ? dx >= -Math.floor((n - 1) / 2) && dx <= Math.ceil((n - 1) / 2) && dy >= -Math.floor((n - 1) / 2) && dy <= Math.ceil((n - 1) / 2) : t.forma === 'cruz' ? (dx === 0 || dy === 0) && dist <= n : t.forma === 'linea' ? avance >= 1 && avance <= n && lateral === 0 : avance >= 1 && avance <= n && lateral < avance;
            if (dentro)
                resultado.push({ x, y });
        }
    return resultado;
}
export function objetivoDelArea(a, t, e) {
    const area = e.tablero;
    if (!area)
        return false;
    if (e.efecto === 'dano' && a.id === t.id && area.afecta_lanzador === false)
        return false;
    // Una manifestación nunca se golpea a sí misma con sus áreas (volvería al portador).
    if (e.efecto === 'dano' && a.id === t.id && a.manifestacion)
        return false;
    if (area.origen_area === 'recorrido' && a.id === t.id)
        return false;
    if (e.efecto === 'dano' && area.forma !== 'individual' && a.id === t.id)
        return true;
    if (a.transformacion?.descontrolada && e.efecto === 'dano')
        return a.id !== t.id;
    return area.afecta === 'todos' || area.afecta === 'yo' && a.id === t.id || area.afecta === 'aliados' && a.bando === t.bando || area.afecta === 'enemigos' && a.bando !== t.bando;
}
function secundariosTablero(c, a, t, e, centro, supera) {
    const config = e.tablero;
    if (!config || !centro || t.vida <= 0)
        return;
    const d = config.desplazamiento;
    if (d && (d.cuando === 'siempre' || !supera)) {
        const posiciones = posicionesTablero(c), dim = dimensionesTablero(c), origen = posiciones[t.id];
        let p = { ...origen };
        const ocupadas = new Set(casillasOtras(c.miembros, posiciones, t.id, mismoSitio(c, t)).map(claveHuella));
        for (let i = 0; i < d.casillas; i++) {
            let dx = centro.x - p.x, dy = centro.y - p.y;
            if (d.tipo === 'atraer' && dx === 0 && dy === 0)
                break;
            if (d.tipo === 'empujar') {
                dx = -dx;
                dy = -dy;
                if (!dx && !dy) {
                    dx = p.x - posiciones[a.id].x;
                    dy = p.y - posiciones[a.id].y;
                }
                if (!dx && !dy)
                    break;
            }
            const pasos = Math.abs(dx) >= Math.abs(dy) ? [{ x: Math.sign(dx), y: 0 }, { x: 0, y: Math.sign(dy) }] : [{ x: 0, y: Math.sign(dy) }, { x: Math.sign(dx), y: 0 }];
            const siguiente = pasos.filter(v => v.x || v.y).map(v => ({ x: p.x + v.x, y: p.y + v.y })).find(v => cabeHuella(huellaReserva(t), v, dim, q => ocupadas.has(claveHuella(q)) || c.mapa?.celdas[claveHuella(q)] === 'muro'));
            if (!siguiente)
                break;
            p = siguiente;
        }
        t.posicion = p;
        if (distanciaCasillas(origen, p) > 0) {
            anotarTrayecto(c, t.id, [origen, p]);
            aplicarTerreno(c, t);
        }
        log(c, `${t.nombre}: ${d.tipo === 'atraer' ? 'atraído' : 'empujado'} ${distanciaCasillas(origen, p)} casillas hasta (${p.x + 1}, ${p.y + 1}).`);
    }
    if (config.derribo && (config.derribo === 'siempre' || !supera)) {
        estado(t, 'derribado', 'Derribado: en el suelo', 0, { bono_impacto: -2 });
        log(c, `${t.nombre} queda en el suelo. Levantarse cuesta la mitad de su movimiento máximo.`);
    }
}
// ---- Antorchas, ruido y emboscadas (docs/iluminacion.md) ----
const vecinas = (a, b) => a.some(p => Math.max(Math.abs(p.x - b.x), Math.abs(p.y - b.y)) <= 1);
/** Fuegos junto a la ficha de los que se puede encender una antorcha improvisada. */
function fuegoCercano(c, m) {
    const pos = posicionesTablero(c), casillas = casillasHuella(m, pos[m.id]);
    const fuegos = [
        ...(c.mapa?.procedural?.escena?.piezas || []).filter(p => p.pieza === 'antorcha' || p.pieza === 'farol').map(p => ({ x: p.x, y: p.y })),
        ...(c.antorchas || []).map(a => a.posicion),
        ...c.miembros.filter(x => x.id !== m.id && x.antorcha && x.vida > 0 && mismoTablero(x, m)).flatMap(x => casillasHuella(x, pos[x.id])),
        ...(c.zonas || []).filter(z => z.def.aspecto === 'llamas').flatMap(z => z.celdas.map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; })),
    ];
    return fuegos.some(f => vecinas(casillas, f));
}
function gastarMovimiento(m, coste) {
    if (movimientoRestante(m) < coste)
        throw Error(`Necesitas ${coste} ${coste === 1 ? 'casilla' : 'casillas'} de movimiento.`);
    m.movimiento = { turno: m.turnos, gastado: (m.movimiento?.turno === m.turnos ? m.movimiento.gastado : 0) + coste };
}
function puedeManejarAntorcha(c, id) {
    const m = c.miembros.find(x => x.id === id);
    if (!m || !combatienteActivo(m) || c.fase === 'finalizado' || c.reaccion_pendiente || c.fase === 'en_curso' && c.actual !== id)
        throw Error('Solo puedes usar antorchas durante tu turno o en preparación.');
    if (!c.politica?.luz)
        throw Error('Este encuentro no usa iluminación.');
    return m;
}
/**
 * Enciende una antorcha improvisada (10 turnos, 3 de luz y 2 de penumbra). En combate cuesta 2 casillas de
 * movimiento y necesita un fuego al lado; en preparación el GM la reparte sin coste.
 */
export function encenderAntorcha(c, id) {
    puedeManejarAntorcha(c, id);
    return registrar(c, () => {
        const n = copia(c), m = n.miembros.find(x => x.id === id);
        if (m.antorcha)
            throw Error('Ya llevas una antorcha.');
        if (manosSinAntorcha(m) < 1)
            throw Error('Necesitas una mano libre para la antorcha.');
        if (n.fase === 'en_curso') {
            if (!fuegoCercano(n, m))
                throw Error('Necesitas un fuego al lado: una fogata, una antorcha o un farol.');
            gastarMovimiento(m, 2);
        }
        const a = ANTORCHA_IMPROVISADA;
        m.antorcha = { nombre: a.nombre, radio: a.radio, penumbra: a.penumbra, apaga_en_ronda: n.ronda + a.duracion };
        log(n, `${m.nombre} enciende una antorcha.`);
        return n;
    }, dadoSeguro, id);
}
/** Suelta la antorcha encendida en su casilla. No gasta acción ni movimiento. */
export function soltarAntorcha(c, id) {
    puedeManejarAntorcha(c, id);
    return registrar(c, () => {
        const n = copia(c), m = n.miembros.find(x => x.id === id);
        if (!m.antorcha)
            throw Error('No llevas ninguna antorcha.');
        dejarCaerAntorcha(n, m, 'suelta');
        return n;
    }, dadoSeguro, id);
}
/** Recoge una antorcha del suelo de su casilla o de una vecina: 1 casilla de movimiento en combate. */
export function recogerAntorcha(c, id) {
    puedeManejarAntorcha(c, id);
    return registrar(c, () => {
        const n = copia(c), m = n.miembros.find(x => x.id === id);
        if (m.antorcha)
            throw Error('Ya llevas una antorcha.');
        if (manosSinAntorcha(m) < 1)
            throw Error('Necesitas una mano libre para la antorcha.');
        const casillas = casillasHuella(m, posicionesTablero(n)[m.id]);
        const i = (n.antorchas || []).findIndex(a => vecinas(casillas, a.posicion));
        if (i < 0)
            throw Error('No hay ninguna antorcha en el suelo a tu lado.');
        if (n.fase === 'en_curso')
            gastarMovimiento(m, 1);
        const [{ id: _id, posicion: _p, ...a }] = n.antorchas.splice(i, 1);
        m.antorcha = a;
        log(n, `${m.nombre} recoge una antorcha.`);
        return n;
    }, dadoSeguro, id);
}
function dejarCaerAntorcha(n, m, motivo) {
    const a = m.antorcha;
    if (!a)
        return;
    delete m.antorcha;
    const p = posicionesTablero(n)[m.id];
    if (!p)
        return;
    const h = huellaDe(m), donde = { x: p.x + Math.floor((h.ancho - 1) / 2), y: p.y + Math.floor((h.alto - 1) / 2) }, k = claveHuella(donde);
    const suelo = n.mapa?.procedural?.escena?.suelos?.[k];
    if (n.mapa?.celdas[k] === 'peligro' || suelo === 'agua' || suelo === 'agua_profunda') {
        log(n, `La antorcha de ${m.nombre} cae y se apaga.`);
        return;
    }
    (n.antorchas ||= []).push({ ...a, id: `antorcha-${m.id}-${n.ronda}-${(n.antorchas || []).length}`, posicion: donde });
    log(n, motivo === 'suelta' ? `${m.nombre} deja su antorcha en el suelo.` : `${m.nombre} cae y su antorcha queda encendida en el suelo.`);
}
/** Ruido, destello y fin de la emboscada después de que alguien actúe o se mueva. */
function trasActuarEnLuz(n, id, efecto, tipo) {
    if (!n.politica?.luz || n.fase !== 'en_curso')
        return;
    const m = n.miembros.find(x => x.id === id), p = m && posicionesTablero(n)[m.id];
    if (!m || !p)
        return;
    if (tipo === 'accion')
        delete m.emboscada;
    if (efecto && esMagica(efecto) && !efecto.sin_destello) {
        if (!m.destello)
            log(n, `${m.nombre} se delata con el destello de su magia.`);
        m.destello = true;
        return;
    }
    if (efecto?.sin_ruido || casillasHuella(m, p).some(q => nivelLuzCasilla(n, q) === 2))
        return;
    const dosManos = m.arma?.efecto.arma_slot === 'dos_manos' || Object.values(piezas(m)).some(x => x.slot_tipo === 'dos_manos');
    const tamano = tipo === 'movimiento' ? 'pequena' : efecto?.efecto === 'dano' && dosManos ? 'grande' : 'mediana';
    n.ondas = [...(n.ondas || []).filter(o => o.autor !== m.id),
        { id: `onda-${m.id}-${n.ronda}-${m.turnos}-${tipo}`, autor: m.id, tamano, ronda: n.ronda, celdas: celdasOnda(p, tamano, dimensionesTablero(n), `${m.id}:${n.ronda}:${m.turnos}:${tipo}`) }];
}
/** Tras cada paso: antorchas que se consumen, antorchas que caen y emboscadores descubiertos. */
function actualizarLuz(antes, n) {
    if (!n.politica?.luz || n.fase !== 'en_curso')
        return;
    for (const m of n.miembros) {
        const previo = antes.miembros.find(x => x.id === m.id);
        if (m.antorcha && (m.vida <= 0 || tiene(m, 'derribado') && !(previo && tiene(previo, 'derribado'))))
            dejarCaerAntorcha(n, m, 'cae');
        if (m.antorcha?.apaga_en_ronda != null && n.ronda >= m.antorcha.apaga_en_ronda) {
            log(n, `La antorcha de ${m.nombre} se consume.`);
            delete m.antorcha;
        }
    }
    if (n.antorchas)
        n.antorchas = n.antorchas.filter(a => a.apaga_en_ronda == null || n.ronda < a.apaga_en_ronda);
    for (const m of n.miembros)
        if (m.emboscada && (n.ondas?.some(o => o.autor === m.id) || m.destello ||
            n.miembros.some(e => e.bando !== m.bando && !e.neutral && combatienteActivo(e) && percibe(n, e.id, m.id) > 0)))
            delete m.emboscada;
}
function marcarEmboscadas(n) {
    if (!n.politica?.luz)
        return;
    for (const m of n.miembros)
        if (combatienteActivo(m) && !n.miembros.some(e => e.bando !== m.bando && !e.neutral && combatienteActivo(e) && percibe(n, e.id, m.id) > 0))
            m.emboscada = true;
}
/** Modificadores de un ataque por la luz: ventaja si el objetivo no te ve, desventaja si tú no lo ves. */
function sombraDelAtaque(c, a, t) {
    if (!c.politica?.luz || a.id === t.id)
        return undefined;
    const ve = percibe(c, a.id, t.id), visto = percibe(c, t.id, a.id);
    return { ventaja: visto === 0, desventaja: ve < 2, emboscada: !!a.emboscada && visto === 0 };
}
/**
 * Ataque a una casilla que el atacante no distingue. Si hay alguien, el ataque sigue con desventaja; si
 * no, se pierde la acción.
 */
export function atacarCasilla(c, actorId, accionId, punto, rng = dadoSeguro) {
    const a = c.miembros.find(m => m.id === actorId);
    if (c.fase !== 'en_curso' || c.actual !== actorId || !a || !combatienteActivo(a))
        throw Error('Solo puede actuar el personaje de turno.');
    if (a.accion_usada)
        throw Error('Ya utilizó su acción.');
    const act = acciones(a).find(v => v.id === accionId);
    if (!act || act.bloqueada)
        throw Error('La acción no existe.');
    if (act.efecto.tablero && act.efecto.tablero.forma !== 'individual')
        throw Error('A ciegas solo se atacan casillas con acciones de un objetivo.');
    const dims = dimensionesTablero(c);
    if (!Number.isInteger(punto?.x) || !Number.isInteger(punto?.y) || punto.x < 0 || punto.y < 0 || punto.x >= dims.columnas || punto.y >= dims.filas)
        throw Error('Casilla inválida.');
    const pos = posicionesTablero(c), origen = pos[a.id];
    const bloque = bloqueDe(a, origen, punto), alcance = act.efecto.tablero?.alcance ?? 1;
    if (Math.max(Math.abs(bloque.x), Math.abs(bloque.y)) > alcance)
        throw Error('La casilla está fuera del alcance de la acción.');
    const t = act.efecto.tablero;
    const desde = pisoDe(c, a), hacia = desde && (punto.capa || desde);
    if (desde && hacia) {
        const bloqueo = bloqueoPisosAccion(desde, hacia, act.efecto);
        if (bloqueo)
            throw Error(bloqueo);
    }
    const picado = ataqueEnVuelo(capaCombatiente(a), act.efecto) === 'picado';
    if (picado && !destinoDelPicado(c, a, origen, pos))
        throw Error('Necesitas una casilla libre cerca para aterrizar después del ataque.');
    const area = t ? areaDesdeFicha(a, origen, punto, t, dims, a.en_dimension ? mapaDe(c, a) : mapaDeCapa(c.mapa, hacia)) : casillasHuella(a, origenDelBloque(a, origen, bloque));
    const celdas = new Set(area.map(claveHuella));
    const ocupante = c.miembros.find(m => m.id !== a.id && m.vida > 0 && mismoTablero(m, a) && (!hacia || pisoDe(c, m) === hacia) && !(act.efecto.suelo && capaCombatiente(m) === 'aire') && !m.neutral && !bajoTierra(m)
        && (!t || objetivoDelArea(a, m, act.efecto)) && casillasHuella(m, pos[m.id]).some(q => celdas.has(claveHuella(q))));
    if (ocupante && alcanceVisibleEntreFichas(a, origen, {}, punto, alcance, mapaDe(c, a)))
        return actuarConReacciones(c, actorId, accionId, ocupante.id, rng, false, punto);
    return registrar(c, () => {
        const n = copia(c), m = n.miembros.find(x => x.id === actorId);
        m.accion_usada = true;
        log(n, `${m.nombre} ataca a ciegas la casilla ${punto.x + 1}, ${punto.y + 1}: golpe al vacío.`);
        if (picado)
            terminarPicado(n, m, rng);
        trasActuarEnLuz(n, m.id, act.efecto, 'accion');
        areasPendientes.set(n, area);
        n.evento_visual = { id: crypto.randomUUID(), emisor: m.id, nombre: m.nombre, dados: [], resultado: 'Fallo', desde: origen, hasta: punto, area };
        return n;
    }, rng, actorId);
}
export function levantarse(c, actorId) {
    return registrar(c, () => {
        const n = copia(c), m = n.miembros.find(m => m.id === actorId);
        if (n.fase !== 'en_curso' || n.actual !== actorId || !m || m.vida <= 0 || !tiene(m, 'derribado'))
            throw Error('Solo puedes levantarte en tu turno si estás derribado.');
        const max = Math.max(0, Math.min(100, Math.floor(estadisticas(m).movimiento ?? 6))), coste = Math.ceil(max / 2);
        if (movimientoRestante(m) < coste)
            throw Error('No queda movimiento suficiente para levantarte.');
        m.movimiento = { turno: m.turnos, gastado: (m.movimiento?.turno === m.turnos ? m.movimiento.gastado : 0) + coste };
        quitarEstado(m, 'derribado');
        log(n, `${m.nombre} se levanta y gasta ${coste} casillas de movimiento.`);
        return n;
    });
}
/** Delta real de vida, después de defensas, salvaciones y límites de curación. */
export function cambiosVida(antes, despues) {
    const vidas = new Map(antes.miembros.map(m => [m.id, m.vida]));
    return despues.miembros.flatMap(m => {
        const previa = vidas.get(m.id);
        if (typeof previa !== 'number' || !Number.isFinite(previa) || !Number.isFinite(m.vida) || m.vida === previa)
            return [];
        return [{ id: m.id, delta: m.vida - previa }];
    });
}
export function registrarCambiosVida(antes, despues) {
    const previas = posicionesTablero(antes), actuales = posicionesTablero(despues);
    const movimientos = despues.miembros.flatMap(m => {
        const desde = previas[m.id], hasta = actuales[m.id];
        return desde && hasta && (desde.x !== hasta.x || desde.y !== hasta.y) ? [{ id: m.id, desde, hasta, tipo: 'forzado' }] : [];
    });
    const transformaciones = despues.miembros.flatMap(m => {
        const previa = antes.miembros.find(x => x.id === m.id)?.transformacion, actual = m.transformacion;
        return actual?.vfx?.entrada && (previa?.etapa_id !== actual.etapa_id || previa?.definicion_id !== actual.definicion_id) && actuales[m.id] ?
            [{ id: m.id, animacion: actual.vfx.entrada, posicion: actuales[m.id], escala: actual.vfx.escala }] : [];
    });
    for (const m of despues.miembros) {
        if (m.ultima_defensa && m.ultima_defensa.id !== antes.miembros.find(p => p.id === m.id)?.ultima_defensa?.id)
            transformaciones.push({ id: m.id, animacion: m.ultima_defensa.animacion, posicion: actuales[m.id], escala: 2.8 });
    }
    const activaciones = activacionesPendientes.get(despues), geometria_vfx = geometriaPendiente.get(despues), area = areasPendientes.get(despues), hasta = impactoPendiente.get(despues);
    activacionesPendientes.delete(despues);
    geometriaPendiente.delete(despues);
    impactoPendiente.delete(despues);
    return { ...despues, evento_visual: { ...(area ? { area } : {}), ...(hasta ? { hasta } : {}), ...(activaciones?.length ? { activaciones } : {}), ...(geometria_vfx ? { geometria_vfx } : {}), id: crypto.randomUUID(), creado_en: Date.now(), nombre: despues.miembros.find(m => m.id === despues.actual)?.nombre || 'Combate', dados: [], resultado: despues.resultado, cambios_vida: cambiosVida(antes, despues), movimientos, transformaciones } };
}
/** Obstáculos y terrenos del encuentro; los identificadores no representan navegación mundial. */
export function configurarMapa(c, mapa) {
    if (c.fase !== 'preparacion')
        throw Error('El mapa se configura antes de iniciar.');
    if (!Number.isInteger(mapa.columnas) || !Number.isInteger(mapa.filas) || mapa.columnas < 8 || mapa.columnas > 24 || mapa.filas < 8 || mapa.filas > 24)
        throw Error('El mapa debe medir entre 8 y 24 casillas por lado.');
    if (Object.entries(mapa.celdas).some(([k, t]) => { const [x, y] = k.split(',').map(Number); return !/^\d+,\d+$/.test(k) || x >= mapa.columnas || y >= mapa.filas || !['muro', 'dificil', 'cobertura', 'peligro'].includes(t); }))
        throw Error('Terreno inválido.');
    const fallo = validarPisos(mapa.pisos, mapa.columnas, mapa.filas);
    if (fallo)
        throw Error(fallo);
    const n = copia(c);
    n.mapa = copia(mapa);
    const ps = posicionesTablero(n);
    if (n.miembros.some(m => !ps[m.id]))
        throw Error('No hay casillas libres para todos los participantes.');
    for (const m of n.miembros)
        m.posicion = ps[m.id];
    return n;
}
const transparentesPorMapa = new WeakMap();
/** Casillas que impiden el paso pero no la vista: el abismo de los mapas pintados (se ve y se dispara por encima). */
function casillasTransparentes(mapa) {
    let r = transparentesPorMapa.get(mapa);
    if (r)
        return r;
    r = new Set();
    const e = mapa.procedural?.escena;
    if (e) {
        const cubiertas = new Set();
        for (const p of e.piezas || [])
            for (let y = p.y; y < p.y + p.alto; y++)
                for (let x = p.x; x < p.x + p.ancho; x++)
                    cubiertas.add(`${x},${y}`);
        for (let y = 0; y < mapa.filas; y++)
            for (let x = 0; x < mapa.columnas; x++) {
                const k = `${x},${y}`;
                if ((e.suelos?.[k] || e.sueloBase) === 'abismo' && !cubiertas.has(k) && e.tactico?.[k] !== 'muro')
                    r.add(k);
            }
    }
    transparentesPorMapa.set(mapa, r);
    return r;
}
export function lineaVisible(a, b, mapa, verMuro = false) {
    if (!mapa)
        return true;
    const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y), sx = Math.sign(b.x - a.x), sy = Math.sign(b.y - a.y);
    const transparentes = casillasTransparentes(mapa);
    const muro = (x, y) => mapa.celdas[`${x},${y}`] === 'muro' && !transparentes.has(`${x},${y}`) || !!mapa.ciegas?.[`${x},${y}`];
    let { x, y } = a, ix = 0, iy = 0;
    while (ix < dx || iy < dy) {
        const cruce = (1 + 2 * ix) * dy - (1 + 2 * iy) * dx;
        if (cruce === 0 && muro(x + sx, y) && muro(x, y + sy))
            return false;
        if (cruce <= 0) {
            x += sx;
            ix++;
        }
        if (cruce >= 0) {
            y += sy;
            iy++;
        }
        if (muro(x, y) && !(verMuro && x === b.x && y === b.y))
            return false;
    }
    return true;
}
function coberturaEntre(c, a, t) {
    if (!c.mapa)
        return 0;
    if (c.mapa.pisos && pisoDe(c, a) !== pisoDe(c, t))
        return 0;
    const mapa = mapaDe(c, t);
    const p = posicionesTablero(c), fuente = casillasHuella(a, p[a.id]), objetivo = casillasHuella(t, p[t.id]);
    if (distanciaAtaque(a, p[a.id], t, p[t.id]) <= 1)
        return 0;
    let distancia = Infinity, cubierta = false;
    for (const q of objetivo)
        for (const u of fuente) {
            const d = distanciaCasillas(u, q);
            if (d > distancia || !lineaVisible(u, q, mapa))
                continue;
            const protege = mapa.celdas[claveHuella(q)] === 'cobertura';
            if (d < distancia) {
                distancia = d;
                cubierta = protege;
            }
            else
                cubierta = cubierta && protege;
        }
    return cubierta ? 2 : 0;
}
function aplicarTerreno(c, m, rng = dadoSeguro) {
    const p = posicionesTablero(c)[m.id];
    if (capaCombatiente(m) !== 'aire' && (!c.mapa?.pisos || pisoDe(c, m) === 'suelo') && p && casillasHuella(m, p).some(q => c.mapa?.celdas[claveHuella(q)] === 'peligro') && m.vida > 0) {
        recibir(c, m, m, { ...basico(), efecto: 'dano' }, 2, [], rng);
        log(c, `${m.nombre}: terreno peligroso, 2 de daño.`);
    }
}
const estadosAlAterrizar = (a) => a.estados.filter(e => capaDeEstados([e]) !== 'aire');
function destinoDelPicado(c, a, origen, pos = posicionesTablero(c)) {
    if (!origen)
        return undefined;
    const suelo = { ...a, estados: estadosAlAterrizar(a) };
    const { x, y } = origen;
    const cercanas = [origen, { x, y: y - 1 }, { x: x - 1, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x - 1, y: y - 1 }, { x: x + 1, y: y - 1 }, { x: x - 1, y: y + 1 }, { x: x + 1, y: y + 1 }];
    return cercanas.find(p => cabeFichaEn(c, suelo, p, pos));
}
function terminarPicado(c, a, rng) {
    const posiciones = posicionesTablero(c), destino = destinoDelPicado(c, a, posiciones[a.id], posiciones);
    a.estados = estadosAlAterrizar(a);
    if (destino)
        a.posicion = { x: destino.x, y: destino.y };
    aplicarTerreno(c, a, rng);
    log(c, `${a.nombre} aterriza tras el ataque en picado.`);
}
const bajoTierra = (m) => capaCombatiente(m) === 'subsuelo';
export function rumboDe(m) {
    return m.rumbo && Object.hasOwn(VECTOR_DIRECCION, m.rumbo) ? m.rumbo : m.bando === 'jugador' ? 'e' : 'o';
}
export function girarMirada(c, id, rumbo) {
    const m = c.miembros.find(x => x.id === id);
    if (!Object.hasOwn(VECTOR_DIRECCION, rumbo))
        throw Error('Elige una orientación válida.');
    if (!m || !combatienteActivo(m) || c.fase === 'finalizado' || c.reaccion_pendiente || c.fase === 'en_curso' && c.actual !== id)
        throw Error('Solo puedes orientar esta ficha durante su turno o en preparación.');
    return registrar(c, () => {
        const n = copia(c);
        n.miembros.find(x => x.id === id).rumbo = rumbo;
        return n;
    });
}
function enCono(origen, blanco, rumbo) {
    const { x, y } = VECTOR_DIRECCION[rumbo], dx = blanco.x - origen.x, dy = blanco.y - origen.y;
    return dx * x + dy * y >= Math.abs(dx * y - dy * x);
}
/** Casillas bajo techo (tejados del mapa) o subterráneas (mazmorras, cavernas). */
function interioresDe(mapa) {
    const p = mapa?.procedural, e = p?.escena;
    if (e?.bioma === 'mazmorra' || e?.bioma === 'caverna' || !e && p?.perfil === 'mazmorra')
        return () => 'subterraneo';
    if (!e && p && (p.perfil === 'taberna' || p.perfil === 'casa'))
        return () => 'techo';
    const techos = new Set();
    for (const pz of e?.piezas || [])
        if (pz.pieza === 'tejado')
            for (let y = pz.y; y < pz.y + pz.alto; y++)
                for (let x = pz.x; x < pz.x + pz.ancho; x++)
                    techos.add(`${x},${y}`);
    for (const o of p?.objetos || [])
        if (o.capa === 'techos')
            for (let y = o.y; y < o.y + o.alto; y++)
                for (let x = o.x; x < o.x + o.ancho; x++)
                    techos.add(`${x},${y}`);
    return k => techos.has(k) ? 'techo' : undefined;
}
/** Luz que lleva encima una criatura: antorcha, objetos equipados con luz, brillo o destello mágico. */
function luzPortada(m) {
    const luces = [...(m.antorcha ? [m.antorcha] : []),
        ...Object.values(piezas(m)).flatMap(p => p.efectos || []).map(e => e.luz).filter((l) => !!l && !validarLuz(l)),
        ...(m.destello || tiene(m, 'luminoso') ? [LUZ_BRILLO] : [])];
    if (!luces.length)
        return undefined;
    return { radio: Math.max(...luces.map(l => l.radio)), penumbra: Math.max(...luces.map(l => l.radio + l.penumbra)) - Math.max(...luces.map(l => l.radio)) };
}
function contextoLuz(c) {
    const hora = c.politica?.luz;
    if (!hora || !esHora(hora))
        return undefined;
    const focos = [], oscuras = new Set(), pos = posicionesTablero(c);
    for (const pz of c.mapa?.procedural?.escena?.piezas || []) {
        const l = LUZ_PIEZAS[pz.pieza];
        if (l)
            focos.push({ ...l, x: pz.x + Math.floor((pz.ancho - 1) / 2), y: pz.y + Math.floor((pz.alto - 1) / 2), origen: 'mapa:' + pz.id });
    }
    for (const a of c.antorchas || [])
        focos.push({ radio: a.radio, penumbra: a.penumbra, x: a.posicion.x, y: a.posicion.y, origen: 'suelo:' + a.id });
    for (const m of c.miembros) {
        const p = pos[m.id], l = p && m.vida > 0 && !m.en_dimension ? luzPortada(m) : undefined;
        if (!l)
            continue;
        const h = huellaDe(m);
        focos.push({ ...l, x: p.x + Math.floor((h.ancho - 1) / 2), y: p.y + Math.floor((h.alto - 1) / 2), origen: 'ficha:' + m.id });
    }
    for (const z of c.zonas || []) {
        if (z.def.oscuridad)
            for (const k of z.celdas)
                oscuras.add(k);
        else if (z.def.ilumina !== undefined)
            for (const k of z.celdas) {
                const [x, y] = k.split(',').map(Number);
                focos.push({ radio: 0, penumbra: z.def.ilumina, x, y, origen: 'zona:' + z.uid });
            }
    }
    const nivel = iluminar(dimensionesTablero(c), focos, (a, b) => lineaVisible(a, b, c.mapa, true), oscuras);
    return { hora, nivel, oscuras, interior: interioresDe(c.mapa), focos };
}
/** Nivel de luz de una casilla para quien la mira desde `distancia` casillas, con su visión en la oscuridad. */
function nivelPara(ctx, k, distancia, oscuridad) {
    if (ctx.oscuras.has(k))
        return 0;
    if (oscuridad >= distancia)
        return 2;
    return Math.max(ctx.nivel.get(k) || 0, luzAmbiente(ctx.hora, ctx.interior(k), distancia));
}
const visionOscuridad = (m) => Math.max(0, ...visionesActivas(m).map(({ vision }) => vision.oscuridad || 0));
/** Nivel de luz de cada casilla vista por estos observadores (sin iluminación, todo lo visible vale 2). */
function percepcion(c, observadores, luz) {
    const posiciones = posicionesTablero(c), dimensiones = dimensionesTablero(c), vistas = new Map();
    for (const m of observadores) {
        if (!combatienteActivo(m))
            continue;
        const huella = huellaDe(m), rumbo = rumboDe(m), origenes = casillasHuella(m, posiciones[m.id]);
        const visiones = visionesActivas(m).map(({ vision }) => vision);
        const alcanceNormal = 5 + Math.max(huella.ancho, huella.alto);
        const alcance360 = Math.max(-1, ...visiones.filter(v => v.omnidireccional).map(v => v.alcance || Infinity));
        const alcance = Math.max(alcanceNormal, ...visiones.map(v => v.alcance || Infinity));
        const atraviesa = Math.max(-1, ...visiones.filter(v => v.atraviesa_muros).map(v => v.alcance || Infinity));
        const oscuridad = luz ? visionOscuridad(m) : 0, lejos = luz ? Infinity : alcance;
        for (let y = 0; y < dimensiones.filas; y++)
            for (let x = 0; x < dimensiones.columnas; x++) {
                const p = { x, y }, clave = claveHuella(p);
                if (vistas.get(clave) === 2)
                    continue;
                for (const origen of origenes) {
                    const distancia = distanciaCasillas(origen, p);
                    if (distancia > lejos || !(distancia <= alcance360 || enCono(origen, p, rumbo)) || !(distancia <= atraviesa || lineaVisible(origen, p, c.mapa, true)))
                        continue;
                    // Con iluminación manda la luz: lo bien iluminado (de día al aire libre, junto a una antorcha) se ve a
                    // cualquier distancia dentro del cono; el alcance de la mirada solo limita la penumbra y la oscuridad.
                    let nivel = !luz ? (distancia <= alcance ? 2 : 0) : distancia <= alcance ? nivelPara(luz, clave, distancia, oscuridad) : nivelPara(luz, clave, distancia, 0) === 2 ? 2 : 0;
                    // A quien está pegado a ti lo sientes aunque no haya luz: al menos una silueta.
                    if (luz && distancia <= 1 && !nivel)
                        nivel = 1;
                    if (nivel > (vistas.get(clave) || 0))
                        vistas.set(clave, nivel);
                    if (nivel === 2)
                        break;
                }
            }
    }
    return vistas;
}
/** Las esquinas de una ficha grande también son puntos desde los que puede mirar. */
export function campoVisualDe(c, id) {
    const propio = c.miembros.find(m => m.id === id);
    if (!propio)
        return { casillas: [], fichas: [], subsuelo: [] };
    const posiciones = posicionesTablero(c);
    const controladas = c.miembros.filter(m => m.id === id || m.invocacion?.invocador === id);
    const grupo = c.politica?.niebla === 'bando'
        ? c.miembros.filter(m => m.bando === propio.bando && (!m.neutral || m.id === id))
        : controladas;
    const prestadas = controladosPor(c, id).filter(m => m.estados.some(e => e.tipo === DOMINIO_OCULAR.id && e.fuente === id));
    const observadores = [...new Set([...grupo, ...prestadas])];
    const luz = contextoLuz(c), vistas = percepcion(c, observadores, luz);
    for (const m of controladas)
        for (const p of casillasHuella(m, posiciones[m.id]))
            vistas.set(claveHuella(p), 2);
    const casillas = new Set([...vistas].filter(([, n]) => n > 0).map(([k]) => k));
    const subsuelo = c.miembros.filter(t => bajoTierra(t) && observadores.some(m => combatienteActivo(m) && visionesActivas(m)
        .some(({ vision }) => vision.revelar?.ocultos && observa(c, m, t, vision, posiciones, true)))).map(m => m.id);
    const reveladas = new Set(subsuelo), propias = new Set(controladas.map(m => m.id));
    const nivelFicha = (m) => Math.max(0, ...casillasHuella(m, posiciones[m.id]).map(p => vistas.get(claveHuella(p)) || 0));
    const candidatas = c.miembros.filter(m => propias.has(m.id) || (!bajoTierra(m) || m.bando === propio.bando || reveladas.has(m.id)) && nivelFicha(m) > 0);
    // Los aliados se reconocen aunque estén en penumbra; un rival en penumbra es solo una silueta.
    const fichas = candidatas.filter(m => propias.has(m.id) || m.bando === propio.bando || nivelFicha(m) === 2).map(m => m.id);
    const campo = { casillas: [...casillas], fichas, subsuelo };
    if (luz) {
        campo.penumbra = [...vistas].filter(([, n]) => n === 1).map(([k]) => k);
        campo.siluetas = candidatas.filter(m => !fichas.includes(m.id)).map(m => m.id);
    }
    return campo;
}
/** Cuánto percibe una criatura a otra con sus propios sentidos: 2 la ve, 1 silueta, 0 nada. */
export function percibe(c, observador, objetivo) {
    const o = c.miembros.find(m => m.id === observador), t = c.miembros.find(m => m.id === objetivo);
    if (!o || !t || !combatienteActivo(o) || !mismoTablero(o, t))
        return 0;
    if (o.id === t.id)
        return 2;
    const posiciones = posicionesTablero(c), vistas = percepcion(c, [o], contextoLuz(c));
    return Math.max(0, ...casillasHuella(t, posiciones[t.id]).map(p => vistas.get(claveHuella(p)) || 0));
}
/** Nivel de luz de una casilla visto desde lejos (sin visión en la oscuridad): decide si alguien hace ruido. */
export function nivelLuzCasilla(c, p) {
    const luz = contextoLuz(c);
    if (!luz)
        return 2;
    return nivelPara(luz, claveHuella(p), Infinity, 0);
}
/** Fuentes de luz del encuentro, para dibujar halos. */
export function focosDeLuz(c) { return contextoLuz(c)?.focos || []; }
export function mapaVisible(mapa, casillas) {
    if (!mapa)
        return undefined;
    const visible = { id: mapa.id, nombre: mapa.nombre, version: mapa.version, columnas: mapa.columnas, filas: mapa.filas,
        celdas: Object.fromEntries(Object.entries(mapa.celdas).filter(([clave]) => casillas.has(clave))) };
    if (mapa.pisos)
        visible.pisos = Object.fromEntries(Object.entries(mapa.pisos).map(([id, piso]) => [id, {
                celdas: Object.fromEntries(Object.entries(piso.celdas).filter(([clave]) => casillas.has(clave))),
                ...(piso.ciegas && { ciegas: Object.fromEntries(Object.entries(piso.ciegas).filter(([clave]) => casillas.has(clave))) }),
            }]));
    // Mapas pintados: solo el dibujo de lo que se ve, sin semilla ni el resto de la escena.
    const p = mapa.procedural, e = p?.escena;
    if (p && e) {
        const toca = (x, y, ancho, alto) => { for (let yy = y; yy < y + alto; yy++)
            for (let xx = x; xx < x + ancho; xx++)
                if (casillas.has(`${xx},${yy}`))
                    return true; return false; };
        visible.procedural = { schemaVersion: p.schemaVersion, generatorVersion: p.generatorVersion, semilla: '', perfil: p.perfil, densidad: 0, protegidas: [],
            escena: { bioma: e.bioma, sueloBase: e.sueloBase, ...(e.tejado !== undefined ? { tejado: e.tejado } : {}),
                suelos: Object.fromEntries(Object.entries(e.suelos || {}).filter(([k]) => casillas.has(k))),
                piezas: (e.piezas || []).filter(x => toca(x.x, x.y, x.ancho, x.alto)) } };
    }
    return visible;
}
/** El evento se muestra íntegro si ocurre a la vista. El jugador siempre conserva los resultados de sus dados. */
export function eventoConNiebla(evento, casillas, fichas, propias) {
    if (!evento)
        return undefined;
    const g = evento.geometria_vfx, desde = evento.desde || g?.origen;
    const visible = (p) => casillas.has(claveHuella({ x: Math.floor(p.x), y: Math.floor(p.y) }));
    const puntos = [desde, evento.hasta, g?.objetivo, ...evento.area || [], ...g?.area || [], ...g?.impactos?.flat() || [],
        ...evento.movimientos?.flatMap(m => [m.desde, m.hasta]) || [], ...evento.activaciones?.map(m => m.posicion) || [], ...evento.transformaciones?.map(m => m.posicion) || []];
    const ids = [evento.emisor, ...evento.cambios_vida?.map(m => m.id) || [], ...evento.movimientos?.map(m => m.id) || [],
        ...evento.activaciones?.map(m => m.objetivo) || [], ...evento.transformaciones?.map(m => m.id) || []];
    if ((evento.emisor && fichas.has(evento.emisor) || desde && visible(desde))
        && puntos.every(p => !p || visible(p)) && ids.every(id => !id || fichas.has(id))) {
        return g ? { ...evento, geometria_vfx: { ...g, tablero: { columnas: g.tablero.columnas, filas: g.tablero.filas } } } : evento;
    }
    const propia = !!evento.emisor && propias.has(evento.emisor);
    const activaciones = evento.activaciones?.filter(a => visible(a.posicion) && (!a.objetivo || fichas.has(a.objetivo)));
    const transformaciones = evento.transformaciones?.filter(a => visible(a.posicion) && fichas.has(a.id));
    if (activaciones?.length || transformaciones?.length) {
        // El efecto local puede verse aunque el lanzador o el resto de los impactos queden ocultos.
        return { id: evento.id, nombre: propia ? 'Tu tirada' : 'Efecto visible', creado_en: evento.creado_en, recibido_en: evento.recibido_en,
            dados: propia ? evento.dados : [], ...(propia ? { accion: evento.accion, resultado: evento.resultado } : {}),
            ...(activaciones?.length ? { activaciones } : {}), ...(transformaciones?.length ? { transformaciones } : {}) };
    }
    if (propia)
        return { id: evento.id, nombre: 'Tu tirada', ...(evento.accion ? { accion: evento.accion } : {}), dados: evento.dados, resultado: evento.resultado };
}
/** Ojos abiertos de un combatiente: los activados (estados) y los permanentes de sus habilidades y equipo. */
export function visionesActivas(m) {
    if (m.vida <= 0)
        return [];
    const lista = m.estados.filter(e => e.vision).map(e => ({ clave: e.id, vision: e.vision, restantes: e.vision.duracion && e.vision.modo !== 'permanente' ? e.restantes : null }));
    const fuentes = [...habilidadesDe(m).filter(h => !requisitosFuente(m, h).length), ...Object.values(piezas(m))];
    // El snapshot de un personaje repite sus acciones propias en `efectos`; los ojos se deduplican por `vision:<id>` abajo.
    const efectos = [...fuentes.flatMap(f => f.efectos || []), ...(m.configuracion.efectos || [])];
    // Ojo de la fase actual de una transformación: va primero para que la interfaz muestre ese ojo.
    if (m.transformacion) {
        const d = efectos.find(e => e.transformacion?.id === m.transformacion.definicion_id)?.transformacion;
        const etapa = d?.etapas.find(x => x.id === m.transformacion.etapa_id);
        if (d && etapa?.vision)
            lista.unshift({ clave: `vision:fase:${d.id}:${etapa.id}`, vision: etapa.vision, restantes: null });
    }
    for (const e of efectos)
        if (e.vision?.modo === 'permanente' && !lista.some(x => x.clave === 'vision:' + e.id))
            lista.push({ clave: 'vision:' + e.id, vision: e.vision, restantes: null });
    return lista;
}
function activarVision(c, m, e) {
    const v = e.vision, clave = 'vision:' + e.id;
    quitarEstado(m, clave);
    m.estados.push({ id: clave, tipo: clave, nombre: v.nombre, restantes: v.modo === 'permanente' ? 0 : v.duracion, creado: m.turnos, bonos: { ...(v.bonos || {}) }, vision: v });
    normalizar(m);
    if (v.modo !== 'permanente')
        log(c, `${m.nombre} abre ${v.nombre}${v.duracion ? ` durante ${v.duracion} turnos` : ''}.`);
}
/** Acción de un ojo en modo «abrir»: lo abre pagando sus costes o, si ya está abierto, lo cierra gratis. */
function abrirOjo(n, a, act) {
    const e = act.efecto, v = e.vision, clave = 'vision:' + e.id;
    if (a.estados.some(x => x.id === clave)) {
        quitarEstado(a, clave);
        normalizar(a);
        log(n, `${a.nombre} cierra ${v.nombre}.`);
        return n;
    }
    if (a.accion_usada && !v.sin_accion)
        throw Error('Ya utilizó su acción.');
    if ((a.cooldowns[act.id] || 0) > 0)
        throw Error('Habilidad en enfriamiento.');
    const s = estadisticas(a), coste = e.coste_ph || 0, fatiga = e.coste_fatiga || 0;
    if (coste > 0 && (s.silencio_ph || 0) > 0)
        throw Error('Silencio del Núcleo impide gastar PH.');
    if (phDisponibles(a) < coste)
        throw Error('PH insuficientes.');
    if (fatiga && (a.agotado || a.fatiga + fatiga > (s.fatiga || 0)))
        throw Error('Fatiga insuficiente para abrir el ojo.');
    a.ph -= coste;
    a.fatiga += fatiga;
    if (fatiga)
        a.uso_fatiga = true;
    if (!v.sin_accion)
        a.accion_usada = true;
    if (act.enfriamiento)
        a.cooldowns[act.id] = act.enfriamiento + 1;
    if (coste || fatiga)
        log(n, `${act.nombre}: coste ${coste} PH y ${fatiga} Fatiga.`);
    activarVision(n, a, e);
    return n;
}
/** Inicio de turno: los ojos permanentes se abren solos y los demás cobran su mantenimiento. */
function mantenerVisiones(c, m) {
    for (const x of visionesActivas(m))
        if (x.vision.modo === 'permanente' && !x.clave.startsWith('vision:fase:') && !m.estados.some(e => e.id === x.clave)) {
            const id = x.clave.slice(7);
            activarVision(c, m, { ...basico(), id, vision: x.vision });
        }
    for (const e of [...m.estados]) {
        if (!e.vision || e.vision.modo === 'permanente')
            continue;
        const usaFatiga = e.vision.mantenimiento_fatiga !== undefined;
        const coste = e.vision.mantenimiento_fatiga ?? e.vision.mantenimiento_ph ?? 0;
        if (coste <= 0)
            continue;
        const maxFatiga = estadisticas(m).fatiga || 0;
        const recurso = usaFatiga ? 'Fatiga' : 'PH';
        if (usaFatiga ? m.agotado || m.fatiga + coste > maxFatiga : phDisponibles(m) < coste) {
            quitarEstado(m, e.id);
            log(c, `${m.nombre}: sin ${recurso} para mantener ${e.nombre}; el ojo se cierra.`);
            continue;
        }
        if (usaFatiga) {
            m.fatiga += coste;
            m.uso_fatiga = true;
            if (m.fatiga >= maxFatiga)
                m.agotado = true;
        }
        else
            m.ph -= coste;
        log(c, `${m.nombre}: mantener ${e.nombre} cuesta ${coste} ${recurso}.`);
    }
    normalizar(m);
}
function observa(c, o, t, v, pos, cono = !!c.politica?.niebla) {
    if (t.id === o.id || t.bando === o.bando || t.vida <= 0)
        return false;
    const po = pos[o.id], pt = pos[t.id];
    if (!po || !pt)
        return false;
    if (!casillasHuella(o, po).some(origen => casillasHuella(t, pt).some(destino => distanciaCasillas(origen, destino) <= (v.alcance || Infinity)
        && (v.omnidireccional || !cono || enCono(origen, destino, rumboDe(o))) && (v.atraviesa_muros || lineaVisible(origen, destino, c.mapa)))))
        return false;
    return !bajoTierra(t) || !!v.revelar?.ocultos;
}
function puntosDe(c, o, t, clave, v) {
    const p = v.puntos_debiles;
    return puntosDebiles(`${clave}:${o.id}:${t.id}:${p.cambia === 'ronda' ? c.ronda : 'combate'}`, p.cantidad);
}
/** Si `a` ataca a `t` desde uno de los puntos débiles que ven sus ojos, la recompensa combinada. */
export function golpeOcular(c, a, t) {
    const pos = posicionesTablero(c), pa = pos[a.id], pt = pos[t.id];
    if (!pa || !pt)
        return null;
    const direccion = direccionAtaque(pt, pa);
    if (!direccion)
        return null;
    const recompensas = [], ojos = [];
    for (const { clave, vision } of visionesActivas(a)) {
        if (!vision.puntos_debiles || !observa(c, a, t, vision, pos))
            continue;
        if (puntosDe(c, a, t, clave, vision).includes(direccion)) {
            recompensas.push(vision.puntos_debiles.recompensa);
            ojos.push(vision.nombre);
        }
    }
    return recompensas.length ? { recompensa: sumarRecompensas(recompensas), ojos, direccion } : null;
}
/** Armadura extra de `t` contra un atacante que alguno de sus ojos está viendo. */
function anticipacion(c, t, a) {
    const pos = posicionesTablero(c);
    return visionesActivas(t).reduce((total, { vision }) => total + (vision.anticipar && observa(c, t, a, vision, pos) ? vision.anticipar.armadura : 0), 0);
}
const NOMBRE_EFECTO_OCULAR = { dano: 'daño', curacion: 'curación', recuperar_ph: 'recupera PH', reducir_fatiga: 'reduce fatiga', estado: 'estado', crear_arma: 'crea un arma', transformacion: 'transformación' };
function resumenOcular(e) {
    const dadosTexto = e.cantidad && e.caras ? `${e.cantidad}d${e.caras}${e.modificador ? (e.modificador > 0 ? '+' : '') + e.modificador : ''}` : '';
    return [NOMBRE_EFECTO_OCULAR[e.efecto] || e.efecto, dadosTexto, e.elemento && e.elemento !== 'ninguno' ? e.elemento : '', e.tablero ? `alcance ${e.tablero.alcance}${e.tablero.forma !== 'individual' ? `, ${e.tablero.forma}` : ''}` : '', e.estado ? `«${e.estado}»` : '', e.vision ? `ojo: ${e.vision.nombre}` : ''].filter(Boolean).join(' · ');
}
/** Lo que ven los ojos abiertos de un combatiente: solo información de enemigos dentro de su mirada. */
export function vistaOcular(c, id) {
    const o = c.miembros.find(m => m.id === id);
    if (!o || c.fase === 'finalizado')
        return null;
    const activas = visionesActivas(o);
    if (!activas.length)
        return null;
    const pos = posicionesTablero(c);
    const objetivos = {}, recompensas = {}, amenaza = new Set();
    for (const t of c.miembros)
        for (const { clave, vision: v } of activas) {
            if (!observa(c, o, t, v, pos))
                continue;
            const x = objetivos[t.id] ||= {};
            if (v.puntos_debiles) {
                x.puntos = [...new Set([...(x.puntos || []), ...puntosDe(c, o, t, clave, v)])];
                (recompensas[t.id] ||= []).push(v.puntos_debiles.recompensa);
            }
            const r = v.revelar || {}, d = x.detalle || {};
            if (r.ocultos && bajoTierra(t))
                x.revela_oculto = true;
            if (r.vida) {
                d.vida = { actual: t.vida, max: maxVida(t) };
                d.ph = { actual: phDisponibles(t), max: estadisticas(t).ph || 0 };
            }
            if (r.atributos)
                d.atributos = Object.fromEntries(Object.entries(estadisticas(t)).filter(([k, n]) => !ATRIBUTOS_VIDA.has(k) && typeof n === 'number' && Number.isFinite(n)));
            if (r.acciones)
                d.acciones = acciones(t).map(a => ({ nombre: a.nombre, resumen: resumenOcular(a.efecto), coste_ph: a.efecto.coste_ph || 0 }));
            if (r.pasivas)
                d.pasivas = [...new Set([...pasivasAplicables(t).map(p => p.nombre), ...reglas(t).map(p => p.nombre)].filter(Boolean))];
            if (r.estados)
                d.estados = t.estados.map(e => ({ nombre: e.nombre, restantes: e.restantes }));
            if (Object.keys(d).length)
                x.detalle = d;
            if (v.amenazas) {
                const sinMover = { ...c, miembros: c.miembros.map(m => m.id === t.id ? { ...m, movimiento: undefined } : m) };
                const p = pos[t.id], dim = medidasDe(c, t), mapa = mapaDe(c, t);
                for (const k of [claveHuella(p), ...Object.keys(casillasAlcanzables(sinMover, t.id))]) {
                    const [x, y] = k.split(',').map(Number);
                    for (const q of amenazaCuerpoACuerpo(t, { x, y }, dim, mapa))
                        amenaza.add(claveHuella(q));
                }
            }
        }
    for (const [tid, lista] of Object.entries(recompensas))
        objetivos[tid].recompensa = describirRecompensa(sumarRecompensas(lista));
    return {
        visiones: activas.map(({ clave, vision, restantes }) => ({ clave, nombre: vision.nombre, apariencia: vision.apariencia, restantes, alcance: vision.alcance })),
        objetivos, ...(amenaza.size ? { amenaza: [...amenaza] } : {}),
    };
}
/** Proyección del espejo mental para la vista de un jugador (la Edge Function la aplica a su respuesta). */
export { proyectarVista, desproyectar, proyectarRespuesta, reflejarRumbo };
// ── Dimensiones de bolsillo (lib/dimensiones.ts): tableros aparte con sus propias reglas. ──
const dentroDe = (c, d) => c.miembros.filter(m => m.en_dimension === d.id && !m.generado_dimension);
/** Atrapado en una dimensión persistente del bando contrario: no cuenta para la victoria. */
function cautivo(c, m) { const d = dimensionDe(c, m); return !!d && esPersistente(d.reglas) && m.bando !== d.dueno_bando; }
function sincronizarPosiciones(n) { const pos = posicionesTablero(n); for (const m of n.miembros)
    if (pos[m.id])
        m.posicion = pos[m.id]; }
function meterEnDimension(n, d, m, rng) {
    const antes = posicionesTablero(n)[m.id];
    if (antes && !m.en_dimension)
        d.entradas[m.id] = { ...antes };
    m.en_dimension = d.id;
    m.posicion = { x: Math.floor(d.mapa.columnas / 2), y: Math.floor(d.mapa.filas / 2) };
    if (d.reglas.oxigeno && d.oxigeno[m.id] === undefined)
        d.oxigeno[m.id] = d.reglas.oxigeno.turnos;
    if (d.reglas.salida.tipo === 'tiempo' && d.turnos_restantes === undefined)
        d.turnos_restantes = d.reglas.salida.turnos;
    if (d.reglas.salida.tipo === 'esfera' && !d.esfera)
        crearEsfera(n, d, rng);
    sincronizarPosiciones(n);
}
function sacarDeDimension(n, d, m) {
    const dueno = n.miembros.find(x => x.id === d.dueno), pos = posicionesTablero(n);
    const esfera = d.esfera ? pos[d.esfera] : undefined;
    delete m.en_dimension;
    m.posicion = d.entradas[m.id] || esfera || (dueno && !dueno.en_dimension ? pos[dueno.id] : undefined) || { x: 0, y: 0 };
    delete d.entradas[m.id];
    delete d.oxigeno[m.id];
    sincronizarPosiciones(n);
}
function crearEsfera(n, d, rng) {
    const dueno = n.miembros.find(x => x.id === d.dueno);
    if (!dueno)
        return;
    const pos = posicionesTablero(n), base = dueno.en_dimension ? d.entradas[dueno.id] : pos[dueno.id];
    const temporal = { ...n, fase: 'preparacion', miembros: n.miembros.map(m => ({ ...m, posicion: pos[m.id] })) };
    const r = agregar(temporal, { id: `esfera:${d.id}:${n.ronda}`, forja_id: null, nombre: `Esfera de ${d.nombre}`, stats: { vida: d.reglas.salida.vida_esfera || 10, armadura: d.reglas.salida.armadura_esfera || 0, iniciativa: -99 }, configuracion: { tipo_creacion: 'personaje' } }, dueno.bando, rng);
    const esfera = r.miembros[r.miembros.length - 1];
    esfera.neutral = true;
    esfera.esfera_de = d.id;
    esfera.posicion = base ? { ...base } : undefined;
    // Se añade al array existente: quien llama conserva sus referencias a los combatientes.
    n.miembros.push(esfera);
    n.registro = r.registro;
    d.esfera = esfera.id;
    sincronizarPosiciones(n);
    log(n, `${dueno.nombre} deja ${esfera.nombre} en el campo: si se destruye, la dimensión se rompe.`);
}
/** Todos los que están dentro vuelven (los monstruos generados que se desvanecen, desaparecen). */
function vaciarDimension(n, d, motivo) {
    const dentro = dentroDe(n, d);
    if (!dentro.length && !d.esfera)
        return;
    for (const m of dentro)
        sacarDeDimension(n, d, m);
    if (d.reglas.monstruos?.desaparecen)
        n.miembros = n.miembros.filter(m => m.generado_dimension !== d.id);
    terminarSesion(n, d);
    if (dentro.length)
        log(n, `${d.nombre}: ${motivo}. ${dentro.map(m => m.nombre).join(', ')} vuelve${dentro.length > 1 ? 'n' : ''} al campo.`);
}
function terminarSesion(n, d) {
    if (d.esfera)
        n.miembros = n.miembros.filter(m => m.id !== d.esfera);
    // Sin nadie dentro, los monstruos que se desvanecen se van con la sesión.
    if (d.reglas.monstruos?.desaparecen && !dentroDe(n, d).length)
        n.miembros = n.miembros.filter(m => m.generado_dimension !== d.id || m.id === n.actual);
    delete d.esfera;
    delete d.turnos_restantes;
}
function reconciliarDimensiones(n) {
    for (const d of n.dimensiones || []) {
        n.miembros = n.miembros.filter(m => !(m.generado_dimension === d.id && m.vida <= 0 && m.id !== n.actual));
        const dueno = n.miembros.find(x => x.id === d.dueno), dentro = dentroDe(n, d);
        if (d.esfera) {
            const esfera = n.miembros.find(m => m.id === d.esfera);
            if (!esfera || esfera.vida <= 0) {
                vaciarDimension(n, d, 'la esfera se rompe');
                continue;
            }
        }
        if (dueno && dentro.length && !combatienteActivo(dueno)) {
            vaciarDimension(n, d, `${dueno.nombre} ya no puede sostenerla`);
            continue;
        }
        if (!dentro.length && (d.esfera || d.turnos_restantes !== undefined || n.miembros.some(m => m.generado_dimension === d.id)))
            terminarSesion(n, d);
    }
}
function finTurnoDimension(n, a) {
    const d = dimensionDe(n, a);
    if (d && a.vida > 0 && !a.esfera_de) {
        const r = d.reglas, cura = r.curacion;
        if (cura && (cura.a === 'todos' || cura.a === 'dueno' && a.id === d.dueno || cura.a === 'aliados' && a.bando === d.dueno_bando) && a.vida < maxVida(a)) {
            const antes = a.vida;
            curarCombatiente(a, cura.cantidad);
            log(n, `${d.nombre} cura a ${a.nombre}: ${antes} → ${a.vida}.`);
        }
        if (r.oxigeno && !a.generado_dimension && (r.oxigeno.afecta === 'todos' || a.id !== d.dueno)) {
            const o = (d.oxigeno[a.id] ?? r.oxigeno.turnos) - 1;
            d.oxigeno[a.id] = o;
            if (o < 0) {
                a.vida = Math.max(0, a.vida - r.oxigeno.dano);
                log(n, `${a.nombre} se asfixia en ${d.nombre}: ${r.oxigeno.dano} de daño.`);
            }
            else
                log(n, `${a.nombre}: ${o} turno${o === 1 ? '' : 's'} de oxígeno en ${d.nombre}.`);
        }
    }
    for (const x of n.dimensiones || [])
        if (x.dueno === a.id && x.turnos_restantes !== undefined) {
            x.turnos_restantes--;
            if (x.turnos_restantes <= 0)
                vaciarDimension(n, x, 'se acaba el tiempo');
        }
}
function oleadasDimension(n, rng) {
    for (const d of n.dimensiones || []) {
        const m = d.reglas.monstruos;
        if (!m || !dentroDe(n, d).length || n.ronda - (d.ronda_oleada ?? 0) < m.cada_rondas)
            continue;
        if (n.miembros.filter(x => x.generado_dimension === d.id && x.vida > 0).length >= m.maximo)
            continue;
        d.ronda_oleada = n.ronda;
        const ficha = m.fichas[Math.floor(rng(m.fichas.length)) - 1] || m.fichas[0], pos = posicionesTablero(n);
        const bando = m.bando === 'dueno' ? d.dueno_bando : d.dueno_bando === 'jugador' ? 'enemigo' : 'jugador';
        const temporal = { ...n, fase: 'preparacion', miembros: n.miembros.map(x => ({ ...x, posicion: pos[x.id] })) };
        const r = agregar(temporal, { ...ficha, id: crypto.randomUUID(), configuracion: ficha.configuracion }, bando, rng);
        const nuevo = r.miembros[r.miembros.length - 1];
        nuevo.en_dimension = d.id;
        nuevo.generado_dimension = d.id;
        nuevo.posicion = { x: Math.floor(rng(d.mapa.columnas)) - 1, y: Math.floor(rng(d.mapa.filas)) - 1 };
        n.miembros.push(nuevo);
        n.registro = r.registro;
        sincronizarPosiciones(n);
        log(n, `${d.nombre}: aparece ${nuevo.nombre}.`);
    }
}
/** Al acabar el encuentro: las dimensiones con tiempo u oxígeno expulsan a todos; las persistentes conservan
 *  a los cautivos del bando contrario (no a los personajes de jugador). */
function cerrarDimensiones(n) {
    for (const d of n.dimensiones || []) {
        const persistente = esPersistente(d.reglas);
        for (const m of dentroDe(n, d))
            if (!persistente || m.personaje_id || m.bando === d.dueno_bando)
                sacarDeDimension(n, d, m);
        if (d.reglas.monstruos?.desaparecen !== false)
            n.miembros = n.miembros.filter(m => m.generado_dimension !== d.id);
        terminarSesion(n, d);
    }
}
function dimensionPropia(n, a, id) {
    const d = (n.dimensiones || []).find(x => x.dueno === a.id && (!id || x.id === id));
    if (!d)
        throw Error('No tienes una dimensión de bolsillo en este encuentro.');
    return d;
}
function usarDimension(n, a, t, e, rng) {
    const cfg = e.dimension, modo = cfg.modo;
    if (modo === 'salir') {
        const d = dimensionDe(n, a);
        if (!d)
            throw Error('No estás dentro de ninguna dimensión.');
        if (d.dueno !== a.id)
            throw Error('Solo el dueño puede salir por su cuenta.');
        sacarDeDimension(n, d, a);
        log(n, `${a.nombre} sale de ${d.nombre}.`);
        return;
    }
    const d = dimensionPropia(n, a, cfg.dimension_id);
    if (modo === 'entrar') {
        if (a.en_dimension === d.id)
            throw Error('Ya estás dentro.');
        meterEnDimension(n, d, a, rng);
        log(n, `${a.nombre} entra en ${d.nombre}.`);
        return;
    }
    if (modo === 'expulsar') {
        const fuera = t && t.id !== a.id ? [t] : dentroDe(n, d).filter(m => m.id !== a.id);
        if (!fuera.length || fuera.some(m => m.en_dimension !== d.id))
            throw Error('No hay nadie a quien expulsar.');
        for (const m of fuera)
            sacarDeDimension(n, d, m);
        log(n, `${a.nombre} expulsa de ${d.nombre} a ${fuera.map(m => m.nombre).join(', ')}.`);
        if (!dentroDe(n, d).length)
            terminarSesion(n, d);
        return;
    }
    // absorber
    const ent = d.reglas.entrada;
    if (!t || t.id === a.id)
        throw Error('Elige a quién absorber.');
    if (!ent.arrastrar || ent.quien === 'solo_dueno')
        throw Error(`${d.nombre} solo admite a su dueño.`);
    if (ent.quien === 'dueno_y_aliados' && t.bando !== a.bando)
        throw Error(`${d.nombre} solo admite aliados.`);
    if (t.en_dimension || !mismoTablero(a, t) && !(a.en_dimension === d.id && !t.en_dimension))
        throw Error(`${t.nombre} no está a tu alcance.`);
    if (t.esfera_de || t.neutral)
        throw Error('No se puede absorber eso.');
    const pos = posicionesTablero(n), desde = a.en_dimension ? d.entradas[a.id] : pos[a.id];
    if (e.tablero && desde && pos[t.id] && distanciaAtaque(a, desde, t, pos[t.id]) > e.tablero.alcance)
        throw Error(`${t.nombre} está fuera del alcance.`);
    if (dentroDe(n, d).filter(m => m.id !== d.dueno).length >= ent.capacidad)
        throw Error(`${d.nombre} está llena.`);
    if (t.bando !== a.bando && ent.salvacion && salvacion(n, t, ent.salvacion.cd, ent.salvacion.atributo, rng)) {
        log(n, `${t.nombre} resiste ser absorbido por ${d.nombre}.`);
        return;
    }
    meterEnDimension(n, d, t, rng);
    log(n, `${a.nombre} absorbe a ${t.nombre} en ${d.nombre}.`);
}
/** El GM añade una dimensión al encuentro (en preparación), con lo que se quedó dentro la última vez. */
export function prepararDimension(c, def, dueno, contenido = { prisioneros: [], objetos: [] }, rng = dadoSeguro) {
    if (c.fase !== 'preparacion')
        throw Error('Añade las dimensiones antes de iniciar el encuentro.');
    const fallo = validarDimension(def);
    if (fallo)
        throw Error(fallo);
    if ((c.dimensiones || []).some(d => d.id === def.id))
        throw Error('Esa dimensión ya está en el encuentro.');
    let n = copia(c);
    n.dimensiones = [...(n.dimensiones || []), { id: def.id, nombre: def.nombre, dueno: dueno.id, dueno_bando: dueno.bando, ...(dueno.personaje_id ? { dueno_personaje: dueno.personaje_id } : {}), mapa: copia(def.mapa), reglas: copia(def.reglas), oxigeno: {}, entradas: {}, objetos: copia(contenido.objetos || []) }];
    for (const p of contenido.prisioneros || []) {
        if (n.miembros.some(m => m.id === p.id))
            continue;
        n = agregar(n, { ...p, configuracion: p.configuracion }, p.bando || (dueno.bando === 'jugador' ? 'enemigo' : 'jugador'), rng);
        const m = n.miembros[n.miembros.length - 1];
        m.en_dimension = def.id;
        m.posicion = undefined;
    }
    sincronizarPosiciones(n);
    log(n, `${def.nombre} se une al encuentro${contenido.prisioneros?.length ? ` con ${contenido.prisioneros.length} cautivo${contenido.prisioneros.length > 1 ? 's' : ''} dentro` : ''}.`);
    return n;
}
export function quitarDimension(c, id) {
    if (c.fase !== 'preparacion')
        throw Error('Solo en preparación.');
    const n = copia(c);
    n.dimensiones = (n.dimensiones || []).filter(d => d.id !== id);
    n.miembros = n.miembros.filter(m => m.en_dimension !== id);
    return n;
}
/** Lo que se guarda de la dimensión al terminar: cautivos y objetos. */
export function contenidoDimension(c, id) {
    const d = c.dimensiones?.find(x => x.id === id);
    if (!d)
        return { prisioneros: [], objetos: [] };
    const prisioneros = c.miembros.filter(m => m.en_dimension === id && !m.generado_dimension && !m.personaje_id && m.situacion !== 'muerto' && m.vida > 0).map(m => ({ id: m.id, bando: m.bando, forja_id: m.forja_id, nombre: m.nombre, nivel: m.nivel, stats: m.stats, configuracion: m.configuracion, vida_actual: m.vida, ph_actual: m.ph, fatiga_actual: m.fatiga }));
    return { prisioneros, objetos: d.objetos || [] };
}
/** El GM mueve a alguien dentro o fuera de una dimensión a mano (narrativa). */
export function moverADimension(c, miembroId, dimensionId, rng = dadoSeguro) {
    return registrar(c, () => {
        const n = copia(c), m = n.miembros.find(x => x.id === miembroId);
        if (!m)
            throw Error('Participante no encontrado.');
        if (dimensionId) {
            const d = n.dimensiones?.find(x => x.id === dimensionId);
            if (!d)
                throw Error('Dimensión no encontrada.');
            if (m.en_dimension === d.id)
                return n;
            if (m.en_dimension)
                sacarDeDimension(n, dimensionDe(n, m), m);
            meterEnDimension(n, d, m, rng);
            log(n, `El GM lleva a ${m.nombre} a ${d.nombre}.`);
        }
        else {
            const d = dimensionDe(n, m);
            if (!d)
                return n;
            sacarDeDimension(n, d, m);
            log(n, `El GM saca a ${m.nombre} de ${d.nombre}.`);
        }
        return n;
    }, rng);
}
