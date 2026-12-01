'use client';
// Editor del módulo «Zona» del Yunque: el área de la acción queda en el tablero (nube, niebla, campo…).
// Se configura sin programar: duración, mantenimiento, bonos dentro por bando y qué pasa al disiparse.
// El motor solo conoce la primitiva (lib/zonas.ts); la Nebulización es una combinación de estos campos.
import {BotonAnimacionRegla} from './BotonesAnimacion';
import {Fichas,Interruptor,Rueda,Texto,type Opcion} from '../Controles';
import {ATRIBUTOS_ZONA,NOMBRE_ATRIBUTO_ZONA,COLORES_ZONA,ASPECTOS_ZONA,type AspectoZona,describirZona,validarZona,type ColorZona,type DefinicionZona,type DisipacionZona} from '../../../lib/zonas';
import {CATALOGO_ESTADOS,definicionBase} from '../../../lib/estados';
import './editor-zona.css';

const NOMBRE_COLOR:Record<ColorZona,string>={azul:'Azul',gris:'Gris',blanco:'Blanco',violeta:'Violeta',dorado:'Dorado',rojo:'Rojo',verde:'Verde'};
const COLORES:Opcion<ColorZona>[]=COLORES_ZONA.map(c=>({valor:c,nombre:NOMBRE_COLOR[c]}));
const NOMBRE_ASPECTO:Record<AspectoZona,[string,string,string]>={nube:['Nube','agua','Masa con volumen que deriva'],tormenta:['Tormenta','rayo','Nube oscura con relámpagos'],niebla:['Niebla','ojo','Bancos bajos y alargados'],campo:['Campo','escudo','Cúpula de energía'],llamas:['Llamas','fuego','Fuego bajo con un borde violeta']};
const ASPECTOS:Opcion<AspectoZona>[]=ASPECTOS_ZONA.map(a=>({valor:a,nombre:NOMBRE_ASPECTO[a][0],icono:NOMBRE_ASPECTO[a][1],ayuda:NOMBRE_ASPECTO[a][2]}));
const AFECTA:Opcion<DisipacionZona['afecta']>[]=[{valor:'enemigos',nombre:'Enemigos',icono:'espada'},{valor:'aliados',nombre:'Aliados',icono:'escudo'},{valor:'todos',nombre:'Todos',icono:'yugen'}];
const clave=(t:string)=>t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').replace(/^(\d)/,'_$1').slice(0,40)||'zona';
const limpio=<T extends object>(o:T):T=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined&&!(typeof v==='object'&&v!==null&&!Array.isArray(v)&&!Object.keys(v).length))) as T;

function Bonos({titulo,valor,onChange}:{titulo:string;valor?:Record<string,number>;onChange:(v:Record<string,number>|undefined)=>void}){
 const b=valor||{};
 const set=(k:string,v:number)=>{const n={...b};if(v)n[k]=Math.max(-10,Math.min(10,Math.round(v)));else delete n[k];onChange(Object.keys(n).length?n:undefined);};
 return <fieldset className="yq-zona-bonos"><legend>{titulo}</legend>
  <div className="yq-zona-rejilla">{ATRIBUTOS_ZONA.map(k=><label key={k} className="yq-campo"><span>{NOMBRE_ATRIBUTO_ZONA[k]}</span><Rueda compacta nombre={`${titulo}-${k}`} etiqueta={NOMBRE_ATRIBUTO_ZONA[k]} valor={b[k]||0} min={-10} max={10} onChange={v=>set(k,v)}/></label>)}</div>
 </fieldset>;
}

export default function EditorZona({zona:z,onChange}:{zona:DefinicionZona;onChange:(z:DefinicionZona)=>void}){
 const set=(p:Partial<DefinicionZona>)=>onChange(limpio({...z,...p}) as DefinicionZona);
 const d=z.al_disiparse;
 const setD=(p:Partial<DisipacionZona>)=>set({al_disiparse:limpio({...d!,...p}) as DisipacionZona});
 const error=validarZona(z);
 const frase=(()=>{try{return describirZona(z,id=>definicionBase(id)?.nombre||id);}catch{return '';}})();
 return <div className="yq-editor yq-zona">
  <p className="yq-nota">El área de esta acción queda en el tablero. Quien esté dentro recibe los bonos de su bando mientras la zona dure.</p>
  <Texto etiqueta="Nombre de la zona" valor={z.nombre} max={60} onChange={nombre=>set({nombre,...(z.id==='zona'||z.id===clave(z.nombre)?{id:clave(nombre)}:{})})}/>
  <Texto etiqueta="Clave" valor={z.id} max={40} onChange={id=>set({id:clave(id)})} ayuda="Zonas con la misma clave no suman bonos. Úsala en «Requiere la zona» de otras acciones."/>
  <Fichas etiqueta="Aspecto en el tablero" opciones={ASPECTOS} valor={z.aspecto||'nube'} onChange={aspecto=>set({aspecto})} tono="oro"/>
  <Fichas etiqueta="Color en el tablero" opciones={COLORES} valor={z.color||'gris'} onChange={color=>set({color})} tono="arcano"/>
  <div className="yq-zona-pila">
   <label className="yq-campo"><span>{"Dura (turnos del creador)"}</span><Rueda nombre="duracion" etiqueta="Dura (turnos del creador)" valor={z.duracion} min={1} max={20} onChange={duracion=>set({duracion:Math.round(duracion)})}/></label>
   <label className="yq-campo"><span>{"PH por turno para mantenerla"}</span><Rueda nombre="mantenimiento" etiqueta="PH por turno para mantenerla" valor={z.mantenimiento_ph||0} min={0} max={20} onChange={v=>set({mantenimiento_ph:Math.round(v)||undefined})}/></label>
   <label className="yq-campo"><span>{"Máximo a la vez (0: sin límite)"}</span><Rueda nombre="maximo" etiqueta="Máximo a la vez (0: sin límite)" valor={z.max_activas||0} min={0} max={6} onChange={v=>set({max_activas:Math.round(v)||undefined})}/></label>
  </div>
  <Interruptor etiqueta="La acción solo crea la zona (no necesita objetivos ni les aplica su efecto)" valor={!!z.solo_zona} onChange={v=>set({solo_zona:v||undefined})}/>
  <Fichas etiqueta="Luz (con iluminación en el encuentro)" opciones={[{valor:'nada',nombre:'Sin efecto'},{valor:'ilumina',nombre:'Ilumina'},{valor:'oscuridad',nombre:'Oscuridad mágica'}]}
   valor={z.oscuridad?'oscuridad':z.ilumina!==undefined?'ilumina':'nada'} onChange={v=>set(v==='ilumina'?{ilumina:z.ilumina??2,oscuridad:undefined}:v==='oscuridad'?{oscuridad:true,ilumina:undefined}:{ilumina:undefined,oscuridad:undefined})} tono="oro"/>
  {z.ilumina!==undefined&&<label className="yq-campo"><span>{"Anillo de penumbra alrededor (casillas)"}</span><Rueda nombre="penumbra-zona" etiqueta="Anillo de penumbra alrededor" valor={z.ilumina} min={0} max={4} onChange={v=>set({ilumina:Math.round(v)})}/></label>}
  {z.oscuridad&&<p className="yq-nota">Dentro no funciona ninguna luz ni la visión en la oscuridad.</p>}
  <Bonos titulo="Dentro: aliados" valor={z.aliados} onChange={aliados=>set({aliados})}/>
  <Bonos titulo="Dentro: enemigos" valor={z.enemigos} onChange={enemigos=>set({enemigos})}/>
  <Interruptor etiqueta="Al disiparse aplica un estado a quien siga dentro" valor={!!d} onChange={v=>set({al_disiparse:v?{afecta:'enemigos',estado:'ciego',salvacion:{cd:12,atributo:'salvacion'}}:undefined})}/>
  {d&&<div className="space-y-3">
   <Fichas etiqueta="A quién afecta (nunca al creador)" opciones={AFECTA} valor={d.afecta} onChange={afecta=>setD({afecta})}/>
   <label className="yq-campo"><span>Estado del catálogo</span><select value={d.estado} onChange={ev=>setD({estado:ev.target.value})}>{CATALOGO_ESTADOS.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>
   <label className="yq-campo"><span>{"Turnos del estado (0 = los de su definición)"}</span><Rueda nombre="duracion-estado" etiqueta="Turnos del estado (0 = los de su definición)" valor={d.duracion||0} min={0} max={10} onChange={v=>setD({duracion:Math.round(v)||undefined})}/></label>
   <Interruptor etiqueta="Pueden evitarlo con una salvación" valor={!!d.salvacion} onChange={v=>setD({salvacion:v?{cd:12,atributo:'salvacion'}:undefined})}/>
   {d.salvacion&&<label className="yq-campo"><span>{"Dificultad"}</span><Rueda nombre="cd-zona" etiqueta="Dificultad" valor={d.salvacion.cd} min={1} max={40} onChange={cd=>setD({salvacion:{...d.salvacion!,cd:Math.round(cd)}})}/></label>}
  </div>}
  <BotonAnimacionRegla titulo={`Zona · ${z.nombre||'sin nombre'}`} texto="Animación al disiparse" momento="Al disiparse la zona"
   valor={z.animacion} onChange={animacion=>set({animacion})}/>
  {frase&&<p className="yq-frase" aria-live="polite">{frase}</p>}
  {error&&<p role="alert" className="yq-error">{error}</p>}
 </div>;
}
