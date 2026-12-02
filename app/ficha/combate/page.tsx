"use client";
import {SLOTS} from '../../../lib/creacion';
import {mensajeError} from '../../../lib/errores';
import MetricasCombate from "../../../components/MetricasCombate";
import PantallaCombate from "../../../components/PantallaCombate";
import EstadoAccionCombate from '../../../components/EstadoAccionCombate';
import {useAccionSegura} from '../../../lib/useAccionSegura';
import {recibirEvento} from "../../../lib/combate-transferencia";
import {useSincronizacionCombate} from "../../../lib/useSincronizacionCombate";
import {useCallback,useEffect,useRef,useState} from 'react';
import {consultarCombateJugador} from '../../../lib/jugador';
import {bloqueoAccion,bloqueoAreaApuntada,bloqueoObjetivoApuntado,requiereFichaApuntada,presupuestoEstimado,type Accion,type Posicion,type EventoVisual} from '../../../lib/combate';
import type {TiradaVisual} from '../../../components/AnimacionDados';
import {TableroCombate,BarraCombate,type FichaTablero,type ActorBarra} from '../../../components/TableroCombate';
import {PanelAntorcha} from '../../../components/CapaLuz';
import VentanaInventario from '../../../components/VentanaInventario';
import {EditorEquipoCombate,consultarEquipo,type ContextoEquipo} from '../../../components/EditorEquipoCombate';
import {capaFicha,consumiblesBarra,esAccionPropia,guardarFijados,leerFijados} from '../../../lib/combate-interfaz';
import '../../../app/dm/combate/combate.css';
import MenuReaccion,{EsperandoReaccion,ListaReacciones,type ReaccionFicha} from '../../../components/MenuReaccion';
import MenuVoz,{AvisoEspejo,type VozJugador} from '../../../components/MenuVoz';
import {useDialogo} from '../../../components/Dialogo';
import '../../../components/control-artefacto.css';
import MenuPotenciador from '../../../components/MenuPotenciador';
import type {EleccionPotenciador} from '../../../lib/rasgos';
import VentanaInvocacion from '../../../components/InvocarCombate';
import type {InvocacionEditor} from '../../../components/EditorInvocacion';
import type {PropuestaInvocacion} from '../../../lib/invocaciones';
type Encuentro={id:string;nombre:string;fase:string;personajes:{id:string;personaje_id:string;nombre:string;es_turno:boolean}[]};
type Estado={luz?:import('../../../components/CapaLuz').VistaLuz;niebla?:import('../../../lib/combate').CampoVisual;progresion?:ReturnType<typeof import("../../../lib/combate").progresoCreaciones>;espejo?:{aviso?:string;confirmar?:boolean;reflejado?:boolean};reaccion?:import("../../../lib/combate").OfertaReaccion;reaccion_esperando?:string;mapa?:import("../../../lib/combate").MapaCombate;cierre?:import("../../../lib/combate").CierreEncuentro;modo?:string;propios?:Encuentro["personajes"];evento_visual?:EventoVisual;id:string;nombre:string;version:number;fase:string;ronda:number;actual:string;actual_id:string;es_turno:boolean;/** Fuera de su turno, con acciones legendarias disponibles. */puede_legendaria?:boolean;actor:ActorBarra&{antorcha?:{nombre:string;restantes:number|null}|null;reacciones?:ReaccionFicha[];voz?:VozJugador;dominado?:boolean;id:string;personaje_id:string;estados:string[];controlado_por?:'gm'|'fuente';controlados?:{id:string;nombre:string;turno:boolean;acciones:Accion[];/** Su propia invocación: la maneja entera en su turno. */invocada?:boolean;restantes?:number;derribado?:boolean;vida?:number;max_vida?:number;movimiento_restante?:number;alcanzables?:Record<string,number>}[]};acciones:Accion[];/** Sus habilidades de invocar, con la configuración que necesita la ventana. */invocaciones?:{id:string;nombre:string;config:InvocacionEditor}[];/** Su invocación esperando a que la pantalla del GM la valide. */solicitud_invocacion?:{id:string;habilidad:string}|null;invocacion_rechazada?:{id:string;motivo:string}|null;objetivos:(FichaTablero&{caido:boolean})[];dados:TiradaVisual[];resultado?:string;tablero?:{columnas:number;filas:number};alcanzables?:Record<string,number>;movimiento_restante?:number;registro?:string[];ocular?:import('../../../lib/combate').VistaOcular|null;
 /** Dimensión de bolsillo en la que está tu personaje y quién está en otro tablero. */dimension?:{nombre:string;oxigeno?:number;turnos_restantes?:number};en_otras_dimensiones?:{nombre:string;donde:string}[]};
type Sel={antorcha?:'encender'|'soltar'|'recoger';rumbo?:import('../../../lib/vision').DireccionOcular;objetivo?:string;centro?:Posicion|null;forzar?:boolean;respuesta?:string;potenciadores?:EleccionPotenciador[];controlado?:string;habilidad?:string;propuesta?:PropuestaInvocacion};
export default function CombateJugador(){
 const dialogo=useDialogo();
 const[centro,setCentro]=useState<Posicion|null>(null);
 const[encuentros,setEncuentros]=useState<Encuentro[]>([]),[seleccion,setSeleccion]=useState<{combate_id:string;actor_id:string}|null>(null),[estado,setEstado]=useState<Estado|null>(null),[error,setError]=useState(''),[ocupado,setOcupado]=useState(false),[cargando,setCargando]=useState(true),[objetivo,setObjetivo]=useState(''),[accion,setAccion]=useState(''),[potenciando,setPotenciando]=useState<{id:string;sel:Sel;tecnica:Accion;version:number}|null>(null),[moviendo,setMoviendo]=useState(false),[forzar,setForzar]=useState(false),[tirada,setTirada]=useState<{id:string;dados:TiradaVisual[];resultado?:string}|null>(null);
 const [errorAccion,setErrorAccion]=useState('');
 const bloqueo=useRef(false),consulta=useRef(0),estadoRef=useRef<Estado|null>(null);
 // Invocación: la ventana abierta (id de la habilidad), mover a la criatura propia y el último rechazo ya leído.
 const [invocando,setInvocando]=useState<string|null>(null),[moverCriatura,setMoverCriatura]=useState(false),[rechazoVisto,setRechazoVisto]=useState('');
 const [conexion,setConexion]=useState('conectando');
 // Inventario privado: se consulta solo para quien lo abre y no pasa por la sincronización del combate.
 const [inventario,setInventario]=useState<ContextoEquipo|null>(null),[mochila,setMochila]=useState<ContextoEquipo|null>(null),[fijados,setFijados]=useState<string[]>([]);
 const solicitud=seleccion?{combate_id:seleccion.combate_id,actor_id:seleccion.actor_id}:null;
 const segura=useAccionSegura<Estado>({clave:'jugador:'+seleccion?.combate_id+':'+seleccion?.actor_id,
  enviar:comando=>consultarCombateJugador(comando),
  consultar:action_id=>consultarCombateJugador({...seleccion,operacion:'consultar_accion',action_id}),
  recuperar:()=>consultarCombateJugador({...seleccion}),
  onRecuperado:e=>{++consulta.current;aplicar(e);setError('');bloqueo.current=false;setOcupado(false);}
 });
 const bloqueado=ocupado||segura.pendiente;

 function aplicar(e:Estado){
  if(estadoRef.current?.id===e.id&&estadoRef.current.actor.id===e.actor.id&&estadoRef.current.version>e.version)return;
  if(estadoRef.current&&estadoRef.current.evento_visual?.id!==e.evento_visual?.id)e=recibirEvento(e);
  estadoRef.current=e;setEstado(e);setObjetivo(old=>e.objetivos.some(x=>x.id===old)?old:'');
  if(e.propios)setEncuentros(old=>old.map(x=>x.id===e.id?{...x,fase:e.fase,personajes:e.propios!}:x));
 }
 const cargar=useCallback(async(recuperar=false)=>{
  if(bloqueo.current)return false;
  const numero=consulta.current;
  try{
   if(seleccion){
    const actual=estadoRef.current;
    const e=await consultarCombateJugador({...seleccion,version:!recuperar&&actual?.id===seleccion.combate_id&&actual.actor.id===seleccion.actor_id?actual.version:undefined});
    if(numero!==consulta.current||bloqueo.current)return;
    if(!e.sin_cambios)aplicar(e);
   }else{
    const lista=await consultarCombateJugador();if(numero!==consulta.current||bloqueo.current)return;setEncuentros(lista.encuentros);
   }
   setError('');
  }catch(e){if(numero===consulta.current)setError(mensajeError(e,'No se pudo cargar.'));}
  finally{if(numero===consulta.current)setCargando(false);}
 },[seleccion]);
 const refrescar=useSincronizacionCombate(cargar,seleccion?.combate_id,true,setConexion);
 useEffect(()=>{refrescar();return()=>{++consulta.current;};},[cargar,refrescar]);
 useEffect(()=>{setMoviendo(false);setMoverCriatura(false);setForzar(false);setCentro(null);},[estado?.actual_id,seleccion?.actor_id]);
 async function ejecutar(operacion:string,accion_id?:string,destino?:Posicion,sel?:Sel){if(!seleccion||!estado||bloqueo.current)return;if(operacion==='actuar'&&estado.espejo?.confirmar){const t=estado.objetivos.find(o=>o.id===(sel?.objetivo??(sel?.centro?'':objetivo)));if(t&&t.bando==='enemigo'&&t.id!==estado.actor.id&&!(await dialogo.confirmar({titulo:'¿Atacar?',mensaje:`¿Atacar a ${t.nombre}?`,aceptar:'Atacar'})))return;}bloqueo.current=true;const numero=++consulta.current;setOcupado(true);setErrorAccion('');try{const elegida=(sel?.controlado?estado.actor.controlados?.find(x=>x.id===sel.controlado)?.acciones:estado.acciones)?.find(a=>a.id===accion_id)?.efecto;const propia=esAccionPropia(accion_id||'',elegida);const next:Estado=await segura.ejecutar({...seleccion,version:estado.version,operacion,accion_id,objetivo_id:propia?(sel?.controlado||estado.actor.id):(sel?.objetivo??(sel?.centro?'':objetivo)),forzar:sel?.forzar??forzar,destino,rumbo:sel?.rumbo,centro:sel?.centro===null?undefined:sel?.centro||centro||undefined,respuesta:sel?.respuesta,potenciadores:sel?.potenciadores,controlado_id:sel?.controlado,habilidad_id:sel?.habilidad,propuesta:sel?.propuesta,antorcha:sel?.antorcha},operacion==='mover'?'movimiento':operacion==='pasar'?'fin de turno':operacion==='antorcha'?'antorcha':'acción');if(numero!==consulta.current)return;aplicar(next);if(next.dados.length||next.resultado)setTirada({id:next.evento_visual?.id||String(next.version),dados:next.dados,resultado:next.resultado});}catch(e){if(numero===consulta.current)setErrorAccion(mensajeError(e,'No se pudo actuar.'));}finally{if(numero===consulta.current){bloqueo.current=false;setOcupado(false);refrescar();}}}
 const puede=!!estado?.es_turno&&estado.actor.vida>0&&!estado.solicitud_invocacion;
 const criaturaEnTurno=estado?.actor.controlados?.find(x=>x.turno&&x.invocada);
 const invocacionAbierta=invocando?estado?.invocaciones?.find(x=>x.id===invocando):undefined;
 const legendariaFuera=!puede&&!!estado?.puede_legendaria;
 const cupo=estado&&(estado.actor.presupuesto||(estado.actor.stats?presupuestoEstimado(estado.actor.stats,estado.actor.accion_usada):null));
 const accionElegida=estado?.acciones.find(a=>a.id===accion);
 const bloqueoElegida=estado&&accionElegida?bloqueoAccion(accionElegida,estado.actor,puede,cupo,forzar,legendariaFuera):undefined;
 const puedeAccion=!!accionElegida&&!bloqueoElegida&&!potenciando;
 function motivoLanzamiento(tecnica:Accion,sel:Sel){
  if(!estado||estado.fase!=='en_curso')return 'El encuentro ya no está en curso.';
  const actor=sel.controlado?estado.actor.controlados?.find(x=>x.id===sel.controlado):undefined;
  const bloqueo=sel.controlado?(actor?.turno?undefined:'Espera el turno de la criatura.'):
   bloqueoAccion(tecnica,estado.actor,puede,cupo,sel.forzar??forzar,legendariaFuera);
  if(bloqueo)return bloqueo;
  const t=estado.objetivos.find(f=>f.id===sel.objetivo),a=estado.objetivos.find(f=>f.id===(actor?.id||estado.actor.id));
  if(!requiereFichaApuntada(tecnica.efecto))return a&&estado.tablero?bloqueoAreaApuntada(tecnica.efecto,{...a,capa:capaFicha(a)},estado.objetivos.map(f=>({...f,capa:capaFicha(f)})),sel.centro||t?.posicion,estado.tablero,estado.mapa,tecnica.bloqueos_objetivo,estado.espejo?.reflejado):undefined;
  if(!t||!a)return 'Elige un objetivo visible en el tablero.';
  return tecnica.bloqueos_objetivo?.[t.id]||bloqueoObjetivoApuntado(tecnica.efecto,{...a,capa:capaFicha(a)},{...t,capa:capaFicha(t)},estado.mapa,tecnica.objetivos_excepcion?.includes(t.id));
 }
 function lanzar(id:string,sel:Sel={}){
  if(!estado||bloqueado||potenciando)return;
  setErrorAccion('');
  const controlado=sel.controlado?estado.actor.controlados?.find(x=>x.id===sel.controlado):undefined;
  const tecnica=(controlado?controlado.acciones:estado.acciones).find(a=>a.id===id);
  if(!tecnica){if(id==='guardia'&&puede)void ejecutar('actuar',id);return;}
  const orden={...sel,objetivo:sel.objetivo??objetivo,centro:sel.centro??centro,forzar};
  const motivo=motivoLanzamiento(tecnica,orden);
  if(motivo){setErrorAccion(motivo);return;}
  if(id.startsWith('invocar:')&&!sel.controlado){setInvocando(id.slice('invocar:'.length));return;}
  if(!estado.actor.rafaga&&tecnica.potenciadores?.some(p=>!p.recurso||p.recurso.saldo>=p.recurso.min)){
   setPotenciando({id,tecnica,version:estado.version,sel:orden});return;
  }
  void ejecutar('actuar',id,undefined,orden);
 }
 const tecnicaPotenciada=potenciando&&(potenciando.sel.controlado?estado?.actor.controlados?.find(x=>x.id===potenciando.sel.controlado)?.acciones:estado?.acciones)?.find(a=>a.id===potenciando.id);
 const bloqueoPotenciado=potenciando&&(tecnicaPotenciada?motivoLanzamiento(tecnicaPotenciada,potenciando.sel):'El combate cambió y esta técnica ya no está disponible.');
 const eventoDados=estado?.evento_visual?.dados?.length?estado.evento_visual:undefined;
 const enCurso=estado?.fase==='en_curso';
 useEffect(()=>{setFijados(leerFijados(seleccion?.actor_id||''));setInventario(null);},[seleccion?.actor_id]);
 // Consumibles de la barra: se leen al empezar cada turno propio (lectura privada, sin eventos para el resto).
 useEffect(()=>{
  if(!solicitud||!enCurso){setMochila(null);return;}
  let vivo=true;consultarEquipo({...solicitud,consultar:true}).then(c=>{if(vivo)setMochila(c);},()=>{if(vivo)setMochila(null);});
  return()=>{vivo=false;};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[seleccion?.combate_id,seleccion?.actor_id,enCurso,estado?.es_turno]);
 const consumibles=mochila?consumiblesBarra(mochila.fuentes,fijados):[];
 async function abrirInventario(){
  if(!solicitud||bloqueo.current)return;
  try{setInventario(await consultarEquipo({...solicitud,consultar:true}));}catch(e){setError(mensajeError(e,'No se pudo abrir el inventario.'));}
 }
 async function usarConsumible(piezaId:string){
  if(!solicitud||!estado||bloqueo.current)return;
  bloqueo.current=true;const numero=++consulta.current;setOcupado(true);setError('');
  try{
   const ctx=await consultarEquipo({...solicitud,consultar:true});
   const nombre=mochila?.fuentes.find(f=>f.id===piezaId)?.nombre;
   const pieza=ctx.fuentes.find(f=>f.id===piezaId)||ctx.fuentes.find(f=>f.consumible&&f.nombre===nombre);
   const accion=pieza?.acciones?.find(a=>!a.bloqueada);
   if(!pieza||!accion)throw Error('Este objeto ya no está disponible.');
   const objetivo_id=objetivo&&ctx.objetivos?.some(o=>o.id===objetivo)?objetivo:solicitud.actor_id;
   setMochila(await consultarEquipo({...solicitud,combate_esperado:ctx.combate_id,version:ctx.version,firma:ctx.firma,operacion:'usar_objeto',objeto_id:pieza.id,efecto_id:accion.id,objetivo_id}));
  }catch(e){if(numero===consulta.current)setError(mensajeError(e,'No se pudo usar el objeto.'));}
  finally{if(numero===consulta.current){bloqueo.current=false;setOcupado(false);refrescar();}}
 }
 function elegirPersonaje(combate_id:string,p:Encuentro['personajes'][number]){++consulta.current;estadoRef.current=null;setSeleccion({combate_id,actor_id:p.id});setEstado(null);setObjetivo('');setAccion('');setTirada(null);setPotenciando(null);setErrorAccion('');localStorage.setItem('personaje_activo_id',p.personaje_id);}
 // Tab: siguiente personaje propio del mismo encuentro (party).
 const party=encuentros.find(e=>e.id===seleccion?.combate_id)?.personajes||[];
 const siguiente=party.length>1&&seleccion?()=>{const i=party.findIndex(p=>p.id===seleccion.actor_id);elegirPersonaje(seleccion.combate_id,party[(i+1)%party.length]);}:undefined;
 return <main className="tactical-player"><div className="tactical-player-inner"><header><PantallaCombate/><h1 className="text-2xl font-bold">Campo de batalla</h1><p className="text-sm text-neutral-400">Elige tu personaje. Las acciones están debajo del tablero.</p></header>{estado?.progresion&&estado.progresion.length>0&&<details className="rounded border border-neutral-700 p-3">
  <summary>Progreso de habilidades, pasivas y objetos{estado.progresion.some(p=>p.pendiente)?' · Evolución disponible':''}</summary>
  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
   {estado.progresion.map((p,i,lista)=><li key={p.id} className="rounded border border-neutral-800 p-2">
    <strong>{p.nombre} · Nivel {p.nivel}</strong>
    {p.tipo==='objeto'&&(p.slot||lista.some(q=>q.id!==p.id&&q.nombre===p.nombre))&&
      <p className="text-xs text-neutral-400">{SLOTS.find(s=>s.clave===p.slot)?.nombre||`Copia ${lista.slice(0,i+1).filter(q=>q.nombre===p.nombre).length}`}</p>}
    <p className="text-sm text-neutral-400">{p.puntos}{p.siguiente!==undefined?` / ${p.siguiente}`:''} puntos {p.evoluciones.length>0?`· ${p.evoluciones.join(', ')}`:''}</p>
    {p.pendiente?.map(r=><button className="btn-ghost mr-2 mt-2" type="button" key={r.id}
      disabled={!estado.es_turno||estado.modo==='entrenamiento'||ocupado||segura.pendiente}
      onClick={async()=>{if(await dialogo.confirmar({titulo:'Elegir evolución',mensaje:`${p.nombre} evolucionará a ${r.nombre}.`,aceptar:'Evolucionar'}))void ejecutar('evolucion_creacion',p.id,undefined,{objetivo:r.id});}}>
      {r.nombre}
    </button>)}
   </li>)}
  </ul>
 </details>}{estado?.reaccion&&<MenuReaccion oferta={estado.reaccion} ocupado={ocupado||segura.pendiente} onDecidir={si=>void ejecutar(si?'aceptar_reaccion':'rechazar_reaccion')}/>}{!estado?.reaccion&&estado?.reaccion_esperando&&<EsperandoReaccion nombre={estado.reaccion_esperando}/>}<EstadoAccionCombate estado={segura.estado} revisando={segura.revisando} onComprobar={segura.comprobar} onReintentar={segura.reintentar} conexion={conexion}/>{error&&<p role="alert" className="text-red-400">{error}</p>}{cargando?<p>Buscando encuentros…</p>:!encuentros.length&&<p>El GM todavía no ha añadido tus personajes a un encuentro activo.</p>}<div className="tactical-encounters">{encuentros.flatMap(e=>e.personajes.map(p=><button key={`${e.id}:${p.id}`} disabled={bloqueado} aria-pressed={seleccion?.actor_id===p.id&&seleccion.combate_id===e.id} onClick={()=>elegirPersonaje(e.id,p)}><strong>{p.nombre}{p.es_turno&&e.fase==='en_curso'?' · Tu turno':''}</strong><small>{e.nombre} · {e.fase==='preparacion'?'Preparando':'En curso'}</small></button>))}</div>{estado&&<><div className={`tactical-turn-banner ${puede?'your-turn':''}`} role="status"><strong>{estado.fase==='finalizado'?'Combate finalizado':estado.fase==='preparacion'?'El GM está preparando el combate':puede?'TU TURNO · Elige una acción':estado.actual_id===null&&estado.niebla?'Turno fuera de tu vista':`Turno de ${estado.actual}`}</strong><span>Ronda {estado.ronda}</span></div>{estado.fase==='finalizado'&&<section className="p-4 border border-amber-600 rounded my-4"><h2>Encuentro terminado</h2><p>{estado.cierre?.motivo}</p><p>{estado.modo==='entrenamiento'?'Entrenamiento: tu campaña conserva sus recursos originales.':'El GM revisará las recompensas. Puedes ver tus entregas en Logros e historial.'}</p><a className="text-amber-300 underline" href="/ficha/logros">Ver mis recompensas</a></section>}{(estado.dimension||!!estado.en_otras_dimensiones?.length)&&<section className="rounded-lg border border-violet-700 bg-violet-950/40 p-3 my-2 text-sm" role="status">{estado.dimension&&<p><strong>Estás en {estado.dimension.nombre}.</strong>{estado.dimension.oxigeno!==undefined&&` Oxígeno: ${Math.max(0,estado.dimension.oxigeno)} turno(s)${estado.dimension.oxigeno<0?' — te estás asfixiando':''}.`}{estado.dimension.turnos_restantes!==undefined&&` Se cierra en ${estado.dimension.turnos_restantes} turno(s) del dueño.`}</p>}{!!estado.en_otras_dimensiones?.length&&<p className="text-neutral-300">En otro tablero: {estado.en_otras_dimensiones.map(x=>`${x.nombre} (${x.donde})`).join(', ')}.</p>}</section>}{estado.luz&&estado.fase==='en_curso'&&<PanelAntorcha antorcha={estado.actor.antorcha} puede={puede} ocupado={bloqueado} onAccion={a=>void ejecutar('antorcha',undefined,undefined,{antorcha:a})}/>}{estado.objetivos.every(o=>o.posicion)?<TableroCombate luz={estado.luz} onAtaqueCiego={estado.luz&&puedeAccion?p=>void ejecutar('atacar_casilla',accion,undefined,{centro:p}):undefined} niebla={estado.niebla}
 rumbo={estado.objetivos.find(o=>o.id===(criaturaEnTurno?.id||estado.actor.id))?.rumbo}
 onGirar={estado.niebla&&(puede||criaturaEnTurno)&&!estado.reaccion&&!estado.reaccion_esperando&&!estado.solicitud_invocacion
  ?rumbo=>void ejecutar('girar',undefined,undefined,{rumbo,controlado:criaturaEnTurno?.id}):undefined}
 reflejado={estado.espejo?.reflejado} ocular={estado.ocular} turnoPropio={puede} perspectiva={estado.actor.id} vidaPropia={estado.actor.controlados?.filter(x=>x.invocada).map(x=>x.id)} mapa={estado.mapa} key={estado.id+':'+estado.actor.id} habilidad={accionElegida?.efecto} bloqueoHabilidad={bloqueoElegida} bloqueosObjetivo={accionElegida?.bloqueos_objetivo} objetivosExcepcion={accionElegida?.objetivos_excepcion} lanzador={moverCriatura&&criaturaEnTurno?criaturaEnTurno.id:estado.actor.id} centro={centro} puedeApuntar={puedeAccion} onApuntar={(p,id)=>{setCentro(p);setObjetivo(id||'');}} evento={estado.evento_visual} fichas={estado.objetivos} {...estado.tablero} actual={estado.actual_id} objetivo={objetivo} moviendo={(moviendo&&puede)||(moverCriatura&&!!criaturaEnTurno)} alcanzables={moverCriatura&&criaturaEnTurno?criaturaEnTurno.alcanzables||{}:estado.alcanzables} ocupado={bloqueado} onObjetivo={setObjetivo} onMover={p=>{if(moverCriatura&&criaturaEnTurno){setMoverCriatura(false);void ejecutar('mover',undefined,p,{controlado:criaturaEnTurno.id});}else void ejecutar('mover',undefined,p);}} puedeEjecutar={puedeAccion} onEjecutar={sel=>{if(sel.objetivo)setObjetivo(sel.objetivo);if(sel.centro)setCentro(sel.centro);lanzar(accion,{...sel,objetivo:sel.objetivo??''});}}/>:<p role="status">El servidor de combate necesita actualizarse para mostrar el tablero.</p>}<BarraCombate
  actor={estado.actor} acciones={estado.acciones} avisoAccion={errorAccion} seleccion={accion} puede={puede} ocupado={bloqueado}
  legendariaFuera={legendariaFuera} onLevantarse={()=>void ejecutar('levantarse')}
  onSeleccion={id=>{setAccion(id);setCentro(null);setMoviendo(false);}}
  onResolver={id=>lanzar(id||accion)} onPasar={()=>void ejecutar('pasar')}
  onInventario={()=>void abrirInventario()} consumibles={consumibles} onConsumible={id=>void usarConsumible(id)} onSiguiente={siguiente}
  objetivo={estado.acciones.find(a=>a.id===accion)?.efecto.tablero?(centro?`Casilla ${centro.x+1}, ${centro.y+1}`:undefined):estado.objetivos.find(o=>o.id===objetivo)?.nombre}
  moviendo={moviendo} onMovimiento={()=>setMoviendo(v=>!v)} movimiento={estado.movimiento_restante??0}
  forzar={forzar} onForzar={setForzar}
  dados={eventoDados?.dados??tirada?.dados} tiradaId={eventoDados?.id??tirada?.id}
  nombreTirada={eventoDados?.accion||eventoDados?.nombre} resultado={eventoDados?eventoDados.resultado:tirada?.resultado}
/>{estado.espejo?.aviso&&<AvisoEspejo texto={estado.espejo.aviso}/>}{estado.actor.dominado&&<p className="mv-eco" role="status">{estado.actor.controlado_por==='fuente'?'Tu mente está controlada: un rival decide tus actos.':'Estás dominado: el GM decide tus actos.'}</p>}{potenciando&&<MenuPotenciador key={potenciando.id} accion={tecnicaPotenciada||potenciando.tecnica} ocupado={bloqueado} bloqueo={bloqueoPotenciado||undefined} onCancelar={()=>setPotenciando(null)} onConfirmar={el=>{if(bloqueoPotenciado)return;const p=potenciando;setPotenciando(null);void ejecutar('actuar',p.id,undefined,{...p.sel,centro:estado.version!==p.version&&requiereFichaApuntada(p.tecnica.efecto)?null:p.sel.centro,potenciadores:el.length?el:undefined});}}/>}{estado.actor.controlados?.filter(x=>x.turno).map(x=><section key={x.id} className="control-mental" aria-label={`Controlas a ${x.nombre}`}><h2>{x.invocada?`Turno de tu invocación: ${x.nombre}`:`Controlas a ${x.nombre}`}</h2><p>{x.invocada?`Vida ${x.vida}/${x.max_vida}${x.restantes!==undefined?` · se va en ${x.restantes} ${x.restantes===1?'turno':'turnos'}`:''}. Elige un objetivo en el tablero y una acción, muévela o termina su turno.`:'Elige un objetivo en el tablero y una acción. Sus PH y su Fatiga salen de su ficha.'}</p><div>{x.acciones.map(a=><button key={a.id} type="button" disabled={bloqueado} onClick={()=>lanzar(a.id,{objetivo,controlado:x.id})}>{a.nombre}</button>)}{x.invocada&&<>{x.derribado?<button type="button" disabled={bloqueado} onClick={()=>void ejecutar('levantarse',undefined,undefined,{controlado:x.id})}>Levantarse</button>:<button type="button" aria-pressed={moverCriatura} disabled={bloqueado||!(x.movimiento_restante||0)} onClick={()=>setMoverCriatura(v=>!v)}>{moverCriatura?'Elige casilla…':`Mover (${x.movimiento_restante||0})`}</button>}<button type="button" disabled={bloqueado} onClick={()=>{setMoverCriatura(false);void ejecutar('pasar',undefined,undefined,{controlado:x.id});}}>Terminar su turno</button></>}</div></section>)}{estado.solicitud_invocacion&&<section className="control-mental" role="status" aria-label="Invocación en curso"><h2>Invocando…</h2><p>La pantalla del GM está validando tu criatura. Aparecerá en el tablero en unos segundos.</p><div><button type="button" disabled={bloqueado} onClick={()=>void ejecutar('cancelar_invocacion')}>Cancelar invocación</button></div></section>}{estado.invocacion_rechazada&&estado.invocacion_rechazada.id!==rechazoVisto&&!estado.solicitud_invocacion&&<section className="control-mental" role="alert" aria-label="Invocación rechazada"><h2>La invocación no se completó</h2><p>{estado.invocacion_rechazada.motivo}</p><div><button type="button" onClick={()=>setRechazoVisto(estado.invocacion_rechazada!.id)}>Entendido</button></div></section>}{invocacionAbierta&&<VentanaInvocacion key={invocacionAbierta.id} titulo={invocacionAbierta.nombre} config={invocacionAbierta.config} nivel={estado.actor.stats?.nivel||1} disenar={invocacionAbierta.config.modo==='jugador_en_combate'} textoConfirmar="Invocar" nota="La pantalla del GM comprobará la clase y la pondrá en el tablero automáticamente. Se paga al aparecer." onCerrar={()=>setInvocando(null)} onConfirmar={async p=>{setInvocando(null);await ejecutar('invocar',undefined,undefined,{habilidad:invocacionAbierta.id,propuesta:p});}}/>}{estado.actor.voz&&<MenuVoz voz={estado.actor.voz} ocupado={ocupado||segura.pendiente} onResponder={r=>void ejecutar('responder_voz',undefined,undefined,{respuesta:r})} onResistir={()=>void ejecutar('resistir_voz')}/>}<ListaReacciones reacciones={estado.actor.reacciones||[]}/><VentanaInventario abierta={!!inventario} onCerrar={()=>setInventario(null)} titulo={`Inventario de ${estado.actor.nombre}`} consumibles={mochila?consumiblesBarra(mochila.fuentes,[]).map(c=>({id:c.nombre,nombre:c.nombre,cantidad:c.cantidad,imagen_url:c.imagen_url})):[]} fijados={fijados} onFijados={ids=>{setFijados(ids);guardarFijados(seleccion?.actor_id||'',ids);}}>{inventario&&solicitud&&<EditorEquipoCombate key={inventario.version} contexto={inventario} solicitud={solicitud} onCerrar={()=>setInventario(null)} onGuardado={async()=>{setInventario(null);refrescar();}}/>}</VentanaInventario>{!!estado.registro?.length&&<details className="tactical-public-log"><summary>Qué está pasando · Registro del combate</summary>{estado.registro?.map((l,i)=><p key={i}>{l}</p>)}</details>}</>}<MetricasCombate/></div></main>;
}
