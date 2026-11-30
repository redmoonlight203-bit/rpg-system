'use client';
// Editor del módulo «Visión» del Yunque, por nodos: el nodo del ojo se conecta con sus módulos (apariencia,
// activación, mirada, revelación, puntos débiles → recompensa, defensa y bonos). Se elige un nodo para editarlo;
// un módulo sin configurar aparece punteado y se activa conectándolo al ojo. La vista previa se dibuja con los
// mismos datos que verá el jugador en combate.
import {useState} from 'react';
import LienzoNodos,{type CableLienzo,type NodoLienzo} from './LienzoNodos';
import OjoVisual from '../../OjoVisual';
import ImagenOjo from './ImagenOjo';
import {Fichas,Interruptor,Rueda,Texto,type Opcion} from '../Controles';
import {ATRIBUTOS_BONO_OCULAR,CAMPOS_OCULARES,LADOS_OCULARES,PATRONES_OJO,dentroCampoOcular,describirVision,revelaPH,validarVision,type ModoVision,type RecompensaPunto,type RevelarOcular,type Vision} from '../../../lib/vision';
import type {Efecto} from '../../../lib/creacion';

const MODOS:Opcion<ModoVision>[]=[
 {valor:'abrir',nombre:'Se abre con la acción',icono:'ojo',ayuda:'La acción abre el ojo; usarla otra vez lo cierra'},
 {valor:'con_accion',nombre:'Al usar la acción',icono:'espada',ayuda:'La acción hace su efecto y además abre el ojo'},
 {valor:'permanente',nombre:'Siempre abierto',icono:'alma',ayuda:'Funciona solo, como una pasiva'},
];
const VELOS:Opcion<number>[]=[{valor:0,nombre:'Sin velo'},{valor:1,nombre:'Suave'},{valor:2,nombre:'Marcado'},{valor:3,nombre:'Intenso'}];
const CAMBIOS:Opcion<'ronda'|'combate'>[]=[{valor:'ronda',nombre:'Cambian cada ronda',icono:'yugen'},{valor:'combate',nombre:'Fijos todo el combate',icono:'escudo'}];
const REVELAR:[keyof RevelarOcular,string,string][]=[
 ['vida','Vida','Valor actual y máximo'],['ph','PH','Valor actual y máximo'],['estados','Estados','Con turnos restantes'],['acciones','Acciones','Todo lo que puede usar'],
 ['pasivas','Pasivas','Sus efectos pasivos'],['atributos','Atributos','Armadura, daño, salvación…'],['ocultos','Lo oculto','Ve bajo tierra'],
];
const CARAS=[2,3,4,6,8,10,12,20];
const limpio=<T extends object>(o:T):T=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined&&v!==false&&!(typeof v==='object'&&v!==null&&!Array.isArray(v)&&!Object.keys(v).length))) as T;
const ARQUETIPOS:{nombre:string;detalle:string;datos:Partial<Vision>;ir:'mirada'|'defensa'}[]=[
 {nombre:'Ojo de lectura',detalle:'Lee técnicas, anticipa golpes y calcula amenazas.',datos:{observar:'tecnicas',anticipar:{armadura:2},amenazas:true},ir:'defensa'},
 {nombre:'Ojo penetrante',detalle:'Mira en todas direcciones, revela PH y señala puntos débiles.',datos:{campo:'circular',atraviesa_muros:true,revelar:{ph:true,ocultos:true},puntos_debiles:{cantidad:2,cambia:'combate',recompensa:{perforar:25}}},ir:'mirada'},
 {nombre:'Mirada enlazada',detalle:'Aplica el ojo desde las invocaciones que controlas.',datos:{mirada_enlazada:true,campo:'panoramico',revelar:{estados:true}},ir:'mirada'},
];
function VistaDelCampo({vision:v}:{vision:Vision}){
 const nombre=CAMPOS_OCULARES.find(c=>c.valor===v.campo)?.nombre||'Cono frontal con niebla de guerra';
 return <div className="yq-vista-campo" role="img" aria-label={nombre}>
  {Array.from({length:49},(_,i)=>{
   const x=i%7-3,y=Math.floor(i/7)-3;
   const visible=Math.abs(x)+Math.abs(y)<=Math.min(3,v.alcance||3)&&dentroCampoOcular({x:0,y:0},{x,y},'n',v.campo||'frontal');
   return <span key={i} aria-hidden="true" className={x===0&&y===0?'is-origen':visible?'is-visible':undefined}>{x===0&&y===0?'↑':null}</span>;
  })}
 </div>;
}

type Modulo='apariencia'|'activacion'|'mirada'|'revelar'|'puntos'|'recompensa'|'defensa'|'enfoque'|'bonos';
const MODULOS:{id:Modulo;titulo:string;icono:string}[]=[
 {id:'apariencia',titulo:'Apariencia',icono:'ojo'},{id:'activacion',titulo:'Activación',icono:'rayo'},
 {id:'mirada',titulo:'Mirada',icono:'ojo'},{id:'revelar',titulo:'Revelación',icono:'libro'},
 {id:'puntos',titulo:'Puntos débiles',icono:'espada'},{id:'defensa',titulo:'Defensa y lectura',icono:'escudo'},
 {id:'enfoque',titulo:'Ventajas tácticas',icono:'rayo'},{id:'bonos',titulo:'Bonos',icono:'pocion'},
];
const ENFOQUES:[keyof NonNullable<Vision['enfoque']>,string][]=[
 ['ventaja','Ventaja al atacar a quien ve'],['ignora_cobertura','Ignora el bono de cobertura del objetivo visto'],['desventaja_rival','Desventaja para los atacantes que ve'],
];
const NOMBRE_MODO:Record<ModoVision,string>={abrir:'Se abre con la acción',con_accion:'Al usar la acción',permanente:'Siempre abierto'};

/** `fase`: ojo de una etapa de transformación (siempre abierto mientras dure la etapa; sus bonos van en la etapa). */
export default function EditorVision({vision:v,onChange,efecto,fase=false,onCrearImitacion}:{vision:Vision;onChange:(v:Vision)=>void;efecto?:Efecto;fase?:boolean;onCrearImitacion?:()=>void}){
 const set=(p:Partial<Vision>)=>onChange(limpio({...v,...p}) as Vision);
 const ap=(p:Partial<Vision['apariencia']>)=>set({apariencia:limpio({...v.apariencia,...p})});
 const revelado=(k:keyof RevelarOcular)=>k==='ph'?revelaPH(v.revelar):!!v.revelar?.[k];
 const rev=(k:keyof RevelarOcular,x:boolean)=>{
  const valores={...v.revelar,ph:revelaPH(v.revelar),[k]:x};
  const revelar=limpio(valores);
  if(valores.vida&&!valores.ph)revelar.ph=false;
  set({revelar});
 };
 const usaFatiga=v.mantenimiento_fatiga!==undefined;
 const costeMantenimiento=usaFatiga?v.mantenimiento_fatiga??0:v.mantenimiento_ph??0;
 const pd=v.puntos_debiles;
 const premio=(p:Partial<RecompensaPunto>)=>pd&&set({puntos_debiles:{...pd,recompensa:limpio({...pd.recompensa,...p})}});
 const error=validarVision(v);
 const ayuda=(()=>{try{return describirVision(v);}catch{return null;}})();
 const [modulo,setModulo]=useState<Modulo|'ojo'>('apariencia');
 const presente:Record<Modulo,boolean>={apariencia:true,activacion:true,mirada:true,revelar:!!v.revelar&&Object.values(v.revelar).some(Boolean),
  puntos:!!pd,recompensa:!!pd,defensa:!!v.anticipar||!!v.amenazas||!!v.observar,enfoque:ENFOQUES.some(([k])=>v.enfoque?.[k]),bonos:!!v.bonos&&Object.keys(v.bonos).length>0};
 const resumen:Partial<Record<Modulo,string>>={apariencia:PATRONES_OJO.find(p=>p.valor===v.apariencia.patron)?.nombre,activacion:NOMBRE_MODO[v.modo],
  mirada:[CAMPOS_OCULARES.find(c=>c.valor===v.campo)?.nombre,v.alcance?`${v.alcance} casillas`:'Todo el tablero',v.mirada_enlazada&&'enlazada'].filter(Boolean).join(' · '),revelar:REVELAR.filter(([k])=>revelado(k)).map(([,n])=>n).join(', ')||undefined,
  defensa:[v.anticipar&&`+${v.anticipar.armadura} ARM`,v.amenazas&&'amenazas',v.observar&&'lectura'].filter(Boolean).join(' · ')||undefined,
  enfoque:[v.enfoque?.ventaja&&'Impacto',v.enfoque?.ignora_cobertura&&'Cobertura',v.enfoque?.desventaja_rival&&'Reflejos'].filter(Boolean).join(' · '),
  bonos:v.bonos?`${Object.keys(v.bonos).length} bono${Object.keys(v.bonos).length===1?'':'s'}`:undefined,puntos:pd?`${pd.cantidad} dirección${pd.cantidad===1?'':'es'}`:undefined,
  recompensa:pd?[pd.recompensa.ventaja&&'ventaja',pd.recompensa.critico&&'crítico',pd.recompensa.dano&&`+${pd.recompensa.dano} daño`].filter(Boolean).join(' · ')||'Sin premio':undefined};
 const visibles=MODULOS.filter(m=>!(fase&&(m.id==='activacion'||m.id==='bonos')));
 const filaPuntos=visibles.findIndex(m=>m.id==='puntos');
 const nodos:NodoLienzo[]=[{id:'ojo',titulo:v.nombre||'Ojo',subtitulo:'Visión',icono:'ojo',tono:'oro',columna:0,fila:Math.floor((visibles.length-1)/2)},
  ...visibles.map((m,fila)=>({id:m.id,titulo:m.titulo,icono:m.icono,columna:1,fila,fantasma:!presente[m.id],subtitulo:presente[m.id]?resumen[m.id]:'Sin conectar'})),
  {id:'recompensa',titulo:'Recompensa',icono:'yugen',columna:2,fila:filaPuntos,fantasma:!pd,subtitulo:resumen.recompensa||'Sin conectar'}];
 // El orden de los nodos sigue el de la pantalla: ojo, módulos, y la recompensa tras los puntos débiles.
 nodos.splice(nodos.findIndex(n=>n.id==='puntos')+1,0,nodos.pop()!);
 const cables:CableLienzo[]=[...visibles.map(m=>({id:`ojo-${m.id}`,desde:'ojo',hasta:m.id,sentido:'linea' as const,punteado:!presente[m.id]})),
  {id:'puntos-recompensa',desde:'puntos',hasta:'recompensa',sentido:'linea',punteado:!pd}];
 /** Conectar un módulo punteado al ojo lo activa con valores iniciales. */
 const activar=(m:string)=>{
  if(m==='revelar'&&!presente.revelar)set({revelar:{vida:true,ph:false}});
  if((m==='puntos'||m==='recompensa')&&!pd)set({puntos_debiles:{cantidad:1,cambia:'ronda',recompensa:{ventaja:true}}});
  if(m==='defensa'&&!presente.defensa)set({amenazas:true});
  if(m==='enfoque'&&!presente.enfoque)set({enfoque:{ventaja:true}});
  if(m==='recompensa'||MODULOS.some(x=>x.id===m))setModulo(m as Modulo);
 };
 const desconectar=(m:Modulo)=><button type="button" className="ln-boton is-peligro" onClick={()=>{
  if(m==='revelar')set({revelar:undefined});if(m==='puntos'||m==='recompensa')set({puntos_debiles:undefined});
  if(m==='defensa')set({anticipar:undefined,amenazas:undefined,observar:undefined});if(m==='enfoque')set({enfoque:undefined});if(m==='bonos')set({bonos:undefined});setModulo('ojo');}}>Desconectar del ojo</button>;
 const ver=(m:Modulo)=>modulo===m;
 return <div className="yq-editor yq-vision">
  <section className="yq-vision-cabecera">
   <OjoVisual apariencia={v.apariencia} nombre={v.nombre||'Ojo'} size={112}/>
   <div className="yq-vision-identidad">
    <Texto etiqueta="Nombre del ojo" valor={v.nombre} max={80} placeholder="Ojo del Eclipse…" onChange={nombre=>set({nombre})}/>
    <div className="yq-vision-colores">
     <label className="yq-campo"><span>Iris</span><input type="color" value={v.apariencia.color} onChange={e=>ap({color:e.target.value})} aria-label="Color del iris"/></label>
     <label className="yq-campo"><span>Marcas</span><input type="color" value={v.apariencia.secundario||'#111111'} onChange={e=>ap({secundario:e.target.value})} aria-label="Color de las marcas"/></label>
     <label className="yq-campo"><span>Nº de marcas</span><Rueda nombre="marcas" etiqueta="Número de marcas del iris" valor={v.apariencia.marcas} min={0} max={9} onChange={marcas=>ap({marcas:Math.round(marcas)})} compacta/></label>
    </div>
   </div>
  </section>
  <details className="yq-vision-arquetipos">
   <summary>Arquetipos oculares</summary>
   <div>{ARQUETIPOS.map(({nombre,detalle,datos,ir})=><button type="button" key={nombre} onClick={()=>{
    set({...datos,...(datos.revelar?{revelar:{...v.revelar,ph:revelaPH(v.revelar),...datos.revelar}}:{})});setModulo(ir);
   }}><strong>{nombre}</strong><span>{detalle}</span></button>)}</div>
  </details>
  <LienzoNodos etiqueta="Módulos del ojo" nodos={nodos} cables={cables} seleccionado={modulo} onSeleccionar={id=>setModulo(id as Modulo|'ojo')}
   onConectar={(desde,hasta)=>{const a=desde==='ojo'?hasta:hasta==='ojo'?desde:desde==='puntos'?hasta:null;if(a)activar(a);}}
   puedeConectar={id=>id==='ojo'||(id==='puntos'&&!!pd)}/>
  {modulo==='ojo'&&<p className="yq-nota">Elige un módulo para configurarlo. Los punteados están sin conectar: arrastra el ◆ del ojo hasta ellos para activarlos.</p>}
  {ver('apariencia')&&<>
  <Fichas etiqueta="Ojos que despiertan por defecto" opciones={LADOS_OCULARES} valor={v.lado||'ambos'} onChange={lado=>set({lado})} tono="arcano"/>
  <Fichas etiqueta="Patrón del iris" opciones={PATRONES_OJO.map(p=>({valor:p.valor,nombre:p.nombre}))} valor={v.apariencia.patron} onChange={patron=>ap({patron})} columnas={4}/>
  <Fichas etiqueta="Velo sobre el tablero en tu turno" opciones={VELOS} valor={v.apariencia.velo} onChange={velo=>ap({velo})}/>
  <ImagenOjo valor={v.apariencia.imagen_url||''} ajuste={v.apariencia.imagen_ajuste}
   onChange={(imagen_url,imagen_ajuste)=>ap({imagen_url:imagen_url||undefined,imagen_ajuste})}/>
  </>}

  {ver('activacion')&&!fase&&(<>
  <Fichas etiqueta="Cómo se activa" opciones={MODOS} valor={v.modo} onChange={modo=>set({modo,sin_accion:modo==='abrir'?v.sin_accion:undefined})} grandes tono="arcano"/>
  {v.modo==='abrir'&&<p className="yq-nota">Esta acción solo abre o cierra el ojo; su daño o efecto propio no se usa. Abrirlo cuesta los PH y la Fatiga de la acción. Cerrarlo es gratis.</p>}
  {v.modo==='permanente'&&!((efecto?.cantidad||0)>0)&&<p className="yq-nota">Un ojo siempre abierto sin dados propios no aparece en la barra de acciones: funciona solo.</p>}
  {v.modo==='abrir'&&<Interruptor etiqueta="Abrirlo no gasta la acción del turno" valor={!!v.sin_accion} onChange={x=>set({sin_accion:x||undefined})}/>}
  {v.modo!=='permanente'&&<div className="yq-costes">
   <label><span>Turnos abierto (0 = todo el combate)</span><Rueda nombre="duracion" etiqueta="Turnos que permanece abierto" valor={v.duracion} min={0} max={99} onChange={duracion=>set({duracion:Math.round(duracion)})} compacta/></label>
   <div>
    <Fichas etiqueta="Recurso de mantenimiento" opciones={[{valor:'ph',nombre:'PH'},{valor:'fatiga',nombre:'Fatiga'}]} valor={usaFatiga?'fatiga':'ph'}
     onChange={recurso=>set(recurso==='fatiga'?{mantenimiento_ph:undefined,mantenimiento_fatiga:costeMantenimiento}:{mantenimiento_ph:costeMantenimiento||undefined,mantenimiento_fatiga:undefined})}/>
    <label><span>{usaFatiga?'Fatiga':'PH'} por turno para mantenerlo</span><Rueda nombre="mantenimiento" etiqueta={`${usaFatiga?'Fatiga':'PH'} por turno de mantenimiento`}
     valor={costeMantenimiento} min={0} max={100} onChange={x=>set(usaFatiga?{mantenimiento_fatiga:Math.round(x)}:{mantenimiento_ph:Math.round(x)||undefined})} compacta/></label>
   </div>
  </div>}
  </>)}
  {fase&&ver('apariencia')&&<p className="yq-nota">Este ojo se abre al entrar en la etapa y se cierra al salir de ella. Sus bonos de atributos se configuran en la propia etapa.</p>}

  {ver('mirada')&&<fieldset className="yq-vision-grupo"><legend>Mirada</legend>
   <div className="yq-mirada-disposicion">
    <Fichas etiqueta="Campo de visión" opciones={[{valor:'encuentro',nombre:'Según el encuentro'},...CAMPOS_OCULARES]} valor={v.campo||'encuentro'} onChange={campo=>set({campo:campo==='encuentro'?undefined:campo})} columnas={2} tono="arcano"/>
    <VistaDelCampo vision={v}/>
   </div>
   <div className="yq-costes"><label><span>Alcance en casillas (0 = todo el tablero)</span><Rueda nombre="alcance" etiqueta="Casillas que alcanza la mirada" valor={v.alcance} min={0} max={100} onChange={alcance=>set({alcance:Math.round(alcance)})} compacta/></label></div>
   <Interruptor etiqueta="Ve a través de muros" valor={!!v.atraviesa_muros} onChange={x=>set({atraviesa_muros:x||undefined})}/>
   <Interruptor etiqueta="Comparte el ojo con las invocaciones que controlas" valor={!!v.mirada_enlazada} onChange={x=>set({mirada_enlazada:x||undefined})}/>
  </fieldset>}

  {ver('revelar')&&<fieldset className="yq-vision-revelar"><legend>Qué revela de los enemigos que mira</legend>
   {REVELAR.map(([k,n,a])=><Interruptor key={k} etiqueta={<>{n} <small>· {a}</small></>} valor={revelado(k)} onChange={x=>rev(k,x)}/>)}
   {presente.revelar&&desconectar('revelar')}
  </fieldset>}

  {(ver('puntos')||ver('recompensa'))&&<fieldset className="yq-vision-grupo"><legend>{ver('puntos')?'Puntos débiles · dirección':'Recompensa del punto débil'}</legend>
   {!pd&&<Interruptor etiqueta="Ve puntos débiles en cada enemigo" valor={false} onChange={x=>{if(x)activar('puntos');}}/>}
   {pd&&ver('puntos')&&<>
    <p className="yq-nota">Cada enemigo mostrará direcciones brillantes. Atacar desde esa dirección (estar en ese lado de la ficha) da la recompensa.</p>
    <div className="yq-costes"><label><span>Direcciones por enemigo</span><Rueda nombre="cantidad" etiqueta="Direcciones débiles por enemigo" valor={pd.cantidad} min={1} max={4} onChange={cantidad=>set({puntos_debiles:{...pd,cantidad:Math.round(cantidad)}})} compacta/></label></div>
    <Fichas etiqueta="Cuándo cambian" opciones={CAMBIOS} valor={pd.cambia} onChange={cambia=>set({puntos_debiles:{...pd,cambia}})}/>
    {desconectar('puntos')}
   </>}
   {pd&&ver('recompensa')&&<>
    <div className="yq-vision-revelar">
     <Interruptor etiqueta="Ventaja (dos d20, el mayor)" valor={!!pd.recompensa.ventaja} onChange={x=>premio({ventaja:x||undefined})}/>
     <Interruptor etiqueta="Crítico seguro (salvo un 1 natural)" valor={!!pd.recompensa.critico} onChange={x=>premio({critico:x||undefined})}/>
    </div>
    <fieldset className="yq-bonos"><legend>Además</legend>
     <label><span>Impacto</span><Rueda nombre="impacto" etiqueta="Bono al impacto en el punto débil" valor={pd.recompensa.impacto||0} min={-50} max={50} onChange={x=>premio({impacto:Math.round(x)||undefined})} compacta/></label>
     <label><span>Daño fijo</span><Rueda nombre="dano" etiqueta="Daño extra en el punto débil" valor={pd.recompensa.dano||0} min={-1000} max={1000} onChange={x=>premio({dano:Math.round(x)||undefined})} compacta/></label>
     <label><span>Dados extra</span><Rueda nombre="dados" etiqueta="Dados de daño extra" valor={pd.recompensa.dados||0} min={0} max={20} onChange={x=>{const d=Math.round(x);premio(d?{dados:d,caras:pd.recompensa.caras||6}:{dados:undefined,caras:undefined});}} compacta/></label>
     {!!pd.recompensa.dados&&<label><span>Caras</span><Rueda nombre="caras" etiqueta="Caras de los dados extra" valor={pd.recompensa.caras||6} valores={CARAS} onChange={caras=>premio({caras})} compacta/></label>}
     <label><span>Perfora ARM %</span><Rueda nombre="perforar" etiqueta="Porcentaje de armadura ignorada" valor={pd.recompensa.perforar||0} min={0} max={100} paso={10} onChange={x=>premio({perforar:Math.round(x)||undefined})} compacta/></label>
    </fieldset>
   </>}
  </fieldset>}

  {ver('defensa')&&<fieldset className="yq-vision-grupo"><legend>Defensa y lectura</legend>
   <div className="yq-costes"><label><span>Anticipar: + armadura contra quien ve</span><Rueda nombre="anticipar" etiqueta="Armadura contra atacantes que ve" valor={v.anticipar?.armadura||0} min={0} max={50} onChange={x=>set({anticipar:Math.round(x)?{armadura:Math.round(x)}:undefined})} compacta/></label></div>
   <Interruptor etiqueta="Ver hasta dónde llegan los enemigos" valor={!!v.amenazas} onChange={x=>set({amenazas:x||undefined})}/>
   <Fichas etiqueta="Técnicas que registra el ojo" opciones={[{valor:'ninguna',nombre:'Ninguna'},{valor:'magia',nombre:'Solo hechizos'},{valor:'tecnicas',nombre:'Físicas y mágicas'}]} valor={v.observar||'ninguna'} onChange={x=>set({observar:x==='ninguna'?undefined:x})}/>
   {v.observar&&<p className="yq-nota">Registra la última habilidad que ejecutó cada rival visto. Puedes aprenderla con una acción de aprendizaje ocular.</p>}
   {v.observar&&onCrearImitacion&&<div><button type="button" className="yq-boton" onClick={onCrearImitacion}>Añadir acción de imitación</button></div>}
   {presente.defensa&&desconectar('defensa')}
  </fieldset>}

  {ver('enfoque')&&<fieldset className="yq-vision-grupo"><legend>Ventajas tácticas</legend>
   {ENFOQUES.map(([k,nombre])=><Interruptor key={k} etiqueta={nombre} valor={!!v.enfoque?.[k]} onChange={x=>set({enfoque:limpio({...v.enfoque,[k]:x})})}/>)}
   <p className="yq-nota">Se aplican automáticamente mientras el ojo esté abierto. La ventaja y la desventaja se anulan entre sí.</p>
   {presente.enfoque&&desconectar('enfoque')}
  </fieldset>}

  {!fase&&ver('bonos')&&<fieldset className="yq-bonos"><legend>Mientras está abierto</legend>
   {ATRIBUTOS_BONO_OCULAR.map(([k,n])=><label key={k} className={v.bonos?.[k]?'is-activo':undefined}><span>{n}</span><Rueda nombre={'ojo_'+k} etiqueta={`${n} mientras el ojo está abierto`} valor={v.bonos?.[k]||0} min={-999} max={999} onChange={x=>{const b={...v.bonos};if(x)b[k]=Math.round(x);else delete b[k];set({bonos:Object.keys(b).length?b:undefined});}} compacta/></label>)}
   {presente.bonos&&desconectar('bonos')}
  </fieldset>}

  {error?<p className="yq-error" role="alert">{error}</p>:ayuda&&<ul className="yq-vision-resumen" aria-label="Así funcionará el ojo">{ayuda.detalles.map((d,i)=><li key={i}>{d}</li>)}</ul>}
 </div>;
}
