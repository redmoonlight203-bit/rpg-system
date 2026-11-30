import {SLOTS} from './creacion';
import type {VarianteMonstruo} from './monstruos';
import type {Borrador, Creacion} from './yunque-borrador';
import type {Enlazable} from './yunque-vinculos';

export const esNodoFicha = (id: string) => id === 'ficha' || id.startsWith('ficha:');
export const idNodoVariante = (id: string) => `ficha:variante:${id}`;

export const varianteVacia = (): VarianteMonstruo => ({
  id: crypto.randomUUID(), nombre: 'Nueva variante', peso: 1, bonos: {}, habilidades: [], pasivas: [], equipamiento: {},
});

export function varianteDeNodo(b: Borrador, nodo: string) {
  if (!nodo.startsWith('ficha:variante:')) return undefined;
  return b.monstruo?.variantes.find(v => nodo === idNodoVariante(v.id) || nodo.startsWith(idNodoVariante(v.id) + ':'));
}

export function enlaceDeVariante(variante: VarianteMonstruo, nodo: string, item: Enlazable): Partial<VarianteMonstruo> | null {
  const destino = nodo.slice(idNodoVariante(variante.id).length);
  if (item.tipo === 'habilidad' || item.tipo === 'pasiva') {
    if (destino !== '' && destino !== ':poderes') return null;
    const grupo = item.tipo === 'habilidad' ? 'habilidades' : 'pasivas';
    const lista = variante[grupo];
    if (lista.length >= 20 && !lista.includes(item.id)) return null;
    return {[grupo]: [...new Set([...lista, item.id])]};
  }
  if (item.tipo !== 'objeto') return null;
  const slot = destino.startsWith(':pieza:') ? destino.slice(7) : null;
  if (!slot && destino !== '' && destino !== ':equipo') return null;
  const compatibles = SLOTS.filter(s => s.clave !== 'titulo' && s.tipos.includes(item.slot_tipo || ''));
  const espacio = slot ? compatibles.find(s => s.clave === slot) : compatibles.find(s => !variante.equipamiento[s.clave]);
  if (!espacio) return null;
  const actual = variante.equipamiento[espacio.clave];
  if (actual?.modo === 'generado') return null;
  const opciones = [...new Set([...actual?.opciones || [], item.id])];
  if (opciones.length > 100) return null;
  return {equipamiento: {...variante.equipamiento, [espacio.clave]: {...actual, modo: 'catalogo', opciones}}};
}

export type TextoVinculado = {clave: string; nombre: string; descripcion: string; tipo: 'Habilidad' | 'Pasiva'};

export function textosVinculados(b: Borrador, creaciones: Creacion[]): {nombre: string; entradas: TextoVinculado[]}[] {
  const porId = new Map(creaciones.map(c => [c.id, c]));
  const entradas = (habilidades: string[], pasivas: string[], prefijo = ''): TextoVinculado[] => {
    const tipo = (ids: string[], tipo: TextoVinculado['tipo']) => [...new Set(ids)].map(id => {
      const fuente = porId.get(id);
      return {clave: prefijo + id, nombre: fuente?.nombre || 'Creación no disponible', descripcion: fuente?.descripcion || '', tipo};
    });
    return [...tipo(habilidades, 'Habilidad'), ...tipo(pasivas, 'Pasiva')];
  };
  const niveles = b.niveles?.niveles.flatMap(n => [n, ...n.evoluciones || []]) || [];
  return [
    {nombre: 'Poderes enlazados', entradas: entradas(b.habilidades, b.pasivas)},
    {nombre: 'Desbloqueos por nivel', entradas: entradas(
      niveles.flatMap(n => [...n.habilidades || [], ...n.ensena || []]).filter(id => !b.habilidades.includes(id)),
      niveles.flatMap(n => n.pasivas || []).filter(id => !b.pasivas.includes(id)),
    )},
    ...(b.linea?.etapas||[]).map(e => ({nombre: e.nombre, entradas: entradas(
      [...e.habilidades, ...e.habilidades_naturales || [], ...e.magia || []], e.pasivas, `etapa:${e.id}:`,
    )})),
    ...(b.monstruo?.variantes||[]).map(v => ({nombre: v.nombre, entradas: entradas(v.habilidades, v.pasivas, `variante:${v.id}:`)})),
  ].filter(g => g.entradas.length);
}

export type DestinoPoder =
  | {tipo:'variante';id:string}
  | {tipo:'nivel';nivel:number;campo:'habilidades'|'pasivas'|'ensena';rama?:string}
  | {tipo:'etapa';id:string;campo:'habilidades'|'habilidades_naturales'|'magia'|'pasivas'|'transformaciones'};

export function nodoDeDestinoPoder(destino:DestinoPoder){
  if(destino.tipo==='nivel')return 'ficha:niveles';
  if(destino.tipo==='etapa')return 'ficha:legado';
  return idNodoVariante(destino.id)+':poderes';
}

export function asignarPoderCreado(b:Borrador,tipo:'habilidad'|'pasiva',id:string,destino?:DestinoPoder):Borrador {
  const campo=tipo==='habilidad'?'habilidades':'pasivas';
  const agregar=(ids:string[]|undefined)=>[...new Set([...ids||[],id])];
  if(!destino)return {...b,[campo]:agregar(b[campo])};
  if(destino.tipo==='variante'&&b.monstruo)return {...b,monstruo:{...b.monstruo,
    variantes:b.monstruo.variantes.map(v=>v.id===destino.id?{...v,[campo]:agregar(v[campo])}:v),
  }};
  if(destino.tipo==='etapa'&&b.linea)return {...b,linea:{...b.linea,
    etapas:b.linea.etapas.map(e=>e.id===destino.id?{...e,[destino.campo]:agregar(e[destino.campo])}:e),
  }};
  if(destino.tipo==='nivel'&&b.niveles){
    const {campo,nivel,rama}=destino;
    return {...b,niveles:{...b.niveles,niveles:b.niveles.niveles.map(n=>{
      if(n.nivel!==nivel)return n;
      if(rama===undefined)return {...n,[campo]:agregar(n[campo])};
      return {...n,evoluciones:n.evoluciones?.map(r=>r.id===rama?{...r,[campo]:agregar(r[campo])}:r)};
    })}};
  }
  return b;
}
