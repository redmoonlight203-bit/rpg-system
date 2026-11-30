'use client';
// Nodo «Alcance» del Yunque: todo se decide sobre la cuadrícula, sin desplegables.
//  · Pintar casillas = el área. Empezar sobre una casilla pintada borra.
//  · Arrastrar la ficha ♟ = el lanzador se mueve (dash, salto, teletransporte). Si recorre lo pintado, golpea a su paso.
//  · Arrastrar el asa ✥ del dibujo = lanzarlo a distancia (la distancia del arrastre es el alcance).
//  · Herramienta flecha: arrastrar desde lo pintado hacia fuera empuja; hacia dentro atrae.
import {useMemo,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import type {AlcanceHabilidad,Efecto} from '../../../lib/creacion';
import {areaDesde,validarTactica} from '../../../lib/combate';
import {trazoPatron,patronEnV} from '../../../lib/patron-area';
import {RADIO_TABLERO,alcanceDesdeVista,fraseAlcance,chebyshev,clave,franjaRecorrido,manhattan,moverDibujo,soltarLanzador,vistaDesdeAlcance,type Celda,type TipoMovimiento,type VistaAlcance} from '../../../lib/tablero-alcance';
import {Fichas,Interruptor,Rueda,type Opcion} from '../Controles';
import AlcanceRemoto,{ORIGENES_REMOTOS,esOrigenRemoto,tableroRemoto} from './AlcanceRemoto';

const R=RADIO_TABLERO,LADO=R*2+1;
const CELDAS=Array.from({length:LADO*LADO},(_,i)=>({x:i%LADO-R,y:Math.floor(i/LADO)-R}));
const AFECTA:Opcion<AlcanceHabilidad['afecta']>[]=[
 {valor:'enemigos',nombre:'Enemigos',icono:'espada',ayuda:'Solo a los enemigos del área'},
 {valor:'aliados',nombre:'Aliados',icono:'escudo',ayuda:'Aliados del área, incluido el lanzador'},
 {valor:'todos',nombre:'Todos',icono:'fuego',ayuda:'Fuego amigo: a cualquiera dentro del área'},
 {valor:'yo',nombre:'Solo yo',icono:'ojo',ayuda:'Solo el lanzador'},
];
const COLORES:NonNullable<AlcanceHabilidad['color']>[]=['azul','rojo','verde','dorado','violeta'];
const MOVIMIENTOS:{tipo:TipoMovimiento;nombre:string;ayuda:string}[]=[
 {tipo:'dash',nombre:'Dash',ayuda:'Avanza por casillas libres'},
 {tipo:'salto',nombre:'Salto',ayuda:'Pasa por encima de criaturas, no de muros'},
 {tipo:'teletransporte',nombre:'Teleport',ayuda:'Aparece en otra casilla libre'},
];
type Sello='circulo'|'cuadrado'|'linea'|'cono'|'cruz'|'v';
const SELLOS:{id:Sello;signo:string;nombre:string}[]=[
 {id:'circulo',signo:'◉',nombre:'Círculo'},{id:'cuadrado',signo:'▦',nombre:'Cuadrado'},{id:'cruz',signo:'✚',nombre:'Cruz'},
 {id:'linea',signo:'━',nombre:'Línea'},{id:'cono',signo:'◀',nombre:'Cono'},{id:'v',signo:'V',nombre:'Uve'},
];
type Gesto=
 |{tipo:'pintar';id:number;borrar:boolean;casillas:Map<string,Celda>;ultimo:Celda}
 |{tipo:'lanzador'|'dibujo'|'flecha';id:number;inicio:Celda;actual:Celda};

const iguales=(a:Celda|null|undefined,b:Celda|null|undefined)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
const centroide=(cs:Celda[])=>{
 if(!cs.length)return null;
 const mx=cs.reduce((s,c)=>s+c.x,0)/cs.length,my=cs.reduce((s,c)=>s+c.y,0)/cs.length;
 return [...cs].sort((a,b)=>Math.hypot(a.x-mx,a.y-my)-Math.hypot(b.x-mx,b.y-my))[0];
};

function sello(id:Sello,tamano:number,ancla:Celda,desdeLanzador:boolean):Celda[]{
 if(id==='v')return patronEnV().slice(0,1+2*Math.min(tamano+1,6)).map(c=>({x:c.x+ancla.x,y:c.y+ancla.y}));
 const abs=(c:Celda)=>({x:c.x+R,y:c.y+R});
 const forma=id as AlcanceHabilidad['forma'];
 const t:AlcanceHabilidad={alcance:0,forma,tamano:forma==='cuadrado'?tamano*2+1:tamano+(forma==='linea'||forma==='cono'?2:0),afecta:'enemigos'};
 const origen=desdeLanzador&&(forma==='linea'||forma==='cono')?ancla:ancla;
 const centro=forma==='linea'||forma==='cono'?{x:ancla.x+1,y:ancla.y}:ancla;
 return areaDesde(abs(origen),abs(centro),t,{columnas:LADO,filas:LADO}).map(c=>({x:c.x-R,y:c.y-R}));
}

export default function TableroAlcance({efecto:e,onChange}:{efecto:Efecto;onChange:(p:Partial<Efecto>)=>void}){
 const t=e.tablero;
 const soloDesplazamiento=e.efecto==='desplazamiento'||!!e.portal;
 const puedeMover=e.efecto==='dano'||soloDesplazamiento;
 const vista=useMemo(()=>vistaDesdeAlcance(t,soloDesplazamiento),[t,soloDesplazamiento]);
 const [borrador,setBorrador]=useState<VistaAlcance|null>(null);
 const [gesto,setGesto]=useState<Gesto|null>(null);
 const [flecha,setFlecha]=useState(false);
 const [ultimoSello,setUltimoSello]=useState<{id:Sello;tamano:number}|null>(null);
 const [foco,setFoco]=useState('0,0');
 const botones=useRef(new Map<string,HTMLButtonElement>());
 const g=useRef<Gesto|null>(null);
 const v=borrador??vista;

 if(!t)return <div className="yq-editor"><button type="button" className="yq-boton" onClick={()=>onChange({tablero:{alcance:1,forma:'individual',tamano:0,afecta:'enemigos'}})}>Colocar en el tablero</button></div>;
 if(esOrigenRemoto(t))return <AlcanceRemoto efecto={e} onChange={onChange}/>;

 const guardar=(nv:VistaAlcance,extra:Partial<AlcanceHabilidad>={})=>{
  const tablero={...alcanceDesdeVista(nv,t,soloDesplazamiento),...extra};
  const pideSalvacion=tablero.derribo==='fallo_salvacion'||tablero.desplazamiento?.cuando==='fallo_salvacion';
  onChange({tablero,...(pideSalvacion&&!e.salvacion?{salvacion:{cd:12,atributo:'salvacion',exito:'mitad' as const}}:{})});
 };
 const fijar=(p:Partial<AlcanceHabilidad>)=>guardar(vista,p);

 // ── Vista previa del gesto en curso ──
 const pintadas=new Set(v.pintadas.map(clave));
 const previaLanzador=gesto?.tipo==='lanzador'&&!soloDesplazamiento?gesto.actual:null;
 const rutaPrevia=previaLanzador&&(previaLanzador.x||previaLanzador.y)?new Set(franjaRecorrido(previaLanzador).map(clave)):null;
 const destino=gesto?.tipo==='lanzador'?(iguales(gesto.actual,{x:0,y:0})?null:gesto.actual):v.destino;
 const ruta=new Set(v.destino&&v.modo==='paso'&&!rutaPrevia?franjaRecorrido(v.destino).map(clave):[]);
 const asa=!v.destino&&!soloDesplazamiento?(v.ancla??centroide(v.pintadas.filter(c=>c.x||c.y))??null):null;
 const rango=(c:Celda)=>!v.destino&&!soloDesplazamiento&&(v.ancla||!v.pintadas.length)&&manhattan(c)<=Math.max(v.alcance,0)&&(c.x||c.y);
 const flechaCasillas=gesto?.tipo==='flecha'?new Set(trazoPatron(gesto.inicio,gesto.actual).map(clave)):null;

 function celdaEn(ev:PointerEvent<HTMLDivElement>):Celda|null{
  const el=ev.currentTarget.ownerDocument.elementFromPoint(ev.clientX,ev.clientY)?.closest<HTMLElement>('[data-celda]');
  if(!el||!ev.currentTarget.contains(el))return null;
  const [x,y]=el.dataset.celda!.split(',').map(Number);return {x,y};
 }
 function empezar(ev:PointerEvent<HTMLDivElement>){
  if(ev.button!==0||!ev.isPrimary||g.current)return;
  const p=celdaEn(ev);if(!p)return;
  const id=ev.pointerId,sobreAsa=(ev.target as HTMLElement).closest('[data-asa]');
  let nuevo:Gesto|null=null;
  if(sobreAsa&&asa)nuevo={tipo:'dibujo',id,inicio:p,actual:p};
  else if(puedeMover&&(iguales(p,{x:0,y:0})||iguales(p,v.destino)))nuevo={tipo:'lanzador',id,inicio:p,actual:p};
  else if(soloDesplazamiento){guardar(soltarLanzador(v,p));return;}
  else if(flecha&&pintadas.has(clave(p)))nuevo={tipo:'flecha',id,inicio:p,actual:p};
  else if(!flecha)nuevo={tipo:'pintar',id,borrar:pintadas.has(clave(p)),casillas:new Map(v.pintadas.map(c=>[clave(c),c])),ultimo:p};
  if(!nuevo)return;
  ev.currentTarget.setPointerCapture(id);
  g.current=nuevo;setGesto(nuevo);
  if(nuevo.tipo==='pintar')seguir(ev);
 }
 function seguir(ev:PointerEvent<HTMLDivElement>){
  const s=g.current;if(!s||s.id!==ev.pointerId)return;
  const p=celdaEn(ev);if(!p)return;
  if(s.tipo==='pintar'){
   let cambio=false;
   for(const q of trazoPatron(s.ultimo,p)){
    const k=clave(q);
    if(!q.x&&!q.y&&!s.borrar&&v.destino)continue;
    if(s.borrar){if(s.casillas.delete(k))cambio=true;}else if(!s.casillas.has(k)){s.casillas.set(k,q);cambio=true;}
   }
   s.ultimo=p;
   if(cambio)setBorrador({...vista,pintadas:[...s.casillas.values()],nativa:undefined});
   return;
  }
  if(iguales(s.actual,p))return;
  const nuevo={...s,actual:p};g.current=nuevo;setGesto(nuevo);
  if(s.tipo==='dibujo')setBorrador(moverDibujo(vista,{x:p.x-s.inicio.x,y:p.y-s.inicio.y}));
 }
 function terminar(ev:PointerEvent<HTMLDivElement>,cancelar=false){
  const s=g.current;if(!s||s.id!==ev.pointerId)return;
  if(!cancelar)seguir(ev);
  const fin=g.current!;
  g.current=null;setGesto(null);
  const previa=borrador;setBorrador(null);
  if(cancelar)return;
  if(fin.tipo==='pintar'&&previa)guardar(previa);
  else if(fin.tipo==='dibujo'&&previa&&!iguales(fin.inicio,fin.actual))guardar(previa);
  else if(fin.tipo==='lanzador'&&!iguales(fin.inicio,fin.actual))guardar(soltarLanzador(vista,fin.actual));
  else if(fin.tipo==='flecha'&&!iguales(fin.inicio,fin.actual)){
   const centro=v.destino??v.ancla??{x:0,y:0};
   const lejos=Math.hypot(fin.actual.x-centro.x,fin.actual.y-centro.y)>Math.hypot(fin.inicio.x-centro.x,fin.inicio.y-centro.y);
   const casillas=Math.max(1,Math.min(12,chebyshev({x:fin.actual.x-fin.inicio.x,y:fin.actual.y-fin.inicio.y})));
   fijar({desplazamiento:{tipo:lejos?'empujar':'atraer',casillas,cuando:t?.desplazamiento?.cuando??'siempre'}});
   setFlecha(false);
  }
 }
 function teclado(ev:KeyboardEvent<HTMLButtonElement>,c:Celda){
  const pasos:Record<string,[number,number]>={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  const paso=pasos[ev.key];
  if(paso){ev.preventDefault();botones.current.get(clave({x:c.x+paso[0],y:c.y+paso[1]}))?.focus();return;}
  if(ev.key===' '||ev.key==='Enter'){
   ev.preventDefault();
   if(soloDesplazamiento){guardar(soltarLanzador(v,c));return;}
   if(!c.x&&!c.y&&v.destino)return;
   const k=clave(c);guardar({...vista,nativa:undefined,pintadas:pintadas.has(k)?v.pintadas.filter(q=>clave(q)!==k):[...v.pintadas,c]});
  }
  if((ev.key==='m'||ev.key==='M')&&puedeMover){ev.preventDefault();guardar(soltarLanzador(vista,c));}
  if((ev.key==='a'||ev.key==='A')&&asa){ev.preventDefault();guardar(moverDibujo(vista,{x:c.x-asa.x,y:c.y-asa.y}));}
  if(ev.key==='Delete'||ev.key==='Backspace'){ev.preventDefault();guardar({...vista,pintadas:[],ancla:null,nativa:undefined});}
 }
 function ponerSello(id:Sello,crecer:boolean){
  const tamano=crecer&&ultimoSello?.id===id?Math.min(ultimoSello.tamano+1,4):1;
  setUltimoSello({id,tamano});
  const anclaje=v.destino&&v.modo==='llegada'?v.destino:v.ancla??{x:0,y:0};
  const celdas=sello(id,tamano,anclaje,!v.ancla&&!v.destino);
  guardar({...vista,pintadas:v.destino&&v.modo==='paso'?[...v.pintadas,...celdas]:celdas,nativa:undefined,orientacion:id==='linea'||id==='cono'||id==='v'?'apuntar':vista.orientacion});
 }

 const tAhora=alcanceDesdeVista(vista,t,soloDesplazamiento);
 const error=validarTactica({...e,tablero:{...t,...tAhora}} as Efecto);
 const d=t.desplazamiento;
 const frase=fraseAlcance({...t,...tAhora},e);

 return <div className="yq-editor yq-alc">
  <div className="yq-alc-cuerpo">
   {!soloDesplazamiento&&<div className="yq-alc-riel" role="toolbar" aria-label="Herramientas del tablero">
    {SELLOS.map(s=><button type="button" key={s.id} title={`${s.nombre}: sustituye el dibujo. Púlsalo otra vez para agrandarlo.`} aria-label={s.nombre}
     aria-pressed={ultimoSello?.id===s.id} onClick={()=>ponerSello(s.id,true)}>{s.signo}</button>)}
    <span className="yq-alc-sep"/>
    <button type="button" aria-pressed={flecha} title="Flecha: arrastra desde el área hacia fuera para empujar, hacia dentro para atraer" aria-label="Empujar o atraer" onClick={()=>setFlecha(f=>!f)}>⇥</button>
    <button type="button" aria-pressed={v.orientacion==='apuntar'} disabled={!!v.destino} title={v.destino?'Con movimiento el dibujo siempre mira hacia donde avanzas':v.orientacion==='apuntar'?'Gira hacia donde apuntas (8 direcciones). Pulsa para fijarlo.':'Orientación fija. Pulsa para que gire al apuntar.'}
     aria-label="Orientación" onClick={()=>guardar({...vista,orientacion:vista.orientacion==='apuntar'?'fija':'apuntar'})}>⟲</button>
    <button type="button" title="Borrar el dibujo y el movimiento" aria-label="Borrar todo" disabled={!v.pintadas.length&&!v.destino}
     onClick={()=>guardar({...vista,pintadas:[],ancla:null,destino:null,casillas:0,nativa:undefined},{desplazamiento:undefined})}>✕</button>
   </div>}
   <div className="yq-alc-tablero-envoltura">
    <div className={`yq-alc-tablero${flecha?' is-flecha':''}${gesto?' is-arrastrando':''}`} data-color={t.color||'azul'} role="grid" aria-label="Tablero de alcance. Flechas para moverte, Espacio pinta, M mueve al lanzador aquí, A lleva el dibujo aquí, Suprimir borra."
     style={{gridTemplateColumns:`repeat(${LADO},minmax(0,1fr))`}}
     onPointerDown={empezar} onPointerMove={seguir} onPointerUp={ev=>terminar(ev)} onPointerCancel={ev=>terminar(ev,true)} onLostPointerCapture={ev=>terminar(ev,true)}>
     {CELDAS.map(c=>{
      const k=clave(c),origen=!c.x&&!c.y,esDestino=iguales(c,destino);
      return <button type="button" key={k} data-celda={k} tabIndex={foco===k?0:-1} onFocus={()=>setFoco(k)}
       ref={n=>{if(n)botones.current.set(k,n);else botones.current.delete(k);}}
       onKeyDown={ev=>teclado(ev,c)} onClick={ev=>{if(ev.detail===0)teclado({...ev,key:' ',preventDefault:()=>ev.preventDefault()} as unknown as KeyboardEvent<HTMLButtonElement>,c);}}
       aria-label={origen?'Lanzador':`${c.x>0?c.x+' al este':c.x<0?-c.x+' al oeste':''} ${c.y>0?c.y+' al sur':c.y<0?-c.y+' al norte':''}`.trim()}
       aria-pressed={pintadas.has(k)}
       data-pintada={pintadas.has(k)||undefined} data-origen={origen||undefined} data-destino={esDestino||undefined}
       data-ruta={(rutaPrevia?rutaPrevia.has(k):ruta.has(k))||undefined} data-rango={rango(c)||undefined}
       data-flecha={flechaCasillas?.has(k)||undefined}>
       {origen?<span className={destino?'is-salida':''}>♟</span>:esDestino?<span className="is-fantasma">♟</span>:null}
       {iguales(c,asa)&&<span className="yq-alc-asa" data-asa title="Arrastra para lanzar el dibujo a distancia; devuélvelo al lanzador para pegarlo">✥</span>}
      </button>;
     })}
    </div>
    {v.destino&&!gesto&&!soloDesplazamiento&&<div className="yq-alc-flotante" style={{right:`${((R-v.destino.x)/LADO)*100}%`,top:`${((v.destino.y+R+1)/LADO)*100}%`}}>
     {MOVIMIENTOS.map(m=><button type="button" key={m.tipo} title={v.modo==='paso'&&m.tipo!=='dash'?'Solo el dash golpea a su paso':m.ayuda} disabled={v.modo==='paso'&&m.tipo!=='dash'}
      aria-pressed={v.tipo===m.tipo} onClick={()=>guardar({...vista,tipo:m.tipo})}>{m.nombre}</button>)}
     <span className="yq-alc-sep"/>
     <button type="button" aria-pressed={v.modo==='paso'} title="Golpea a cada criatura del trayecto" onClick={()=>guardar({...vista,modo:'paso',tipo:'dash'})}>A su paso</button>
     <button type="button" aria-pressed={v.modo==='llegada'} title="Golpea al llegar" onClick={()=>guardar({...vista,modo:'llegada'})}>Al llegar</button>
    </div>}
   </div>
  </div>

  <p className="yq-alc-frase" role="status">{frase}</p>
  {v.nativa&&<p className="yq-nota">Forma clásica ({v.nativa}). Al pintar o arrastrar se convierte en dibujo libre.</p>}
  {!puedeMover&&<p className="yq-nota">Solo los ataques de daño pueden mover al lanzador.</p>}
  {error&&<p className="yq-alc-error" role="alert">{error}</p>}

  <div className="yq-alc-medidas">
   {soloDesplazamiento&&<label className="yq-campo"><span>Casillas</span><Rueda nombre="casillas" etiqueta="Casillas de desplazamiento" valor={v.casillas||1} min={1} max={30} onChange={n=>guardar({...vista,casillas:n})}/></label>}
   {!soloDesplazamiento&&!v.destino&&(v.ancla||!v.pintadas.length)&&<label className="yq-campo"><span>Alcance</span><Rueda nombre="alcance" etiqueta="Alcance de lanzamiento" valor={v.alcance} min={1} max={60} onChange={n=>guardar({...vista,alcance:n})}/></label>}
   {v.destino&&!soloDesplazamiento&&<label className="yq-campo"><span>Recorre</span><Rueda nombre="casillas" etiqueta="Casillas de movimiento" valor={v.casillas} min={1} max={30} onChange={n=>guardar({...vista,casillas:n})}/></label>}
   {v.destino&&v.modo==='paso'&&<label className="yq-campo"><span>Ancho extra</span><Rueda nombre="ancho" etiqueta="Ancho extra del recorrido" valor={v.ancho} min={0} max={2} onChange={n=>guardar({...vista,ancho:n,pintadas:[...v.pintadas.filter(c=>!franjaRecorrido(v.destino!,v.ancho).some(q=>clave(q)===clave(c))),...franjaRecorrido(v.destino!,n)]})}/></label>}
   {v.destino&&!v.pintadas.length&&t.movimiento_lanzador&&<label className="yq-campo"><span>Golpe final</span><Rueda nombre="golpe" etiqueta="Alcance del golpe final" valor={t.movimiento_lanzador.alcance_golpe} min={0} max={20} onChange={n=>fijar({movimiento_lanzador:{...t.movimiento_lanzador!,alcance_golpe:n},alcance:(t.movimiento_lanzador!.casillas)+n})}/></label>}
  </div>

  {!soloDesplazamiento&&<>
   <Fichas etiqueta="A quién afecta" opciones={AFECTA} valor={t.afecta} onChange={afecta=>fijar({afecta})} columnas={4}/>
   <div className="yq-alc-fila">
    <span className="yq-alc-colores" role="radiogroup" aria-label="Color del área">{COLORES.map(c=><button type="button" key={c} role="radio" aria-checked={(t.color||'azul')===c} aria-label={c} title={c} data-color={c} onClick={()=>fijar({color:c})}/>)}</span>
    {e.efecto==='dano'&&(v.pintadas.length>0||!!v.destino)&&<Interruptor etiqueta="También me daña" valor={t.afecta_lanzador!==false} onChange={b=>fijar({afecta_lanzador:b})}/>}
   </div>
   <div className="yq-alc-fila">
    {d?<span className="yq-alc-chip">
     <b>{d.tipo==='empujar'?'Empuja':'Atrae'} {d.casillas}</b>
     <button type="button" onClick={()=>fijar({desplazamiento:{...d,tipo:d.tipo==='empujar'?'atraer':'empujar'}})} title="Cambiar entre empujar y atraer">⇄</button>
     <Rueda nombre="empuje" compacta etiqueta="Casillas de empuje" valor={d.casillas} min={1} max={12} onChange={n=>fijar({desplazamiento:{...d,casillas:n}})}/>
     <button type="button" aria-pressed={d.cuando==='fallo_salvacion'} onClick={()=>fijar({desplazamiento:{...d,cuando:d.cuando==='siempre'?'fallo_salvacion':'siempre'}})}>{d.cuando==='siempre'?'Siempre':'Si falla la salvación'}</button>
     <button type="button" aria-label="Quitar empuje" title="Quitar empuje" onClick={()=>fijar({desplazamiento:undefined})}>✕</button>
    </span>:<span className="yq-nota">Usa ⇥ y arrastra desde el área para empujar o atraer.</span>}
    <span/>
   </div>
   <Fichas etiqueta="Origen del área" opciones={ORIGENES_REMOTOS} valor="normal" onChange={o=>{if(o!=='normal')onChange({tablero:tableroRemoto(o,t)});}}/>
   <div className="yq-alc-fila">
    <button type="button" className="yq-alc-chip" aria-pressed={!!t.derribo} title="Derribado: −2 al ataque y debe levantarse (mitad de su movimiento)"
     onClick={()=>fijar({derribo:t.derribo===undefined?'siempre':t.derribo==='siempre'?'fallo_salvacion':undefined})}>⤓ {t.derribo==='siempre'?'Derriba':t.derribo==='fallo_salvacion'?'Derriba si falla la salvación':'Sin derribo'}</button>
   </div>
  </>}
 </div>;
}
