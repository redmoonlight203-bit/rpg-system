import type {Fuente} from './combate';

export const EVENTOS_NIVEL = {
  uso: 'Usar la creación',
  reaccion: 'Activar una reacción de la creación',
  proteger: 'La creación reduce daño al portador',
  activar_regla: 'Se activa una regla de la creación',
  recibir_dano: 'El portador recibe daño',
  sobrevivir_impacto: 'Sobrevive a un impacto con 25 % de vida o menos',
  matar: 'El portador derrota a un enemigo',
  fin_combate: 'El portador termina el encuentro',
} as const;
export type EventoNivel = keyof typeof EVENTOS_NIVEL;

export type DesbloqueosNivel = {
  acciones?: string[];
  habilidades?: string[];
  pasivas?: string[];
  ensena?: string[];
  stats?: Record<string, number>;
};
export type RamaNivel = DesbloqueosNivel & {id: string; nombre: string};
export type NivelCreacion = DesbloqueosNivel & {
  nivel: number;
  meta?: number;
  evoluciones?: RamaNivel[];
};
export type PremioNivel = {evento:EventoNivel;puntos:number;maximo:number;nivel_minimo?:number};
export type NivelesCreacion = {evento?: EventoNivel; niveles: NivelCreacion[];
  inicial?:0|1;visible_desde?:number;eventos?:PremioNivel[];tope_encuentro?:number};
export type AvanceCreacion = {
  puntos: number;
  ganados?: number;
  premios?: Partial<Record<EventoNivel,number>>;
  elecciones?: Record<string, string>;
};
export type FuenteNivel = Fuente & {id: string; tipo_creacion: string; niveles_creacion?: NivelesCreacion | null};
export type ProgresionCombate = {
  catalogo: Record<string, FuenteNivel>;
  copias: Record<string, string>;
  avance?: Record<string, AvanceCreacion>;
};
export const CAMPOS_VINCULOS = ['habilidades', 'pasivas', 'ensena'] as const;

export function resolverNiveles(config: NivelesCreacion, avance?: AvanceCreacion, nivelFijo?: number) {
  let nivel: number = config.inicial ?? 1;
  let pendiente: NivelCreacion | undefined;
  const desbloqueos: DesbloqueosNivel[] = [];
  const accionesConfiguradas = new Set<string>();
  for (const fila of config.niveles) {
    for (const tramo of [fila, ...fila.evoluciones || []])
      for (const id of tramo.acciones || []) accionesConfiguradas.add(id);
    const disponible = nivelFijo !== undefined ? nivelFijo >= fila.nivel : (avance?.puntos || 0) >= (fila.meta || 0);
    if (!disponible || pendiente) continue;
    nivel = fila.nivel;
    desbloqueos.push(fila);
    if (fila.evoluciones?.length) {
      const rama = fila.evoluciones.find(r => r.id === avance?.elecciones?.[fila.nivel]);
      if (rama) desbloqueos.push(rama);
      else pendiente = fila;
    }
  }
  const acciones = new Set(desbloqueos.flatMap(d => d.acciones || []));
  const stats: Record<string, number> = {};
  for (const d of desbloqueos)
    for (const [clave, valor] of Object.entries(d.stats || {})) stats[clave] = (stats[clave] || 0) + valor;
  return {nivel: nivelFijo ?? nivel, pendiente, acciones, accionesConfiguradas, stats,
    habilidades: [...new Set(desbloqueos.flatMap(d => [...d.habilidades || [], ...d.ensena || []]))],
    pasivas: [...new Set(desbloqueos.flatMap(d => d.pasivas || []))],
    ensena: [...new Set(desbloqueos.flatMap(d => d.ensena || []))],
    siguiente: config.niveles.find(f => f.nivel > nivel)?.meta};
}

export function validarNiveles(config: NivelesCreacion, opciones: {
  monstruo: boolean;
  maximo: number;
  acciones: string[];
  catalogo: {id: string; tipo_creacion?: string; ligado_al_alma?: boolean; personal_de?: string | null}[];
  id?: string;
}): string | null {
  const {monstruo, maximo, acciones, catalogo, id} = opciones;
  if (!monstruo && (!config.evento || !(config.evento in EVENTOS_NIVEL))) return 'Elige el evento que da progreso.';
  if (!Array.isArray(config.niveles) || !config.niveles.length || config.niveles.length > 30) return 'Configura de 1 a 30 niveles.';
  const inicial=config.inicial??1;
  if(![0,1].includes(inicial)||monstruo&&inicial!==1)return 'El nivel inicial debe ser 0 o 1.';
  const entero=(v:number,min:number,max:number)=>Number.isInteger(v)&&v>=min&&v<=max;
  if(config.visible_desde!==undefined&&!entero(config.visible_desde,inicial,maximo))return 'Nivel de revelación inválido.';
  if(config.tope_encuentro!==undefined&&!entero(config.tope_encuentro,1,1000))return 'Tope por encuentro inválido.';
  if(config.eventos&&(!Array.isArray(config.eventos)||!config.eventos.length||config.eventos.length>8||
    new Set(config.eventos.map(e=>e.evento)).size!==config.eventos.length||
    config.eventos.some(e=>!(e.evento in EVENTOS_NIVEL)||!entero(e.puntos,1,100)||!entero(e.maximo,1,1000)||
      e.nivel_minimo!==undefined&&!entero(e.nivel_minimo,inicial,maximo))))return 'Revisa los eventos de progreso y sus topes.';
  let previo = inicial-1;
  let meta = -1;
  for (const fila of config.niveles) {
    if (!Number.isInteger(fila.nivel) || fila.nivel <= previo || fila.nivel > maximo || (previo === inicial-1 && fila.nivel !== inicial))
      return `Los niveles empiezan en ${inicial} y deben aumentar sin superar el máximo.`;
    previo = fila.nivel;
    if (!monstruo) {
      if (!Number.isInteger(fila.meta) || (fila.nivel === inicial ? fila.meta !== 0 : fila.meta! <= meta) || fila.meta! > 100000)
        return 'Las metas son acumuladas. Deben empezar en 0 y aumentar hasta 100 000.';
      meta = fila.meta!;
    }
    const ramas = fila.evoluciones || [];
    if ((monstruo && ramas.length) || ramas.length > 6 || new Set(ramas.map(r => r.id)).size !== ramas.length ||
        ramas.some(r => !r.id || !r.nombre.trim() || r.nombre.length > 100))
      return 'Revisa los nombres de las evoluciones de cada nivel.';
    for (const tramo of [fila, ...ramas]) {
      if (tramo.acciones?.some(a => !acciones.includes(a))) return 'Selecciona acciones disponibles de esta creación.';
      for (const campo of CAMPOS_VINCULOS) {
        const ids = tramo[campo] || [];
        const tipo = campo === 'pasivas' ? 'pasiva' : 'habilidad';
        if (ids.length > 20 || new Set(ids).size !== ids.length || ids.some(ref => ref === id || !catalogo.some(f =>
          f.id === ref && f.tipo_creacion === tipo && !f.ligado_al_alma && !f.personal_de)))
          return 'Selecciona hasta 20 creaciones disponibles por desbloqueo.';
      }
      if (Object.entries(tramo.stats || {}).some(([k, v]) =>
        !/^[a-z_][a-z0-9_]{0,63}$/.test(k) || ['nivel', 'exp_total', 'experiencia'].includes(k) || !Number.isFinite(v) || Math.abs(v) > 1000))
        return 'Revisa los bonos de nivel. Cada bono debe estar entre −1000 y 1000.';
    }
  }
  return null;
}

export function sortearNivel(min: number, max: number, rng: () => number = Math.random) {
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min) throw Error('El nivel máximo debe ser igual o mayor que el mínimo.');
  return min === max ? min : Math.min(max, min + Math.floor(rng() * (max - min + 1)));
}
