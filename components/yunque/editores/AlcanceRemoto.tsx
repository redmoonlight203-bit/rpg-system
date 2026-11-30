'use client';
// Orígenes de área ligados a una manifestación: centrada en el objeto separado, en el corredor entre portador y
// objeto, o en casillas alternas desde ambos emisores (tablero de ajedrez). Vista previa en una rejilla pequeña.
import type {AlcanceHabilidad,Efecto} from '../../../lib/creacion';
import {areaDesde,validarTactica} from '../../../lib/combate';
import {casillasCorredor,filtrarParidad,opuesta,claveCasilla,type Paridad} from '../../../lib/manifestacion';
import {Fichas,Interruptor,Rueda,type Opcion} from '../Controles';

type OrigenRemoto='manifestacion'|'corredor'|'dos_emisores';
export const ORIGENES_REMOTOS:Opcion<OrigenRemoto|'normal'>[]=[
 {valor:'normal',nombre:'Desde el lanzador',icono:'humano',ayuda:'Dibujo normal en el tablero'},
 {valor:'manifestacion',nombre:'Desde el objeto separado',icono:'ala',ayuda:'El área se centra en la manifestación'},
 {valor:'corredor',nombre:'Corredor entre ambos',icono:'rayo',ayuda:'Las casillas entre portador y objeto, con anchura'},
 {valor:'dos_emisores',nombre:'Dos emisores alternos',icono:'yugen',ayuda:'Cada uno afecta casillas de un color, como un tablero de ajedrez'},
];
const FORMAS:Opcion<'cuadrado'|'circulo'|'cruz'>[]=[{valor:'cuadrado',nombre:'Cuadrado'},{valor:'circulo',nombre:'Círculo'},{valor:'cruz',nombre:'Cruz'}];
const AFECTA:Opcion<AlcanceHabilidad['afecta']>[]=[{valor:'enemigos',nombre:'Enemigos',icono:'espada'},{valor:'aliados',nombre:'Aliados',icono:'escudo'},{valor:'todos',nombre:'Todos',icono:'yugen'}];
export const esOrigenRemoto=(t?:AlcanceHabilidad)=>['manifestacion','corredor','dos_emisores'].includes(t?.origen_area||'');
export function tableroRemoto(origen:OrigenRemoto,t?:AlcanceHabilidad):AlcanceHabilidad{
 const forma=t&&['cuadrado','circulo','cruz'].includes(t.forma)?t.forma:'cuadrado';
 return {alcance:0,forma,tamano:Math.max(1,t?.tamano||3),afecta:t?.afecta==='yo'?'enemigos':t?.afecta||'enemigos',color:t?.color,origen_area:origen,
  ...(origen==='corredor'?{ancho_corredor:t?.ancho_corredor??1}:{}),...(origen==='dos_emisores'?{paridad:t?.paridad??{portador:'blancas',referencia:'tablero'}}:{})};
}

/** Vista previa: portador a la izquierda, objeto separado a la derecha. */
function Previa({t}:{t:AlcanceHabilidad}){
 const dim={columnas:13,filas:7},p={x:2,y:3},m={x:9,y:3};
 const forma={...t,origen_area:'objetivo' as const};
 const celdas=new Map<string,'a'|'b'>();
 if(t.origen_area==='manifestacion')for(const q of areaDesde(m,m,forma,dim))celdas.set(claveCasilla(q),'b');
 if(t.origen_area==='corredor')for(const q of casillasCorredor(p,m,t.ancho_corredor??1,dim))celdas.set(claveCasilla(q),'b');
 if(t.origen_area==='dos_emisores'&&t.paridad){
  const par=t.paridad;
  for(const q of filtrarParidad(areaDesde(p,p,forma,dim),par.portador,par.referencia,p))if(par.incluye_emisor||claveCasilla(q)!==claveCasilla(p))celdas.set(claveCasilla(q),'a');
  for(const q of filtrarParidad(areaDesde(m,m,forma,dim),opuesta(par.portador),par.referencia,m))if(par.incluye_emisor||claveCasilla(q)!==claveCasilla(m))celdas.set(claveCasilla(q),celdas.has(claveCasilla(q))?'a':'b');
 }
 return <div className="yq-remoto-previa" role="img" aria-label="Vista previa: el portador a la izquierda y el objeto separado a la derecha"
  style={{display:'grid',gridTemplateColumns:`repeat(${dim.columnas},1fr)`,gap:2,maxWidth:360}}>
  {Array.from({length:dim.filas*dim.columnas},(_,i)=>{const x=i%dim.columnas,y=Math.floor(i/dim.columnas),k=`${x},${y}`,tipo=celdas.get(k);
   const ficha=x===p.x&&y===p.y?'♟':x===m.x&&y===m.y?'☂':'';
   return <span key={k} style={{aspectRatio:'1',display:'grid',placeItems:'center',fontSize:11,borderRadius:2,
    background:tipo==='a'?'rgba(170,110,255,.55)':tipo==='b'?'rgba(120,170,255,.5)':'rgba(255,255,255,.06)'}}>{ficha}</span>;})}
 </div>;
}

export default function AlcanceRemoto({efecto:e,onChange}:{efecto:Efecto;onChange:(p:Partial<Efecto>)=>void}){
 const t=e.tablero!;
 const fijar=(p:Partial<AlcanceHabilidad>)=>onChange({tablero:{...t,...p}});
 const error=validarTactica(e);
 const par=t.paridad;
 return <div className="yq-editor yq-alc">
  <Fichas etiqueta="Origen del área" opciones={ORIGENES_REMOTOS} valor={t.origen_area as OrigenRemoto} onChange={o=>onChange({tablero:o==='normal'?{alcance:1,forma:'individual',tamano:0,afecta:t.afecta}:tableroRemoto(o,t)})}/>
  <p className="yq-nota">Necesita el objeto separado (módulo «Manifestación»). Ni el portador ni su objeto reciben el daño de esta área.</p>
  {t.origen_area!=='corredor'&&<div className="yq-alc-medidas">
   <Fichas etiqueta="Forma" opciones={FORMAS} valor={t.forma as 'cuadrado'|'circulo'|'cruz'} onChange={forma=>fijar({forma})}/>
   <label className="yq-campo"><span>{t.forma==='cuadrado'?'Lado':'Radio'}</span><Rueda nombre="tamano" etiqueta="Tamaño del área" valor={t.tamano} min={1} max={12} onChange={tamano=>fijar({tamano:Math.round(tamano)})}/></label>
  </div>}
  {t.origen_area==='corredor'&&<label className="yq-campo"><span>Casillas a cada lado</span><Rueda nombre="ancho" etiqueta="Anchura del corredor" valor={t.ancho_corredor??1} min={0} max={6} onChange={v=>fijar({ancho_corredor:Math.round(v)})}/></label>}
  {t.origen_area==='dos_emisores'&&par&&<>
   <Fichas etiqueta="El portador afecta las casillas" opciones={[{valor:'blancas',nombre:'Blancas'},{valor:'negras',nombre:'Negras'}] as Opcion<Paridad>[]} valor={par.portador} onChange={portador=>fijar({paridad:{...par,portador}})}/>
   <Fichas etiqueta="Colores fijados" opciones={[{valor:'tablero',nombre:'Al tablero',ayuda:'Blancas y negras son siempre complementarias'},{valor:'emisor',nombre:'A cada emisor',ayuda:'La casilla de cada emisor cuenta como blanca'}]} valor={par.referencia} onChange={referencia=>fijar({paridad:{...par,referencia}})}/>
   <Interruptor etiqueta="Incluye la casilla de cada emisor" valor={!!par.incluye_emisor} onChange={v=>fijar({paridad:{...par,incluye_emisor:v||undefined}})}/>
  </>}
  <Fichas etiqueta="A quién afecta" opciones={AFECTA} valor={t.afecta} onChange={afecta=>fijar({afecta})} columnas={3}/>
  <Previa t={t}/>
  {error&&<p className="yq-alc-error" role="alert">{error}</p>}
 </div>;
}
