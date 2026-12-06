"use client";
import FondoMapaProcedural from './FondoMapaProcedural';
import {NOMBRE_PISO,mapaDeCapa} from '../lib/pisos';
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import IconoYugen from './IconoYugen';
import {MarcaOcular,iconoOcular,marcasOculares} from './EstadosOculares';
import {aspectoEstadoOcular} from '../lib/estados';
import {Footprints, Crosshair, Shield, Swords, Sparkles, Backpack, ChevronLeft, ChevronRight, FlaskConical, Maximize, ZoomIn, Search, Dices, HeartPulse, X} from 'lucide-react';
import {AuraTransformacion} from './EfectosCombate';
import AnimacionesDelTablero from './AnimacionesDelTablero';
import CapaNubes from './CapaNubes';
import type {ZonaTablero} from '../lib/zonas';
import {tieneClipsVFX,type AnimacionEtapa} from '../lib/vfx';
import {precargarVFX} from '../lib/precarga-vfx';
import FichaAnimada from './FichaAnimada';
import {direccionVistaPatron,patronDelLanzador} from '../lib/patron-area';
import {origenDelBloque,bloqueDe,cabeHuella,casillasHuella,huellaDe,type Huella} from '../lib/huellas-combate';
import {distanciasFicha,rutaFicha,otrasHuellas,claveCasilla} from './huellas-tablero';
import {intensidadHerida} from '../lib/movimiento-visual';
import RetratoCombate from './RetratoCombate';
import FotoEncuadrada from './FotoEncuadrada';
import {imagenCreacion} from '../lib/arte-creacion';
import BandejaDados from './BandejaDados';
import SelectorModelosDados from './SelectorModelosDados';
import {DIRECCIONES_OCULARES,NOMBRE_DIRECCION,type DireccionOcular} from '../lib/vision';
import type {CampoVisual} from '../lib/combate';
import './niebla-combate.css';
import {CapaLuz,type VistaLuz} from './CapaLuz';
import {describirEfecto,describirRegla} from '../lib/descripciones';
import {HudOcular,MarcasOculares,PanelOcular,casillasDebiles,estiloOcular,lineaOcular} from './CapaOcular';
import {grupoBarra,alcanceVisibleEntreFichas,alcanceDesdeFicha,areaDesdeFicha,amenazaCuerpoACuerpo,planearAtaqueDeArea,areaAtaqueMovil,ataqueEnVuelo,BONO_DANO_PICADO,bloqueoPisosAccion,bloqueoAreaApuntada,bloqueoObjetivoApuntado,requiereFichaApuntada,bloqueoAccion,type VistaOcular,type MapaCombate,objetivoDelArea,type Accion,type PresupuestoAcciones,presupuestoEstimado,type Posicion,type EventoVisual,type CambioVida} from '../lib/combate';
import type {Efecto} from '../lib/creacion';
import type {TiradaVisual} from './AnimacionDados';
import {BarraVital} from './ui/Juego';
import {capaDe,capaFicha,CAPAS,esAccionPropia,objetivoValido,previsualizar,alcanzaCapa,resumenTurno,ranuraDeTecla,leerSegundoClic,guardarSegundoClic,vidaVisibleEnTablero,estaCaida,notaPendiente,marcarNota,TUTORIAL_ALCANCE,type Capa,type Instantanea,type Previsualizacion} from '../lib/combate-interfaz';
import '../app/ficha/jugador.css';
import './tablero-combate.css';
import './tablero-campo.css';
import './combate-hud.css';

const GIROS_MIRADA:Record<DireccionOcular,number>={n:0,ne:45,e:90,se:135,s:180,so:225,o:270,no:315};
const TERRENOS:Record<string,[string,string]>={libre:['Terreno abierto','Sin efecto'],muro:['Muro','Bloquea el paso y la visión'],dificil:['Terreno difícil','Cuesta 2 de movimiento'],cobertura:['Cobertura','+2 ARM contra ataques a distancia'],peligro:['Peligro','2 de daño al entrar']};

const eventosMostrados=new Set<string>();
const EVENTO_SEGUNDO_CLIC='yugen:segundo-clic';
/** Preferencia «confirmar con segundo clic», compartida por el tablero y la barra. Activa por defecto en pantallas táctiles. */
function useSegundoClic():[boolean,(v:boolean)=>void]{
 const [valor,setValor]=useState(false);
 useEffect(()=>{
  if(typeof window==='undefined')return;
  const leer=()=>setValor(leerSegundoClic(typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches));
  leer();window.addEventListener?.(EVENTO_SEGUNDO_CLIC,leer);return()=>window.removeEventListener?.(EVENTO_SEGUNDO_CLIC,leer);
 },[]);
 return [valor,v=>{guardarSegundoClic(v);setValor(v);if(typeof window!=='undefined')window.dispatchEvent?.(new Event(EVENTO_SEGUNDO_CLIC));}];
}
const anclaMovimiento=(f:FichaTablero,p:Posicion)=>origenDelBloque(f,f.posicion,bloqueDe(f,f.posicion,p));
const direccionValida=(f:FichaTablero,p:Posicion)=>{const b=bloqueDe(f,f.posicion,p);return !!(b.x||b.y);};
const editable=(t:EventTarget|null)=>typeof HTMLElement!=='undefined'&&t instanceof HTMLElement&&(t.isContentEditable||!!t.closest('input,select,textarea'));
export type FichaTablero={vfx?:AnimacionEtapa;id:string;nombre:string;bando:string;vida?:number;max_vida?:number;caido?:boolean;imagen_url?:string;estados?:string[];
 /** Capa calculada por el motor y estados con icono (las fichas antiguas solo traen nombres). */
 capa?:Capa;estados_detalle?:EstadoBarra[];posicion:Posicion;huella?:Huella;huella_reserva?:Huella;rumbo?:DireccionOcular};
export function TableroCombate({fichas,columnas=12,filas=8,actual,objetivo,moviendo,alcanzables={},ocupado,onObjetivo,onMover,habilidad,lanzador,centro,onApuntar,puedeApuntar=false,evento,eventosVisuales,mapa,perspectiva,vidaPropia,onEjecutar,puedeEjecutar=false,bloqueoHabilidad,bloqueosObjetivo,objetivosExcepcion,seleccionaCasillas=false,ocular,turnoPropio=false,reflejado=false,niebla,rumbo,onGirar,zonas=[],luz,onAtaqueCiego}:{luz?:VistaLuz|null;
  /** Con iluminación: atacar una casilla que no se distingue (oscura o en penumbra) con la acción elegida. */
  onAtaqueCiego?:(p:Posicion)=>void;zonas?:ZonaTablero[];niebla?:CampoVisual;rumbo?:DireccionOcular;onGirar?:(direccion:DireccionOcular)=>void;reflejado?:boolean;ocular?:VistaOcular|null;turnoPropio?:boolean;fichas:FichaTablero[];columnas?:number;filas?:number;actual?:string|null;objetivo:string;moviendo:boolean;alcanzables?:Record<string,number>;ocupado:boolean;onObjetivo:(id:string)=>void;onMover:(p:Posicion)=>void;habilidad?:Efecto;lanzador?:string;centro?:Posicion|null;onApuntar?:(p:Posicion,id?:string)=>void;puedeApuntar?:boolean;evento?:EventoVisual;eventosVisuales?:readonly EventoVisual[];mapa?:MapaCombate;perspectiva?:string;vidaPropia?:readonly string[];
  /** Si existe, un clic sobre un objetivo válido ejecuta la acción (con «segundo clic» activo, el primero solo previsualiza). */
  onEjecutar?:(sel:{objetivo?:string;centro?:Posicion})=>void;puedeEjecutar?:boolean;bloqueoHabilidad?:string;bloqueosObjetivo?:Record<string,string>;objetivosExcepcion?:string[];seleccionaCasillas?:boolean}){
 const celdasVisibles=useMemo(()=>niebla?new Set(niebla.casillas):null,[niebla]);
 const subsueloVisible=useMemo(()=>new Set(niebla?.subsuelo||[]),[niebla]);
 const penumbra=useMemo(()=>new Set(niebla?.penumbra||[]),[niebla]);
 const [exploradas,setExploradas]=useState<Record<string,string>>({});
 useEffect(()=>{
  if(!celdasVisibles)return;
  setExploradas(anteriores=>{
   const nuevas={...anteriores};
   for(const clave of celdasVisibles)nuevas[clave]=mapa?.celdas[clave]||'libre';
   return nuevas;
  });
 },[celdasVisibles,mapa?.celdas]);
 // El dibujo de un mapa pintado llega solo para lo que se ve: se recuerda lo ya explorado.
 const [escenaVista,setEscenaVista]=useState<{id:string;suelos:Record<string,string>;piezas:Record<string,unknown>}|null>(null);
 useEffect(()=>{
  const e=mapa?.procedural?.escena;
  if(!celdasVisibles||!e||!mapa)return;
  setEscenaVista(previa=>{
   const base=previa?.id===mapa.id?previa:{id:mapa.id,suelos:{},piezas:{}};
   return {id:mapa.id,suelos:{...base.suelos,...e.suelos},piezas:{...base.piezas,...Object.fromEntries(e.piezas.map(x=>[x.id,x]))}};
  });
 },[celdasVisibles,mapa]);
 const mapaFondo=useMemo(()=>{
  const e=mapa?.procedural?.escena;
  if(!mapa||!e||!celdasVisibles||escenaVista?.id!==mapa.id)return mapa;
  return {...mapa,procedural:{...mapa.procedural!,escena:{...e,suelos:{...escenaVista.suelos,...e.suelos} as typeof e.suelos,piezas:Object.values({...escenaVista.piezas,...Object.fromEntries(e.piezas.map(x=>[x.id,x]))}) as typeof e.piezas}}};
 },[mapa,celdasVisibles,escenaVista]);
 const [vistaCompleta,setVistaCompleta]=useState(true);
 const ventanaMapa=useRef<HTMLDivElement>(null);
 const posicionAmpliada=useRef({left:0,top:0});
 useLayoutEffect(()=>{
  ventanaMapa.current?.scrollTo(vistaCompleta?{left:0,top:0}:posicionAmpliada.current);
 },[vistaCompleta]);
 function alternarMapa(){
  const ventana=ventanaMapa.current;
  if(!vistaCompleta&&ventana)posicionAmpliada.current={left:ventana.scrollLeft,top:ventana.scrollTop};
  setVistaCompleta(v=>!v);
 }
 const [mostrarTechos,setMostrarTechos]=useState(false);
 // Pisos (mapas de la Forja v4): se mira un piso a la vez; el de quien tiene el turno por defecto.
 const conPisos=!!mapa?.pisos,pisoTurno=conPisos?(()=>{const f=fichas.find(x=>x.id===actual);return f?capaFicha(f):'suelo';})():'suelo';
 // La elección manual dura hasta que cambia el turno; después se vuelve al piso de quien actúa.
 const [elegido,setElegido]=useState<{turno?:string|null;piso:Capa}|null>(null);
 const pisoVista:Capa=elegido&&elegido.turno===actual?elegido.piso:pisoTurno==='plano'?'suelo':pisoTurno;
 const setPisoVista=(piso:Capa)=>setElegido({turno:actual,piso});
 const enPisoVista=(f:FichaTablero)=>!conPisos||(capaFicha(f)==='plano'?'suelo':capaFicha(f))===pisoVista;
 const conPiso=(p:Posicion,capa=pisoVista):Posicion=>conPisos?{...p,capa}:p;
 const [cambios,setCambios]=useState<CambioVida[]>([]);
 useEffect(()=>{
  if(!evento?.id||!evento.creado_en||Date.now()-(evento.recibido_en||evento.creado_en)>10000){setCambios([]);return;}
  if(!eventosMostrados.has(evento.id)){
   eventosMostrados.add(evento.id);if(eventosMostrados.size>200)eventosMostrados.delete(eventosMostrados.values().next().value!);
   setCambios(evento.cambios_vida||[]);

  }
  const timer=setTimeout(()=>setCambios([]),2600);return()=>clearTimeout(timer);
 },[evento?.id]);
 const [destino,setDestino]=useState<Posicion|null>(null),[hover,setHover]=useState<Posicion|null>(null),[cursor,setCursor]=useState<Posicion|null>(null),tableroRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{const v=habilidad?.vfx;precargarVFX([v?.lanzamiento,v?.recorrido,v?.impacto,...(habilidad?.transformacion?.etapas.flatMap(e=>[e.vfx?.entrada,e.vfx?.aura])||[])]);},[habilidad?.id,habilidad?.vfx,habilidad?.transformacion]);
 const origen=fichas.find(f=>f.id===lanzador),t=!moviendo?habilidad?.tablero:undefined;
 const patron=patronDelLanzador(t),apuntaPatron=patron&&t?.patron?.orientacion==='apuntar';
 const capaOrigen=origen?capaFicha(origen):'suelo',mapaOrigen=mapaDeCapa(mapa,capaOrigen);
 const individual=!!t&&!seleccionaCasillas&&requiereFichaApuntada(habilidad);
 const motivoFicha=(f:FichaTablero)=>{
  if(!habilidad||!origen)return;
  if(estaCaida(f)&&habilidad.efecto!=='curacion')return 'El objetivo está fuera de combate.';
  return bloqueosObjetivo?.[f.id]||bloqueoObjetivoApuntado(habilidad,{...origen,capa:capaOrigen},{...f,capa:capaFicha(f)},mapa,objetivosExcepcion?.includes(f.id));
 };
 const fichaValida=(f:FichaTablero)=>!!origen&&(!celdasVisibles||casillasHuella(f,f.posicion).some(p=>celdasVisibles.has(claveCasilla(p))))&&!motivoFicha(f);
 const motivoAreaEn=(p:Posicion)=>habilidad&&origen?bloqueoAreaApuntada(habilidad,{...origen,capa:capaOrigen},fichas.map(f=>({...f,capa:capaFicha(f)})),p,{columnas,filas},mapa,bloqueosObjetivo,reflejado):undefined;
 const motivoArea=conPisos&&habilidad&&t&&t.origen_area!=='lanzador'?bloqueoPisosAccion(capaOrigen,pisoVista,habilidad):undefined;
 const portal=!!habilidad?.portal,desplazamiento=habilidad?.efecto==='desplazamiento'&&!portal;
 const tamanoLanzador=huellaDe(origen??{});
 const alcanceMovil=t?.origen_area==='aterrizaje'||t?.origen_area==='recorrido';
 const blancas=useMemo(()=>{
  if(!origen||!t)return new Set<string>();
  const dim={columnas,filas};
  if(patron){
   const seleccionables=new Set<string>();
   if(apuntaPatron)for(let y=0;y<filas;y++)for(let x=0;x<columnas;x++){
    if(direccionValida(origen,{x,y}))seleccionables.add(x+','+y);
   }
   return seleccionables;
  }
  if(desplazamiento){
   const anclas=Object.keys(distanciasFicha(origen,origen.posicion,fichas,columnas,filas,mapa,t.alcance));
   return new Set(anclas.flatMap(k=>{const [x,y]=k.split(',').map(Number);return casillasHuella(origen,{x,y}).map(claveCasilla);}));
  }
  const ocupadas=portal?new Set(otrasHuellas(origen,fichas,mapa).map(claveCasilla)):undefined;
  const reserva={huella:origen.huella_reserva??origen.huella};
  const libre=(p:Posicion)=>cabeHuella(reserva,anclaMovimiento(origen,p),dim,q=>!!ocupadas?.has(claveCasilla(q))||mapaOrigen?.celdas[claveCasilla(q)]==='muro');
  return new Set(alcanceDesdeFicha(origen,origen.posicion,t,dim)
   .filter(p=>(!portal||libre(p))&&alcanceVisibleEntreFichas(origen,origen.posicion,{},p,t.alcance,mapaOrigen)).map(claveCasilla));
 },[t,origen,fichas,columnas,filas,mapa,mapaOrigen,patron,apuntaPatron,desplazamiento,portal]);
 // Una ficha grande apunta por bloques. También se puede elegir una celda libre de un bloque con un objetivo válido.
 const objetivosPorBloque=new Map<string,FichaTablero>();
 if(individual&&origen&&tamanoLanzador.ancho*tamanoLanzador.alto>1){
  for(const f of fichas.filter(f=>enPisoVista(f)&&fichaValida(f)))for(const p of casillasHuella(f,f.posicion)){
   if(blancas.has(claveCasilla(p)))objetivosPorBloque.set(claveCasilla(bloqueDe(origen,origen.posicion,p)),f);
  }
 }
 const objetivoEnCelda=(p:Posicion,f?:FichaTablero)=>f||(origen&&objetivosPorBloque.get(claveCasilla(bloqueDe(origen,origen.posicion,p))));
 const anclaPatron=origen?.posicion;
 const punto:Posicion|null|undefined=apuntaPatron?direccionVistaPatron(anclaPatron,hover,centro):t?.origen_area==='lanzador'?origen?.posicion:centro||hover;
 const capaArea=punto?.capa??(t?.origen_area==='lanzador'?capaOrigen:pisoVista),mapaArea=mapaDeCapa(mapa,capaArea);
 const planArea=useMemo(()=>{
  if(!origen||!punto||!alcanceMovil||!t?.movimiento_lanzador)return undefined;
  try{
   const otras=otrasHuellas(origen,fichas,mapa);
   return planearAtaqueDeArea(origen,origen.posicion,punto,t,{columnas,filas},mapaOrigen,otras,{huella:origen.huella_reserva??origen.huella},reflejado);
  }catch{return undefined;}
 },[origen,punto?.x,punto?.y,alcanceMovil,t,columnas,filas,mapa,mapaOrigen,fichas,reflejado]);
 const area=useMemo(()=>{
  if(!t||!origen||!punto||desplazamiento||apuntaPatron&&!direccionValida(origen,punto))return [];
  if(portal)return casillasHuella(origen,anclaMovimiento(origen,punto));
  const dim={columnas,filas};
  if(alcanceMovil)return planArea?areaAtaqueMovil(origen,origen.posicion,punto,t,dim,planArea,mapaArea,reflejado):[];
  return areaDesdeFicha(origen,origen.posicion,punto,t,dim,mapaArea,reflejado);
 },[t,origen?.posicion.x,origen?.posicion.y,origen?.huella?.ancho,origen?.huella?.alto,punto?.x,punto?.y,columnas,filas,mapaArea,reflejado,apuntaPatron,alcanceMovil,desplazamiento,portal,planArea]);
 const afectadas=useMemo(()=>new Set(area.map(claveCasilla)),[area]);
 const victimas=useMemo(()=>origen&&t?fichas.filter(f=>{
  const posicion=f.id===origen.id&&planArea?planArea.destino:f.posicion;
  return (!conPisos||capaFicha(f)===capaArea)&&(!estaCaida(f)||habilidad?.efecto==='curacion')&&casillasHuella(f,posicion).some(p=>afectadas.has(claveCasilla(p)))
   &&objetivoDelArea(origen,f,habilidad!)&&alcanzaCapa(habilidad,capaFicha(f)).ok;
 }):[],[fichas,origen,t,afectadas,habilidad,conPisos,capaArea,planArea]);
 const pixelArt=tieneClipsVFX(evento?.vfx);
 const fichaObjetivo=fichas.find(f=>f.id===objetivo);
 // Con pisos apilados, en cada casilla manda la ficha del piso que se está mirando.
 const porCasilla=useMemo(()=>{
  const visible=(f:FichaTablero)=>Number(!conPisos||(capaFicha(f)==='plano'?'suelo':capaFicha(f))===pisoVista);
  return new Map([...fichas].sort((a,b)=>visible(a)-visible(b)).flatMap(f=>casillasHuella(f,f.posicion).map(p=>[claveCasilla(p),f] as const)));
 },[fichas,pisoVista,conPisos]);
 const casillas=useMemo(()=>Array.from({length:columnas*filas},(_,i)=>({x:i%columnas,y:Math.floor(i/columnas)})),[columnas,filas]);
 // Vista previa: ruta hasta la casilla bajo el cursor (o el destino elegido) y franja que quedaría al alcance cuerpo a cuerpo.
 const mueve=fichas.find(f=>f.id===lanzador)||fichas.find(f=>f.id===actual);
 const anclaCursor=mueve&&cursor?anclaMovimiento(mueve,cursor):null;
 const metaRuta=!moviendo?null:destino&&alcanzables[claveCasilla(destino)]?destino:anclaCursor&&alcanzables[claveCasilla(anclaCursor)]?anclaCursor:null;
 const ruta=useMemo(()=>mueve&&metaRuta?rutaFicha(mueve,mueve.posicion,metaRuta,fichas,columnas,filas,mapa,alcanzables):[],[mueve,metaRuta?.x,metaRuta?.y,columnas,filas,fichas,mapa,alcanzables]);
 const huellaDestino=useMemo(()=>new Set(mueve&&metaRuta?casillasHuella(mueve,metaRuta).map(claveCasilla):[]),[mueve,metaRuta?.x,metaRuta?.y]);
 const tamanoPaso=huellaDe(mueve??{}),pasoGrande=tamanoPaso.ancho>1||tamanoPaso.alto>1;
 const amenaza=useMemo(()=>{
  const s=new Set<string>();if(!moviendo||!mueve)return s;
  const anclas=metaRuta?[metaRuta]:[mueve.posicion,...Object.keys(alcanzables).map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};})];
  const mapaMovimiento=mapaDeCapa(mapa,capaFicha(mueve));
  for(const p of anclas)for(const q of amenazaCuerpoACuerpo(mueve,p,{columnas,filas},mapaMovimiento)){
   const k=claveCasilla(q);
   if(!alcanzables[claveCasilla(anclaMovimiento(mueve,q))]&&porCasilla.get(k)?.bando!==mueve.bando)s.add(k);
  }
  return s;
 },[moviendo,mueve,metaRuta?.x,metaRuta?.y,alcanzables,columnas,filas,mapa,porCasilla]);
 // Quien golpea embiste hacia el objetivo; se deduce del evento confirmado, sin reglas nuevas.
 const atacante=evento?.desde&&evento.hasta&&!evento.movimientos?.length&&(evento.desde.x!==evento.hasta.x||evento.desde.y!==evento.hasta.y)&&cambios.some(c=>c.delta<0)?porCasilla.get(`${evento.desde.x},${evento.desde.y}`):undefined;
 const enfocadaBruta=(cursor&&porCasilla.get(`${cursor.x},${cursor.y}`))||fichaObjetivo||fichas.find(f=>f.id===actual);
 const zonasVisibles=useMemo(()=>celdasVisibles?zonas.map(z=>({...z,celdas:z.celdas.filter(k=>celdasVisibles.has(k))})).filter(z=>z.celdas.length):zonas,[zonas,celdasVisibles]);
 const zonaEn=useMemo(()=>{const r=new Map<string,ZonaTablero>();for(const z of zonasVisibles)for(const k of z.celdas)if(!r.has(k))r.set(k,z);return r;},[zonasVisibles]);
 const claveCursor=cursor?claveCasilla(cursor):'';
 const zonaCursor=zonaEn.get(claveCursor);
 const terreno=cursor&&(!celdasVisibles||celdasVisibles.has(claveCursor))?TERRENOS[mapa?.celdas[claveCursor]||'libre']:undefined;
 // Al cambiar de actor o habilidad no conservamos un destino de la selección anterior.
 // «Segundo clic»: el primer toque deja la jugada pendiente (previsualizada); el segundo sobre lo mismo la ejecuta.
 const [segundoClic,setSegundoClic]=useSegundoClic(),[pendiente,setPendiente]=useState<string|null>(null);
 useEffect(()=>{setDestino(null);setHover(null);setPendiente(null);},[lanzador,habilidad?.id,moviendo]);
 const propio=fichas.find(f=>f.id===perspectiva),herida=intensidadHerida(propio?.vida,propio?.max_vida);
 const golpePropio=cambios.some(c=>c.id===perspectiva&&c.delta<0);
 // Capas: se deducen de los estados del motor. Al cambiar de capa se reproduce la transición (nubes, tierra, ondas, halo).
 const capas=useMemo(()=>new Map(fichas.map(f=>[f.id,capaFicha(f)])),[fichas]);
 const capasPrevias=useRef(new Map<string,Capa>()),[transiciones,setTransiciones]=useState<Record<string,string>>({});
 useEffect(()=>{
  const nuevas:Record<string,string>={};
  for(const [id,capa] of capas){const antes=capasPrevias.current.get(id);if(antes&&antes!==capa)nuevas[id]=`${antes}-${capa}-${Date.now()}`;capasPrevias.current.set(id,capa);}
  if(!Object.keys(nuevas).length)return;
  setTransiciones(t=>({...t,...nuevas}));const timer=setTimeout(()=>setTransiciones({}),950);return()=>clearTimeout(timer);
 },[capas]);
 const bandoPropio=propio?.bando||fichas.find(f=>f.id===lanzador)?.bando;
 // Quien está bajo tierra y no es de tu bando solo deja una marca: no se ve su nombre ni su vida.
 const oculto=(f?:FichaTablero)=>!!f&&capas.get(f.id)==='subsuelo'&&!!bandoPropio&&f.bando!==bandoPropio&&!ocular?.objetivos[f.id]?.revela_oculto&&!subsueloVisible.has(f.id);
 // Visión ocular: casillas desde las que golpear un punto débil y casillas que amenazan los enemigos vistos.
 const debiles=useMemo(()=>casillasDebiles(ocular,fichas,columnas,filas),[ocular,fichas,columnas,filas]);
 const [verAmenazas,setVerAmenazas]=useState(false);
 const amenazaOcular=useMemo(()=>new Set(ocular?.amenaza||[]),[ocular?.amenaza]);
 const visible=(f:FichaTablero)=>oculto(f)?{...f,nombre:'Marca bajo tierra',vida:undefined,max_vida:undefined}:
  {...f,...vidaVisibleEnTablero(f,!perspectiva||f.id===perspectiva||!!vidaPropia?.includes(f.id),ocular?.objetivos[f.id]?.detalle?.vida)};
 const enfocada=enfocadaBruta&&!oculto(enfocadaBruta)?visible(enfocadaBruta):undefined;
 // Tutorial contextual: la primera vez que aparece una capa o un tipo de alcance, una nota breve sobre el tablero.
 const clavesNota=useMemo(()=>[...new Set([...capas.values()].filter(c=>c!=='suelo').map(c=>'capa:'+c)),...(t?[t.origen_area==='lanzador'?'alcance:lanzador':'alcance:'+t.forma]:[])].filter(k=>k.startsWith('capa:')||TUTORIAL_ALCANCE[k.slice(8)]),[capas,t?.forma,t?.origen_area]);
 const [nota,setNota]=useState<string|null>(null);
 useEffect(()=>{setNota(notaPendiente(clavesNota));},[clavesNota.join('|')]);
 const textoNota=nota?.startsWith('capa:')?CAPAS[nota.slice(5) as Capa]?.tutorial:nota?TUTORIAL_ALCANCE[nota.slice(8)]:'';
 // Pulsación larga en móvil: muestra la previsualización sin ejecutar.
 const presion=useRef<{timer?:ReturnType<typeof setTimeout>;larga?:boolean}>({});
 const directo=!!onEjecutar&&!ocupado&&puedeEjecutar;
 // Ataque a ciegas: acciones de un objetivo contra casillas oscuras o en penumbra dentro de su alcance.
 const individualCiega=!!habilidad&&!moviendo&&habilidad.efecto==='dano'&&(!habilidad.tablero||habilidad.tablero.forma==='individual')&&!patron;
 const ciegaEn=(p:Posicion,f?:FichaTablero)=>{
  if(!onAtaqueCiego||!individualCiega||!origen||ocupado||!puedeEjecutar||motivoArea)return false;
  const k=`${p.x},${p.y}`;
  if(f&&!penumbra.has(k))return false;
  if(celdasVisibles?.has(k)&&!penumbra.has(k))return false;
  const alcance=habilidad?.tablero?.alcance??1;
  const b=bloqueDe(origen,origen.posicion,p);
  return Math.max(Math.abs(b.x),Math.abs(b.y))<=alcance;
 };
 const gasto={ph:habilidad?.coste_ph,fatiga:habilidad?.coste_fatiga};
 const vuelo=ataqueEnVuelo(capaOrigen,habilidad);
 const notaVuelo=vuelo==='picado'?`Picado: +${BONO_DANO_PICADO} de daño y aterrizas al resolver el ataque.`:vuelo==='distancia'&&!habilidad?.salvacion?'Ventaja para impactar desde el aire. Sigues en vuelo.':undefined;
 const ejecutarSi=(clave:string,accion:()=>void)=>{if(segundoClic&&pendiente!==clave){setPendiente(clave);return;}setPendiente(null);accion();};
 const bajoCursor=cursor?porCasilla.get(`${cursor.x},${cursor.y}`):undefined;
 // Previsualización de lo que hará el clic sobre la casilla o la ficha bajo el cursor (o la pendiente en móvil).
 const vista:Previsualizacion|null=useMemo(()=>{
  if(moviendo){
   if(!metaRuta)return null;
   const k=claveCasilla(metaRuta),coste=alcanzables[k],pasos=ruta.length-1;
   const titulo=pasos>0?`Mover ${pasos} ${pasos===1?'paso':'pasos'}`:'Mover';
   const lineas=[
    ...(coste!==pasos?[`Consume ${coste} ${coste===1?'punto':'puntos'} de movimiento.`]:[]),
    ...(pasoGrande?[`Cada paso usa tu huella de ${tamanoPaso.ancho} × ${tamanoPaso.alto}.`]:[]),
    'Conservas tu acción.',...(amenaza.size?['Rojo: casillas que quedarían a tu alcance cuerpo a cuerpo.']:[]),
   ];
   return {titulo,lineas,pista:segundoClic?(pendiente==='mov:'+k?'Toca otra vez para moverte.':'Toca para ver la ruta; otra vez para moverte.'):'Clic para moverte.'};
  }
  if(!habilidad||!origen||!onEjecutar)return null;
  if(t&&portal)return {titulo:habilidad.nombre,lineas:[`Hasta ${t.alcance} ${t.alcance===1?'casilla':'casillas'}`],pista:'Elige un bloque libre resaltado.'};
  if(t&&desplazamiento)return {titulo:habilidad.nombre,lineas:[`Hasta ${t.alcance} ${t.alcance===1?'paso':'pasos'} sin gastar movimiento.`],pista:'Elige una casilla libre resaltada.'};
  if(t){
   const sobre=individual&&cursor?objetivoEnCelda(cursor,bajoCursor):punto&&!apuntaPatron?porCasilla.get(claveCasilla(punto)):undefined;
   if((t.origen_area==='lanzador'&&!apuntaPatron)||!punto&&!(individual&&sobre))return null;
   const bloqueo=bloqueoHabilidad||(individual&&sobre?motivoFicha(sobre):motivoArea)
    ||(individual&&!sobre?'Elige una ficha para esta técnica.':!individual&&punto?motivoAreaEn(conPiso(punto,punto.capa??pisoVista)):undefined);
   const p=sobre&&individual?cursor||sobre.posicion:punto;
   const base=previsualizar({accion:habilidad.nombre,efecto:habilidad,objetivo:individual&&sobre?visible(sobre):undefined,victimas:punto?victimas.map(f=>visible(f).nombre):undefined,casillas:area.length,capa:sobre?capas.get(sobre.id):undefined,coste:gasto,segundoClic,pendiente:!!p&&pendiente==='cel:'+`${p.x},${p.y}`});
   return {...base,bloqueo:bloqueo||base.bloqueo,pista:bloqueo?'No se puede ejecutar.':base.pista,lineas:notaVuelo?[...base.lineas,notaVuelo]:base.lineas};
  }
  const f=bajoCursor||(pendiente?.startsWith('obj:')?fichas.find(x=>'obj:'+x.id===pendiente):undefined);
  if(!f||f.id===origen.id||esAccionPropia(habilidad.id||'',habilidad))return null;
  if(!objetivoValido(habilidad,origen,f))return {titulo:habilidad.nombre,lineas:[`${visible(f).nombre} no es un objetivo para esta acción.`],pista:'Clic para seleccionar.'};
  const base=previsualizar({accion:habilidad.nombre,efecto:habilidad,objetivo:visible(f),capa:capas.get(f.id),coste:gasto,segundoClic,pendiente:pendiente==='obj:'+f.id});
  const ojo=habilidad.efecto==='dano'?lineaOcular(ocular,f,origen.posicion):null;
  const bloqueo=bloqueoHabilidad||motivoFicha(f)||base.bloqueo;
  return {...base,bloqueo,pista:bloqueo?'No se puede ejecutar.':base.pista,lineas:[...base.lineas,...[ojo,notaVuelo].filter((x):x is string=>!!x)]};
 },[ocular,moviendo,metaRuta?.x,metaRuta?.y,alcanzables,amenaza,ruta.length,habilidad,origen,onEjecutar,t,apuntaPatron,desplazamiento,portal,pasoGrande,tamanoPaso.ancho,tamanoPaso.alto,punto?.x,punto?.y,victimas,area,capas,segundoClic,pendiente,bajoCursor,fichas,gasto.ph,gasto.fatiga,perspectiva,vidaPropia,bloqueoHabilidad,bloqueosObjetivo,cursor,individual,motivoArea,notaVuelo,mapa,capaOrigen]);
 function pulsar(p:Posicion,f?:FichaTablero){
  const k=claveCasilla(p);
  if(moviendo){
   const meta=mueve&&anclaMovimiento(mueve,p),clave=meta&&claveCasilla(meta);
   if(!meta||!clave||!alcanzables[clave]||ocupado||celdasVisibles&&!celdasVisibles.has(clave)||(f&&enPisoVista(f)&&f.id!==mueve?.id)){if(f)onObjetivo(f.id);return;}
   setDestino(meta);ejecutarSi('mov:'+clave,()=>{onMover(meta);setDestino(null);});return;
  }
  if(ciegaEn(p,f)){ejecutarSi('ciego:'+k,()=>onAtaqueCiego!(conPiso(p)));return;}
  if(t){
   if(f)onObjetivo(f.id);
   if(!puedeApuntar||bloqueoHabilidad||celdasVisibles&&!celdasVisibles.has(k))return;
   if(individual){
    const objetivo=objetivoEnCelda(p,f);
    if(!objetivo||!fichaValida(objetivo)||!blancas.has(k))return;
    const centro=conPiso(p,capaFicha(objetivo));
    onApuntar?.(centro,objetivo.id);
    if(directo)ejecutarSi('cel:'+k,()=>onEjecutar!({centro,objetivo:objetivo.id}));
    return;
   }
   const seleccionado=desplazamiento&&origen?anclaMovimiento(origen,p):p;
   if(!blancas.has(k)||motivoArea||celdasVisibles&&!celdasVisibles.has(claveCasilla(seleccionado)))return;
   const id=apuntaPatron||desplazamiento||portal||f&&!enPisoVista(f)?undefined:f?.id;
   if(motivoAreaEn(conPiso(seleccionado)))return;
   if(apuntaPatron)setHover(p);
   onApuntar?.(conPiso(seleccionado),id);
   if(directo&&(apuntaPatron||(t.origen_area!=='lanzador'&&!(f&&id&&!alcanzaCapa(habilidad,capaFicha(f)).ok))))ejecutarSi('cel:'+claveCasilla(seleccionado),()=>onEjecutar!({centro:conPiso(seleccionado),objetivo:id}));
   return;
  }
  if(!f)return;
  onObjetivo(f.id);
  if(directo&&!bloqueoHabilidad&&habilidad&&origen&&f.id!==origen.id&&!esAccionPropia(habilidad.id||'',habilidad)&&objetivoValido(habilidad,origen,f)&&!motivoFicha(f)&&alcanzaCapa(habilidad,capas.get(f.id)||'suelo').ok)
   ejecutarSi('obj:'+f.id,()=>onEjecutar!({objetivo:f.id}));
 }
 // Esc cancela la jugada pendiente del tablero.
 useEffect(()=>{
  if(typeof window==='undefined'||!pendiente)return;
  const tecla=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!editable(e.target)){setPendiente(null);setDestino(null);}};
  window.addEventListener?.('keydown',tecla);return()=>window.removeEventListener?.('keydown',tecla);
 },[pendiente]);
 const alcanceTexto=t?`${t.alcance} ${t.alcance===1?'casilla':'casillas'}${tamanoLanzador.ancho*tamanoLanzador.alto>1?` (${tamanoLanzador.ancho} × ${tamanoLanzador.alto} por casilla)`:''}`:'';
 const ayuda=moviendo?(segundoClic?'Toca una casilla azul para ver la ruta; otra vez para moverte.':'Pasa el cursor para ver la ruta y haz clic para moverte.'):
  bloqueoHabilidad|| (individual&&onEjecutar?(fichas.some(fichaValida)?`Alcance: ${alcanceTexto}. ${segundoClic?'Toca un objetivo resaltado dos veces.':'Haz clic en un objetivo resaltado.'}`:'Sin objetivos válidos al alcance.'):
  motivoArea|| (patron?(apuntaPatron?'Orienta el patrón desde tu ficha.':'Ejecuta el patrón desde la barra.'):t&&habilidad&&esAccionPropia(habilidad.id,habilidad)?'Ejecuta el área desde la barra.':t?`Alcance: ${alcanceTexto}. Elige una casilla resaltada.`:habilidad&&onEjecutar?'Elige un objetivo.':'Elige una acción o inspecciona una ficha del mapa.'));
 return <section style={{'--herida':herida,'--cols':columnas,'--rows':filas,...estiloOcular(ocular)} as CSSProperties} className={`tactical-field campo area-${t?.color||'azul'}`} aria-label="Tablero de combate">
  {perspectiva&&<div className="tactical-danger-border" aria-hidden="true"/>}
  {golpePropio&&<span key={evento?.id} className="tactical-player-hit" aria-hidden="true"/>}
  <header className="tactical-field-header">
   <div className="tactical-field-title"><Crosshair size={19} aria-hidden="true"/><div><strong>Mapa táctico</strong><small>{columnas} × {filas} casillas{conPisos?` · ${NOMBRE_PISO[pisoVista]||CAPAS[pisoVista].nombre}`:''}</small></div></div>
   <div className="tactical-field-tools">
    {conPisos&&<div className="tactical-pisos" role="group" aria-label="Piso que ves">{(['aire','suelo','subsuelo','agua'] as Capa[]).map(c=><button key={c} type="button" aria-pressed={pisoVista===c} onClick={()=>setPisoVista(c)} title={c==='suelo'?'Ver el suelo':`Ver ${NOMBRE_PISO[c].toLowerCase()}: lo que está ahí se ve completo y se puede apuntar a ese piso`}>{NOMBRE_PISO[c]}{fichas.some(f=>capaFicha(f)===c)&&c!==pisoVista?' •':''}</button>)}</div>}
    {(mapa?.procedural?.objetos?.some(o=>o.capa==='techos')||mapa?.procedural?.escena?.piezas.some(o=>o.pieza==='tejado'))&&<button type="button" className="tactical-roof-toggle" aria-pressed={mostrarTechos} onClick={()=>setMostrarTechos(v=>!v)}>{mostrarTechos?'Ocultar techos':'Mostrar techos'}</button>}
    {onEjecutar&&<label className="tactical-second-click" title="Si está activo, el primer clic solo previsualiza y el segundo ejecuta."><input type="checkbox" checked={segundoClic} onChange={e=>{setSegundoClic(e.target.checked);setPendiente(null);}}/> Confirmar con segundo clic</label>}
    <button type="button" className="arena-full" onClick={alternarMapa}>{vistaCompleta?<ZoomIn size={16} aria-hidden="true"/>:<Maximize size={16} aria-hidden="true"/>}{vistaCompleta?'Ampliar casillas':'Ver mapa completo'}</button>
   </div></header>
  {(onGirar||niebla)&&<div className="orientacion-tablero">
   {onGirar&&<div role="group" aria-label="Orientar mirada"><span>Mirada</span>{DIRECCIONES_OCULARES.map(d=><button key={d} type="button" aria-label={`Mirar al ${NOMBRE_DIRECCION[d]}`} title={NOMBRE_DIRECCION[d]} aria-pressed={rumbo===d} disabled={ocupado||rumbo===d} onClick={()=>onGirar(d)}><span aria-hidden="true" style={{transform:`rotate(${GIROS_MIRADA[d]}deg)`}}>↑</span></button>)}</div>}
   {niebla&&(luz?<small><i/> Iluminado <i/> Penumbra <i/> Oscuro{onAtaqueCiego?' · Con un ataque elegido, toca una casilla oscura para atacar a ciegas':''}</small>:<small><i/> Visible <i/> Explorado <i/> Desconocido</small>)}
  </div>}
  <div className="campo-escenario" onMouseLeave={()=>{setHover(null);setCursor(null);}}>
  {t&&!vista&&<div className="tactical-area-summary" role="status"><strong>{habilidad?.nombre}</strong><span>{punto?`${area.length} casillas · ${victimas.length} objetivos: ${victimas.map(f=>visible(f).nombre).join(', ')||'ninguno'}`:apuntaPatron?'Elige hacia dónde orientar el patrón.':t?.origen_area==='lanzador'?'Ejecútalo desde la barra: el área nace del atacante.':'Toca una casilla blanca para centrar el efecto.'}</span>{centro&&<button onClick={()=>onApuntar?.(centro)}>{apuntaPatron?'Dirección':'Centro'}: {centro.x+1}, {centro.y+1}</button>}</div>}
  <div ref={ventanaMapa} className={`tactical-scroll ${vistaCompleta?'is-completa':''}`}><div ref={tableroRef} onMouseMove={e=>{
   const r=e.currentTarget.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*columnas),y=Math.floor((e.clientY-r.top)/r.height*filas);
   if(x>=0&&y>=0&&x<columnas&&y<filas&&(cursor?.x!==x||cursor?.y!==y))setCursor({x,y});
  }} className={`tactical-board ${vistaCompleta?'arena-vista-completa':''} ${mapa?.procedural?'has-procedural-map':''}`}>
   {mapa?.procedural&&<FondoMapaProcedural mapa={mapaFondo!} techos={mostrarTechos} piso={pisoVista}/>}
   {ocular&&turnoPropio&&ocular.visiones[0].apariencia.velo>0&&<div className="ocular-velo" aria-hidden="true"/>}
   <CapaNubes zonas={zonasVisibles} columnas={columnas} filas={filas}/>
   <CapaLuz luz={luz} columnas={columnas} filas={filas}/>
   {casillas.map(p=>{const k=claveCasilla(p),anclaMov=moviendo&&mueve?anclaMovimiento(mueve,p):p,kMov=claveCasilla(anclaMov),f=porCasilla.get(k),zona=zonaEn.get(k),enVista=!celdasVisibles||celdasVisibles.has(k),vistaAnterior=exploradas[k],cubierta=!enVista&&!f,disponible=enVista&&moviendo&&(!celdasVisibles||celdasVisibles.has(kMov))&&!!alcanzables[kMov],fAccion=individual?objetivoEnCelda(p,f):undefined,enRango=enVista&&!bloqueoHabilidad&&blancas.has(k)&&(individual?!!fAccion&&fichaValida(fAccion):!motivoArea),enArea=enVista&&afectadas.has(k),elegida=!!destino&&claveCasilla(destino)===kMov,esCentro=centro?.x===p.x&&centro?.y===p.y,capa=f?capas.get(f.id)||'suelo':'suelo',oculta=capa==='subsuelo'&&!!bandoPropio&&f?.bando!==bandoPropio&&!ocular?.objetivos[f?.id||'']?.revela_oculto&&!subsueloVisible.has(f?.id||''),enEspera=pendiente===(moviendo?'mov:'+kMov:t?'cel:'+k:f?'obj:'+f.id:''),sombraObjetivo=!moviendo&&!!f&&f.id===objetivo&&capa==='aire',ancla=!!f&&f.posicion.x===p.x&&f.posicion.y===p.y,huellaAncha=!!f&&((f.huella?.ancho??1)>1||(f.huella?.alto??1)>1);
    const fichaVisible=f?visible(f):undefined;
    const caida=f&&estaCaida(f);
    const marcasFicha=f&&ancla&&!oculta&&!caida?marcasOculares(f.estados_detalle||[],f.vfx?.entrada):undefined;
    const faseOcular=marcasFicha?.fase,marcas=marcasFicha?.marcas,estadoOcular=marcas?.[0];
    const ciega=ciegaEn(p,f);
    return <button type="button" key={k} data-casilla={k} disabled={!f&&!ciega&&(ocupado||(!disponible&&!(t&&enRango&&puedeApuntar)))} aria-pressed={disponible?elegida:t?esCentro:f?objetivo===f.id:elegida} title={cubierta?(vistaAnterior?"Terreno explorado":"Sin explorar"):individual&&f?(bloqueoHabilidad||motivoFicha(f)|| (enRango?'Objetivo válido':undefined)):mapa?.celdas[k]} aria-label={cubierta?`Casilla ${p.x+1}, ${p.y+1} · ${vistaAnterior?"Explorada":"Desconocida"}`:f?oculta?`Marca en el suelo de algo bajo tierra, casilla ${p.x+1}, ${p.y+1}`:`${f.nombre}, ${f.bando==='jugador'?'aliado':'enemigo'}${capa!=='suelo'?`, en ${CAPAS[capa].nombre.toLowerCase()}`:''}${huellaAncha?`, huella ${f.huella?.ancho??1} por ${f.huella?.alto??1}, casilla ${p.x+1}, ${p.y+1}`:''}${fichaVisible?.vida!==undefined?`, vida ${fichaVisible.vida}/${fichaVisible.max_vida}`:''}${f.id===actual?', turno actual':''}${faseOcular?', Rei-Gan '+faseOcular.nombre:''}${marcas?.length?', '+marcas.map(m=>m.etiqueta).join(', '):''}${t?enRango?', objetivo disponible':', '+(bloqueoHabilidad||(individual?motivoFicha(f):motivoArea)||'no disponible'):''}`:`Casilla ${p.x+1}, ${p.y+1}${zona?`, dentro de ${zona.nombre}`:''}${debiles.has(k)?`, punto débil de ${debiles.get(k)}`:''}${disponible?`, ${alcanzables[kMov]} ${alcanzables[kMov]===1?'punto':'puntos'} de movimiento`:enRango?(fAccion?`, apunta a ${fAccion.nombre}`:', dentro del alcance'):''}`} className={`tactical-cell terrain-${(cubierta?vistaAnterior:mapa?.celdas[k])||'libre'} ${cubierta?(vistaAnterior?'niebla-explorada':'niebla-desconocida'):''} ${penumbra.has(k)?'luz-penumbra':''} ${ciega?'ataque-ciego':''} ${zona?`zona-celda zona-${zona.color}`:''} ${evento?.hasta?.x===p.x&&evento?.hasta?.y===p.y?'animation-'+(evento.animacion||'impacto'):''} ${enRango&&!apuntaPatron?'spell-range':''} ${individual&&enRango?'objetivo-disponible':''} ${enArea?'spell-area':''} ${esCentro?'spell-center':''} ${f?.id===lanzador&&t?'spell-origin':''} ${disponible?'reachable':''} ${amenaza.has(k)?'threat':''} ${cursor?.x===p.x&&cursor?.y===p.y?'cursor':''} ${ancla&&f?.id===bajoCursor?.id?'footprint-hover':''} ${elegida&&disponible?'destination':''} ${f&&!enPisoVista(f)?'otro-piso ':''}${f?`occupied ${f.bando==='jugador'?'ally':'enemy'} ${f.id===actual?'current':''} ${!t&&objetivo===f.id?'target':''} ${caida?'down':''} capa-${capa} ${oculta?'capa-oculta':''}`:''} ${enEspera?'pending':''} ${sombraObjetivo?'shadow-target':''} ${huellaAncha&&ancla?'footprint-anchor':''} ${huellaAncha?'footprint-occupied':''} ${huellaDestino.size>1&&huellaDestino.has(k)?'footprint-destination':''}`} onMouseEnter={()=>{if(individual)setCursor(p);if(apuntaPatron)setHover(p);else if(!centro)setHover(t&&enRango?p:null);}} onFocus={()=>{setCursor(p);if(!apuntaPatron&&t&&enRango&&!centro)setHover(p);}} onPointerDown={e=>{if(e.pointerType!=='touch')return;clearTimeout(presion.current.timer);presion.current.larga=false;presion.current.timer=setTimeout(()=>{presion.current.larga=true;setCursor(p);if(t&&enRango&&!centro)setHover(p);if(moviendo&&disponible)setDestino(anclaMov);},450);}}
     onPointerCancel={()=>{clearTimeout(presion.current.timer);presion.current.larga=false;}} onPointerUp={()=>clearTimeout(presion.current.timer)} onPointerLeave={()=>clearTimeout(presion.current.timer)} onContextMenu={e=>{if(presion.current.larga)e.preventDefault();}}
     onClick={()=>{if(presion.current.larga){presion.current.larga=false;return;}pulsar(p,f);}}>
    {f&&capa!=='suelo'&&<><span className="capa-sombra" aria-hidden="true"/>{ancla&&transiciones[f.id]&&<span key={transiciones[f.id]} className={`capa-transicion capa-transicion-${capa}`} aria-hidden="true"><i/><i/><i/></span>}</>}
    {ancla&&sombraObjetivo&&<span className="capa-punto" aria-hidden="true"><Crosshair size={16}/></span>}
    {evento?.hasta?.x===p.x&&evento?.hasta?.y===p.y&&evento.animacion!=='ninguna'&&!pixelArt&&<span key={'spell:'+evento.id} aria-hidden="true" className={`confirmed-spell spell-${evento.animacion||'impacto'}`}/>}
    {f&&ancla&&cambios.filter(c=>c.id===f.id).map(c=><span key={`${evento?.id}:${f.id}`} aria-hidden="true" className={`tactical-life-float ${c.delta<0?'damage':'healing'}`}>{c.delta>0?'+':'−'}{Number(Math.abs(c.delta).toFixed(2))}</span>)}
    {debiles.has(k)&&<span className="ocular-celda" title={`Punto débil de ${debiles.get(k)}`} aria-hidden="true"/>}
    {verAmenazas&&amenazaOcular.has(k)&&<span className="ocular-amenaza" aria-hidden="true"/>}
    {f&&ancla&&f.rumbo&&(niebla||onGirar)&&<span className="orientacion-ficha" aria-label={`Mira al ${NOMBRE_DIRECCION[f.rumbo]}`}><span aria-hidden="true" style={{transform:`rotate(${GIROS_MIRADA[f.rumbo]}deg)`}}>↑</span></span>}
    {f&&ancla&&!oculta&&<MarcasOculares objetivo={ocular?.objetivos[f.id]}/>}
    {f&&ancla?<FichaAnimada key={f.id} ficha={f} fichas={fichas} evento={evento} columnas={columnas} filas={filas} mapa={mapa}>{(()=>{const golpe=cambios.some(c=>c.id===f.id&&c.delta<0),cura=cambios.some(c=>c.id===f.id&&c.delta>0),embiste=atacante?.id===f.id,ref=embiste?evento?.hasta:evento?.desde,signo=embiste?1:-1,vida=`${Math.max(0,Math.min(100,100*(fichaVisible?.vida||0)/Math.max(1,fichaVisible?.max_vida||1)))}%`;
     return <><span key={golpe||cura||embiste?evento?.id:'reposo'} className={`ficha-cuerpo ${golpe?'golpeada':''} ${cura?'curada':''} ${embiste?'embiste':''}`} style={{'--lx':ref?signo*Math.sign(ref.x-f.posicion.x):0,'--ly':ref?signo*Math.sign(ref.y-f.posicion.y):0} as React.CSSProperties}>{!caida&&<AuraTransformacion id={f.vfx?.aura} escala={f.vfx?.escala}/>}<RetratoCombate nombre={f.nombre} src={f.imagen_url} circular/></span>
      {faseOcular&&<MarcaOcular fase icono={faseOcular.recurso} etiqueta={`Rei-Gan ${faseOcular.nombre}`} color={faseOcular.color}/>}
      {estadoOcular&&<MarcaOcular icono={estadoOcular.recurso} etiqueta={estadoOcular.etiqueta} color={estadoOcular.color} duracion={estadoOcular.restantes} extras={(marcas?.length||1)-1}/>}
      <span className="tactical-token-name">{f.nombre}</span>{fichaVisible?.vida!==undefined&&<span className="tactical-health"><span className="estela" style={{width:vida}}/><span style={{width:vida}}/></span>}{!caida&&!!f.estados_detalle?.length&&<span className="ficha-estados" aria-hidden="true">{f.estados_detalle.slice(0,3).map(e=><span key={e.id} className={`estado-${e.categoria||'narrativo'}`}><IconoYugen id={e.icono} size={11}/></span>)}{f.estados_detalle.length>3&&<b>+{f.estados_detalle.length-3}</b>}</span>}</>;})()}{f.id===actual&&<span className="tactical-turn-marker">◆</span>}{!estadoOcular&&!!f.estados?.length&&<span className="tactical-states" title={f.estados.join(', ')}>{f.estados.some(e=>e.includes('Derribado'))?'↘':`${f.estados.length} ✦`}</span>}{cambios.some(c=>c.id===f.id&&c.delta<0)&&<span key={evento?.id} className="tactical-hit-flash" aria-hidden="true"/>}<span className="tactical-token-danger" style={{opacity:intensidadHerida(fichaVisible?.vida,fichaVisible?.max_vida)}} aria-hidden="true"/></FichaAnimada>:disponible?<span className="tactical-move-step">{elegida?'✓':alcanzables[kMov]}</span>:esCentro?<Crosshair size={18}/>:f?null:<span className="tactical-coordinate">{mapa?.celdas[k]==='muro'?'■':mapa?.celdas[k]==='peligro'?'⚠':`${p.x+1}·${p.y+1}`}</span>}
    </button>;
   })}
  {ruta.length>1&&<svg className="campo-ruta" viewBox={`0 0 ${columnas*100} ${filas*100}`} preserveAspectRatio="none" aria-hidden="true"><polyline points={ruta.map(p=>`${p.x*100+50*tamanoPaso.ancho},${p.y*100+50*tamanoPaso.alto}`).join(' ')}/>{(()=>{const a=ruta[ruta.length-2],b=ruta[ruta.length-1],g=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;return <polygon points="-4,-26 34,0 -4,26" transform={`translate(${b.x*100+50*tamanoPaso.ancho} ${b.y*100+50*tamanoPaso.alto}) rotate(${g})`}/>;})()}</svg>}
  <AnimacionesDelTablero evento={evento} eventos={eventosVisuales} tablero={tableroRef} columnas={columnas} filas={filas}/>
  </div></div>
  {vista&&<div className={`campo-preview ${vista.bloqueo?'is-bloqueada':''}`} role="status" aria-live="polite"><strong>{vista.titulo}</strong>{vista.lineas.map((l,i)=><span key={i}>{l}</span>)}{vista.bloqueo&&<em>{vista.bloqueo}</em>}<small>{vista.pista}</small></div>}
  {moviendo&&!vista&&<div className="tactical-move-hint" role="status">Azul: puedes llegar. Rojo: quedaría a tu alcance cuerpo a cuerpo.</div>}
  {textoNota&&!vista&&<div className="campo-nota" role="note"><Sparkles size={15} aria-hidden="true"/><span>{textoNota}</span><button type="button" onClick={()=>{if(nota)marcarNota(nota);setNota(notaPendiente(clavesNota.filter(k=>k!==nota)));}}>Entendido</button></div>}
  {enfocada&&ocular?.objetivos[enfocada.id]&&<div className="campo-ocular" tabIndex={0}><PanelOcular nombre={enfocada.nombre} objetivo={ocular.objetivos[enfocada.id]} posicion={enfocada.posicion} origen={(fichas.find(f=>f.id===lanzador)||propio)?.posicion}/></div>}
  </div>

  <div className="campo-indicaciones"><span title={ayuda}>{ayuda}</span>
   {ocular?<HudOcular vista={ocular} turnoPropio={turnoPropio} verAmenazas={verAmenazas} onAmenazas={()=>setVerAmenazas(v=>!v)}/>:
    <span className="campo-leyenda"><i className="tactical-dot ally"/> Aliados <i className="tactical-dot enemy"/> Enemigos</span>}
  </div>
  <div className={`campo-info ${enfocada?enfocada.bando==='jugador'?'ally':'enemy':''}`}>
   {enfocada?<><RetratoCombate nombre={enfocada.nombre} src={enfocada.imagen_url}/><div className="campo-info-nombre"><small>{enfocada.bando==='jugador'?'Aliado':'Enemigo'}{enfocada.id===actual?' · en turno':''}{enfocada.id===objetivo?' · objetivo':''}</small><strong>{enfocada.nombre}</strong></div>
    {enfocada.vida!==undefined&&<div className="campo-info-vida"><small>Vida</small><strong>{Number(enfocada.vida.toFixed(1))}<i>/{enfocada.max_vida}</i></strong><span className="tactical-health"><span className="estela" style={{width:`${Math.max(0,Math.min(100,100*enfocada.vida/Math.max(1,enfocada.max_vida||1)))}%`}}/><span style={{width:`${Math.max(0,Math.min(100,100*enfocada.vida/Math.max(1,enfocada.max_vida||1)))}%`}}/></span></div>}
    <div className="campo-info-estados">{estaCaida(enfocada)?<span className="caido">Fuera de combate</span>:enfocada.estados_detalle?.length?<ChipsEstado estados={enfocada.estados_detalle}/>:enfocada.estados?.length?enfocada.estados.map(e=><span key={e}>{e}</span>):<small>Sin estados activos</small>}</div></>:<small>Pasa el cursor por una unidad para ver su estado.</small>}
   {zonaCursor&&<div className="campo-info-terreno campo-info-zona"><small>Zona · {zonaCursor.restantes} {zonaCursor.restantes===1?'turno':'turnos'}</small><strong>{zonaCursor.nombre}</strong><span>{zonaCursor.frase}</span></div>}
   {terreno&&<div className="campo-info-terreno"><small>Casilla {cursor!.x+1}·{cursor!.y+1}</small><strong>{terreno[0]}</strong><span>{terreno[1]}{moviendo&&alcanzables[`${cursor!.x},${cursor!.y}`]?` · ${alcanzables[`${cursor!.x},${cursor!.y}`]} de movimiento`:''}</span></div>}
  </div>
  <span className="sr-only" role="status">{cambios.map(c=>`${fichas.find(f=>f.id===c.id)?.nombre||'Participante'}: ${c.delta>0?'+':'−'}${Math.abs(c.delta)} de vida`).join('. ')}</span>
 </section>;
}
export type RecursoBarra={id:string;nombre:string;saldo:number;tope:number;color?:string};
export type EstadoBarra={id:string;clave?:string;nombre:string;icono:string;restantes:number;frase:string;categoria?:string};
export type ActorBarra={nombre:string;vida:number;max_vida:number;ph:number;fatiga:number;accion_usada:boolean;
 /** Ataque múltiple a medias: solo esa acción (otro disparo) sigue disponible. */
 rafaga?:{accion:string;nombre:string;total:number;restantes:number};
 /** Acciones que le quedan según el motor (lo ya gastado incluido). Sin él se estima con las estadísticas. */
 presupuesto?:PresupuestoAcciones;capa?:Capa;derribado?:boolean;agotado?:boolean;stats?:Record<string,number>;imagen_url?:string;estados?:string[];
 /** Estados con icono, duración y la frase del Yunque (tooltip). */
 estados_detalle?:EstadoBarra[];
 /** Recursos del catálogo (Carga Bioeléctrica, Furia…) con su nombre configurado. */
 recursos?:RecursoBarra[];
 /** Guardia configurada (concepto básico): nombre y frase. */
 guardia?:{nombre:string;frase:string}};
/** Consumible en la barra: pociones y pergaminos con su cantidad y enfriamiento. */
export type ConsumibleBarra={id:string;nombre:string;cantidad:number;detalle?:string;enfriamiento?:number;bloqueada?:string;imagen_url?:string};

/** Panel fijo del héroe que tiene el turno: retrato, recursos, estados y acción. Cambia con una transición corta. */
export function PanelHeroe({actor,phReal,puede}:{actor:ActorBarra;phReal:number;puede:boolean}){
 const maxPh=actor.stats&&Number.isFinite(actor.stats.ph)?actor.stats.ph:Math.max(phReal,0),maxFatiga=actor.stats?.fatiga||0;
 const estados=actor.estados||[],capa=actor.capa??capaDe(estados);
 return <div key={actor.nombre} className={`heroe-activo ${puede?'en-turno':''}`} aria-label={`Héroe activo: ${actor.nombre}`}>
  <div className="heroe-retrato"><RetratoCombate nombre={actor.nombre} src={actor.imagen_url} activo={puede}/><span className={`tactical-action-pip ${actor.accion_usada?'spent':''}`} title={actor.accion_usada?'Acción utilizada':'Una acción disponible'}>◆</span></div>
  <div className="heroe-datos">
   <strong className="heroe-nombre">{actor.nombre}{capa!=='suelo'&&<small className={`heroe-capa capa-${capa}`}>{CAPAS[capa].nombre}</small>}</strong>
   <BarraVital etiqueta="Vida" valor={Number(actor.vida.toFixed(1))} max={actor.max_vida} tipo="vida"/>
   <div className="heroe-reservas"><BarraVital etiqueta="PH" valor={phReal} max={maxPh} tipo="ph"/>{maxFatiga>0&&<BarraVital etiqueta="Fatiga" valor={actor.fatiga} max={maxFatiga} tipo="fatiga"/>}</div>
   {!!actor.recursos?.length&&<div className="heroe-recursos">{actor.recursos.map(r=><RecursoGemas key={r.id} r={r}/>)}</div>}
   {actor.estados_detalle?.length?<ChipsEstado estados={actor.estados_detalle} clase="heroe-estados heroe-estados--detalle"/>:
   <div className="heroe-estados">{estados.length?<>{estados.slice(0,3).map(e=><span key={e}>{e}</span>)}{estados.length>3&&<span title={estados.slice(3).join(', ')}>+{estados.length-3}</span>}</>:<small>{actor.accion_usada?'Acción utilizada':'Acción disponible'}</small>}</div>}
  </div>
 </div>;
}

/** Recurso del catálogo como gemas que se encienden (o barra si el tope es grande). */
function RecursoGemas({r}:{r:RecursoBarra}){
 const color={['--recurso' as string]:r.color||'var(--color-gold)'};
 return <div className="recurso-barra" style={color} role="meter" aria-label={r.nombre} aria-valuemin={0} aria-valuemax={r.tope} aria-valuenow={r.saldo} title={`${r.nombre}: ${r.saldo} / ${r.tope}`}>
  <span className="recurso-nombre">{r.nombre}</span>
  {r.tope<=10?<span className="recurso-gemas">{Array.from({length:r.tope},(_,i)=><i key={i} className={i<r.saldo?'llena':undefined}/>)}</span>
   :<span className="recurso-linea"><i style={{width:`${Math.round(100*r.saldo/Math.max(1,r.tope))}%`}}/></span>}
  <b>{r.saldo}</b>
 </div>;
}
function ArteRanura({src,respaldo}:{src?:string;respaldo:React.ReactNode}){
 return src ? <span className="tactical-slot-arte" aria-hidden="true"><FotoEncuadrada src={src} fallback={respaldo}/></span> : respaldo;
}

/** Lo que le queda en el turno: la principal (o «utilizada») y, si las tiene, adicionales y legendarias. */
function textoPresupuesto(actor:ActorBarra,cupo?:PresupuestoAcciones){
 const principal=actor.accion_usada?0:cupo?cupo.principal:1;
 const partes=[principal?`${principal} ${principal===1?'acción':'acciones'}`:'Acción utilizada'];
 if(cupo?.adicional)partes.push(`${cupo.adicional} ${cupo.adicional===1?'adicional':'adicionales'}`);
 if(cupo?.legendaria)partes.push(`${cupo.legendaria} ${cupo.legendaria===1?'legendaria':'legendarias'}`);
 return partes.join(' · ');
}
export function BarraCombate({legendariaFuera=false,restante,actor,acciones,avisoAccion,seleccion,onSeleccion,onResolver,onPasar,onInventario,objetivo,puede,ocupado,moviendo,onMovimiento,movimiento,forzar,onForzar,dados=[],tiradaId,nombreTirada,resultado,extras,onLevantarse,inventario,consumibles=[],onConsumible,onSiguiente}:{
 legendariaFuera?:boolean;restante?:PresupuestoAcciones;actor:ActorBarra;acciones:Accion[];avisoAccion?:string;seleccion:string;onSeleccion:(id:string)=>void;
 onResolver:(accionId?:string)=>void;onPasar:()=>void;onInventario:()=>void;objetivo?:string;puede:boolean;ocupado:boolean;moviendo:boolean;onMovimiento:()=>void;movimiento:number;forzar:boolean;onForzar:(v:boolean)=>void;
 dados?:TiradaVisual[];tiradaId?:string;nombreTirada?:string;resultado?:string;extras?:React.ReactNode;onLevantarse?:()=>void;inventario?:{nombre:string;detalle:string;titulo?:string;oculto?:boolean};
 consumibles?:ConsumibleBarra[];onConsumible?:(id:string)=>void;onSiguiente?:()=>void;
}){
 const [categoria,setCategoria]=useState('todas'),[busqueda,setBusqueda]=useState(''),[pagina,setPagina]=useState(0);
 const [enfoque,setEnfoque]=useState<string|null>(null),[pendiente,setPendiente]=useState<string|null>(null);
 const [columnas,setColumnas]=useState(5),[verDados,setVerDados]=useState(false);
 const catalogo=useRef<HTMLDivElement>(null),dialogoDados=useRef<HTMLDialogElement>(null);
 const [segundoClic]=useSegundoClic();
 useEffect(()=>{
  const lista=catalogo.current;
  if(!lista||typeof ResizeObserver==='undefined')return;
  const medir=new ResizeObserver(([entrada])=>{
   setColumnas(Math.max(3,Math.min(8,Math.floor((entrada.contentRect.width+6)/76))));
  });
  medir.observe(lista);
  return()=>medir.disconnect();
 },[]);
 useEffect(()=>{setPendiente(null);setEnfoque(null);},[actor.nombre,puede]);
 useEffect(()=>{
  if(pendiente==='guardia:guardia'&&seleccion!=='guardia'||
   pendiente?.startsWith('accion:')&&pendiente!=='accion:'+seleccion)setPendiente(null);
 },[seleccion,pendiente]);

 const phReal=Number.isFinite(actor.ph)?Math.max(0,Math.min(actor.ph,actor.stats?(Number.isFinite(actor.stats.ph)?actor.stats.ph:0):actor.ph)):0;
 const cupo=restante||actor.presupuesto||(actor.stats?presupuestoEstimado(actor.stats,actor.accion_usada):undefined);
 const motivoDe=(a:Accion)=>bloqueoAccion(a,{...actor,ph:phReal},puede,cupo,forzar,legendariaFuera);
 const motivoBasico=ocupado?'Resolviendo la acción.':!puede?'Espera a tu turno.':actor.rafaga?.restantes?'Termina la ráfaga.':actor.accion_usada||cupo?.principal===0?'Sin acciones principales.':undefined;
 const libre=!motivoBasico;
 const rafaga=actor.rafaga&&actor.rafaga.restantes>0?actor.rafaga:undefined;
 const grupos=[...new Set(acciones.map(a=>grupoBarra(a.efecto)).filter((g):g is string=>!!g))];
 const filtro=categoria.startsWith('grupo:')&&!grupos.includes(categoria.slice(6))?'todas':categoria;
 const normalizar=(valor:string)=>valor.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const consulta=normalizar(busqueda);
 type Ranura={id:string;tipo:'accion'|'guardia'|'consumible';propia:boolean;deshabilitada:boolean;motivo?:string};
 const guardia:Ranura={id:'guardia',tipo:'guardia',propia:true,deshabilitada:!libre,motivo:motivoBasico};
 const fichas=[
  ...acciones.filter(a=>{
   const grupo=grupoBarra(a.efecto);
   const familia=a.efecto.vision?'tecnicas':a.efecto.efecto==='dano'?'ataques':
    ['curacion','recuperar_ph','reducir_fatiga','estado'].includes(a.efecto.efecto)?'apoyo':'tecnicas';
   return (filtro==='todas'||filtro===familia||filtro==='grupo:'+grupo)&&normalizar(a.nombre).includes(consulta);
  }).map(a=>{
   const motivo=ocupado?'Resolviendo la acción.':motivoDe(a);
   return {nombre:a.nombre,
   ranura:{id:a.id,tipo:'accion',propia:esAccionDeBarra(a),deshabilitada:!!motivo,motivo} as Ranura,
   arte:a.efecto.imagen||imagenCreacion(a.ilustracion?.forja_id || /^(?:regla:)?(?:hab|pasiva|equipo):([^:]+)/.exec(a.id)?.[1], a.ilustracion?.imagen_url),
   icono:a.efecto.efecto==='dano'?<Swords/>:a.efecto.efecto==='curacion'?<HeartPulse/>:<Sparkles/>,
   cantidad:undefined,enfriamiento:a.enfriamiento,
   coste:rafaga?.accion===a.id?`Disparo ${rafaga.total-rafaga.restantes+1}/${rafaga.total}`:costeRanura(a),
  };}),
  ...(filtro==='todas'||filtro==='objetos'?consumibles.filter(c=>normalizar(c.nombre).includes(consulta)).map(c=>({
   nombre:c.nombre,
   ranura:{id:c.id,tipo:'consumible',propia:true,deshabilitada:!libre||!onConsumible||!!c.enfriamiento||!!c.bloqueada||c.cantidad<1,motivo:motivoBasico||c.bloqueada||(c.enfriamiento?`En recarga: ${c.enfriamiento} turnos.`:undefined)} as Ranura,
   arte:c.imagen_url,icono:<FlaskConical/>,cantidad:c.cantidad,enfriamiento:c.enfriamiento,
   coste:c.bloqueada?'No disponible':'Consumible',
  })):[]),
 ];
 const porPagina=columnas*2;
 const paginas=Math.max(1,Math.ceil(fichas.length/porPagina)),paginaActual=Math.min(pagina,paginas-1);
 const visibles=fichas.slice(paginaActual*porPagina,(paginaActual+1)*porPagina);
 const atajos=[...visibles.map(f=>f.ranura),guardia];

 function activar(r:Ranura){
  const clave=r.tipo+':'+r.id;
  setEnfoque(clave);
  if(r.deshabilitada)return;
  const ejecutarSi=(ejecutar:()=>void)=>{
   if(segundoClic&&pendiente!==clave){setPendiente(clave);return;}
   setPendiente(null);
   ejecutar();
  };
  if(r.tipo==='consumible'){ejecutarSi(()=>onConsumible?.(r.id));return;}
  if(seleccion!==r.id||moviendo)onSeleccion(r.id);
  if(r.propia)ejecutarSi(()=>onResolver(r.id));
  else setPendiente(null);
 }
 function cambiarPagina(valor:number){
  setPagina(valor);
  setEnfoque(null);
  setPendiente(null);
 }
 const teclas=useRef<(e:KeyboardEvent)=>void>(()=>{});
 useEffect(()=>{teclas.current=e=>{
  if(e.defaultPrevented||dialogoDados.current?.open||e.ctrlKey||e.metaKey||e.altKey||editable(e.target)||(e.target instanceof HTMLElement&&e.target.closest('dialog,[role=dialog]')))return;
  if(e.key==='Escape'){
   setPendiente(null);
   setEnfoque(null);
   if(moviendo)onMovimiento();
   else if(seleccion)onSeleccion('');
   return;
  }
  if(e.key==='Tab'&&onSiguiente&&!e.shiftKey&&(e.target===document.body||e.target===document.documentElement)){e.preventDefault();onSiguiente();return;}
  const i=ranuraDeTecla(e.key);
  if(i===null||e.repeat)return;
  if(atajos[i]){e.preventDefault();activar(atajos[i]);}
 };});
 useEffect(()=>{
  const capturar=(e:KeyboardEvent)=>teclas.current(e);
  window.addEventListener('keydown',capturar);
  return()=>window.removeEventListener('keydown',capturar);
 },[]);

 const instantanea=():Instantanea=>({vida:actor.vida,max_vida:actor.max_vida,ph:phReal,fatiga:actor.fatiga,accion_usada:actor.accion_usada,estados:actor.estados,capa:actor.capa??capaDe(actor.estados),movimiento});
 const turno=useRef<{nombre:string;inicio:Instantanea;ultimo:Instantanea}|null>(null),[resumen,setResumen]=useState<{nombre:string;lineas:string[]}|null>(null);
 useEffect(()=>{
  const previo=turno.current;
  if(previo&&(!puede||previo.nombre!==actor.nombre)){turno.current=null;setResumen({nombre:previo.nombre,lineas:resumenTurno(previo.inicio,previo.ultimo)});}
  if(puede){const ahora=instantanea();if(!turno.current)turno.current={nombre:actor.nombre,inicio:ahora,ultimo:ahora};else turno.current.ultimo=ahora;}
 });
 useEffect(()=>{if(!resumen)return;const t=setTimeout(()=>setResumen(null),8000);return()=>clearTimeout(t);},[resumen]);

 const enfoqueVisible=enfoque&&(!enfoque.startsWith('accion:')||acciones.some(a=>'accion:'+a.id===enfoque));
 const clave=(enfoqueVisible&&enfoque)||(moviendo?'mover':seleccion?(seleccion==='guardia'?'guardia:guardia':'accion:'+seleccion):'');
 const [tipoInfo,...partesId]=clave.split(':');
 const idInfo=partesId.join(':');
 const accionInfo=tipoInfo==='accion'?acciones.find(a=>a.id===idInfo):undefined;
 const consumibleInfo=tipoInfo==='consumible'?consumibles.find(c=>c.id===idInfo):undefined;
 const ayuda=useMemo(()=>accionInfo?.regla_detalle?describirRegla(accionInfo.regla_detalle):accionInfo?describirEfecto(accionInfo.efecto,accionInfo.nombre):null,[accionInfo]);
 const motivo=accionInfo?(ocupado?'Resolviendo la acción.':motivoDe(accionInfo)):tipoInfo==='guardia'?motivoBasico:consumibleInfo?(motivoBasico||consumibleInfo.bloqueada||(consumibleInfo.enfriamiento?`En recarga: ${consumibleInfo.enfriamiento} turnos.`:undefined)):undefined;
 const propiaInfo=tipoInfo==='guardia'||tipoInfo==='consumible'||(!!accionInfo&&esAccionDeBarra(accionInfo));
 const enEspera=!!pendiente&&pendiente===clave;
 const titulo=tipoInfo==='mover'?'Mover':tipoInfo==='guardia'?(actor.guardia?.nombre||'Guardia'):consumibleInfo?.nombre||accionInfo?.nombre||'Detalle de la acción';
 const texto=tipoInfo==='mover'?`Te quedan ${movimiento} casillas. Moverte conserva tu acción.`:tipoInfo==='guardia'?(actor.guardia?.frase||'Obtienes +2 ARM hasta tu siguiente turno.'):consumibleInfo?`${consumibleInfo.detalle||'Objeto consumible.'} Quedan ${consumibleInfo.cantidad}. ${objetivo?`Se usa sobre ${objetivo}.`:'Se usa sobre ti.'}`:ayuda?.resumen||'Pasa el cursor o enfoca una habilidad para ver sus efectos.';
 const pista=motivo||(
  !puede&&!propiaInfo&&!accionInfo?(legendariaFuera?'Puedes usar acciones legendarias fuera de tu turno.':'Espera a tu turno.'):
  tipoInfo==='mover'?'Elige una casilla azul para moverte.':
  rafaga?`Ráfaga: ${rafaga.restantes} ${rafaga.restantes===1?'disparo restante':'disparos restantes'}.`:
  propiaInfo?(enEspera?'Pulsa otra vez para ejecutar.':segundoClic?'Pulsa dos veces para ejecutar.':'Pulsa para ejecutar.'):
  accionInfo?(objetivo?`Elige en el mapa dónde ejecutar. Selección actual: ${objetivo}.`:'Elige un objetivo o una casilla resaltada en el mapa.'):'');
 const estadoTurno=!puede?(legendariaFuera&&cupo?.legendaria?`${cupo.legendaria} ${cupo.legendaria===1?'legendaria disponible':'legendarias disponibles'}`:'Fuera de turno'):
  rafaga?`Ráfaga · ${rafaga.restantes} ${rafaga.restantes===1?'disparo':'disparos'}`:textoPresupuesto(actor,cupo);
 const inspeccionar=(clave:string)=>({onMouseEnter:()=>setEnfoque(clave),onFocus:()=>setEnfoque(clave)});
 const atajoGuardia=visibles.length<9?visibles.length+1:undefined;
 const primerDado=dados[0];
 return <section className="tactical-hud" aria-label="Acciones del turno">
  <div className="tactical-dock">
   <div className="tactical-hero-panel">
    <PanelHeroe actor={actor} phReal={phReal} puede={puede}/>
    <span className={`tactical-budget ${puede?'disponible':''}`}>{estadoTurno}</span>
    <div className="tactical-utilities" role="group" aria-label="Acciones básicas">
     <button type="button" aria-disabled={!puede||ocupado||(!actor.derribado&&movimiento<=0)} aria-pressed={actor.derribado?undefined:moviendo} {...inspeccionar('mover')}
      onClick={()=>{if(!puede||ocupado)return;if(actor.derribado)onLevantarse?.();else if(movimiento>0)onMovimiento();}}><Footprints size={16}/>{actor.derribado?'Levantarse':`Mover · ${movimiento}`}</button>
     <button type="button" aria-disabled={guardia.deshabilitada} aria-pressed={!moviendo&&seleccion==='guardia'} aria-keyshortcuts={atajoGuardia?String(atajoGuardia):undefined}
      onClick={()=>activar(guardia)} {...inspeccionar('guardia:guardia')}><Shield size={16}/>{actor.guardia?.nombre||'Guardia'}</button>
     {!inventario?.oculto&&<button type="button" disabled={ocupado} title={inventario?.titulo||inventario?.detalle} onClick={onInventario}><Backpack size={16}/>{inventario?.nombre||'Inventario'}</button>}
     <SelectorModelosDados compacto/>
     {extras}
    </div>
    <button className="tactical-end" type="button" disabled={!puede||ocupado} onClick={onPasar}><strong>Terminar turno</strong><ChevronRight size={18}/></button>
   </div>
   <div className="tactical-controls">
    <div className="tactical-catalog-header"><h2>Acciones</h2>
     <select aria-label="Filtrar acciones" value={filtro} onChange={e=>{setCategoria(e.target.value);cambiarPagina(0);}}>
      <option value="todas">Todas</option><option value="ataques">Ataques</option><option value="apoyo">Apoyo</option>
      <option value="tecnicas">Técnicas</option><option value="objetos">Objetos</option>
      {grupos.map(g=><option key={g} value={'grupo:'+g}>{g}</option>)}
     </select>
    </div>
    <label className="tactical-search"><Search size={16} aria-hidden="true"/>
     <input type="search" value={busqueda} placeholder="Buscar habilidades" aria-label="Buscar habilidades" onChange={e=>{setBusqueda(e.target.value);cambiarPagina(0);}}/>
    </label>
    <div ref={catalogo} className="tactical-slots" role="group" aria-label="Barra de acciones" style={{'--ranuras':columnas} as CSSProperties}>
     {visibles.map(({ranura:r,nombre,arte,icono,cantidad,enfriamiento,coste},i)=>{
      const elegida=r.tipo==='accion'&&!moviendo&&seleccion===r.id;
      const id=r.tipo+':'+r.id,n=i<9?i+1:undefined;
      return <button key={id} type="button" aria-disabled={r.deshabilitada} aria-pressed={r.tipo==='accion'?elegida:undefined} aria-keyshortcuts={n?String(n):undefined} title={r.motivo||`${nombre} · ${r.propia?'Lista':'Disponible para apuntar'} · ${coste}`}
       className={`${elegida?'chosen':''} ${pendiente===id?'pending':''} ${r.tipo==='consumible'?'tactical-consumable':''}`}
       onClick={()=>activar(r)} {...inspeccionar(id)}>
       {n&&<span className="tactical-key" aria-hidden="true">{n}</span>}
       {cantidad!==undefined&&<span className="tactical-count">×{cantidad}</span>}
       {!!enfriamiento&&<span className="tactical-cooldown" aria-label={`Enfriamiento de ${enfriamiento} turnos`}>{enfriamiento}</span>}
       <ArteRanura src={arte} respaldo={icono}/>
       <strong>{nombre}</strong><small className={r.deshabilitada?'slot-bloqueada':'slot-disponible'}>{r.deshabilitada?(enfriamiento?`Recarga ${enfriamiento}`:'No disponible'):r.propia?'Lista':'Apuntar'}</small>
      </button>;
     })}
     {!visibles.length&&<p className="tactical-empty">No hay acciones que coincidan.</p>}
    </div>
    <div className="tactical-pagination">
     <small aria-live="polite">{fichas.length? `${paginaActual*porPagina+1}–${paginaActual*porPagina+visibles.length} de ${fichas.length}`:'0 acciones'}</small>
     <button type="button" aria-label="Página anterior de acciones" disabled={paginaActual===0} onClick={()=>cambiarPagina(paginaActual-1)}><ChevronLeft size={16}/></button>
     <span aria-label={`Página ${paginaActual+1} de ${paginas}`}>{paginaActual+1} / {paginas}</span>
     <button type="button" aria-label="Página siguiente de acciones" disabled={paginaActual>=paginas-1} onClick={()=>cambiarPagina(paginaActual+1)}><ChevronRight size={16}/></button>
    </div>
   </div>
   <aside className="tactical-description" aria-label="Detalle de la acción">
    <div className="tactical-inspection" key={clave} tabIndex={0} aria-label={titulo}>
     <strong>{titulo}</strong><p>{texto}</p>{accionInfo&&<small>{costeRanura(accionInfo)}</small>}
     {!!ayuda?.detalles.length&&<ul>{ayuda.detalles.map((d,i)=><li key={i}>{d}</li>)}</ul>}
    </div>
    <div className="tactical-inspection-footer">
     {avisoAccion&&<p role="alert" className="is-bloqueada">{avisoAccion}</p>}
     {pista&&<p role="status" className={motivo?'is-bloqueada':enEspera?'is-pendiente':''}><Crosshair size={14} aria-hidden="true"/>{pista}</p>}
     {!!accionInfo?.efecto.coste_fatiga&&<label><input type="checkbox" checked={forzar} onChange={e=>onForzar(e.target.checked)}/> Forzar al agotarte · 1d4 de daño</label>}
    </div>
    <button type="button" className="tactical-roll-button" disabled={!primerDado} aria-haspopup="dialog" onClick={()=>{dialogoDados.current?.showModal();setVerDados(true);}}>
     <Dices size={18} aria-hidden="true"/><span><strong>{primerDado?(resultadoVisible(resultado)||nombreTirada||'Última tirada'):'Última tirada'}</strong>
      <small>{primerDado?`${primerDado.motivo?primerDado.motivo+' · ':''}d${primerDado.caras} → ${primerDado.valor}${dados.length>1?` · +${dados.length-1} más`:''}`:'Aún no hay dados'}</small></span>
    </button>
   </aside>
  </div>
  <dialog className="tactical-roll-dialog" ref={dialogoDados} onClose={()=>setVerDados(false)} aria-label="Resultado de la tirada" onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}>
   <div>
    <header><div><h2>{nombreTirada||'Última tirada'}</h2>{resultado&&<p>{resultadoVisible(resultado)}</p>}</div>
     <button type="button" aria-label="Cerrar tirada" onClick={()=>dialogoDados.current?.close()}><X size={20}/></button></header>
    {verDados&&primerDado&&<BandejaDados key={tiradaId||JSON.stringify(dados)} dados={dados} descriptiva/>}
   </div>
  </dialog>
  {resumen&&<div className="resumen-turno" role="status"><header><strong>Fin del turno de {resumen.nombre}</strong><button type="button" aria-label="Cerrar resumen" onClick={()=>setResumen(null)}><X size={14}/></button></header><ul>{resumen.lineas.map(l=><li key={l}>{l}</li>)}</ul></div>}
 </section>;
}

function esAccionDeBarra(a:Accion){
 const t=a.efecto.tablero;
 if(patronDelLanzador(t))return t?.patron?.orientacion!=='apuntar';
 return esAccionPropia(a.id,a.efecto);
}
function costeRanura(a:Accion){
 const {coste_ph:ph,coste_fatiga:fatiga}=a.efecto;
 const costes=[ph?`${ph} PH`:'',fatiga?`${fatiga} Fatiga`:''].filter(Boolean);
 return costes.join(' · ')||({adicional:'Adicional',legendaria:'Legendaria',libre:'Libre',principal:'1 acción'}[a.presupuesto]||'1 acción');
}
function resultadoVisible(resultado?:string){
 return resultado==='Critico'?'Impacto crítico':resultado==='Fallo critico'?'Fallo crítico':resultado;
}

/** Estados como chips con icono, duración y la frase del Yunque en el tooltip. Los usan la barra y el panel de la ficha. */
export function ChipsEstado({estados,clase='campo-estados-chips'}:{estados:EstadoBarra[];clase?:string}){
 return <ul className={clase} aria-label="Estados">{estados.map(e=>{
  const ocular=aspectoEstadoOcular(e.clave||e.id);
  return <li key={e.id} className={`estado-chip estado-${e.categoria||'narrativo'}${ocular?' estado-chip-ocular':''}`} title={e.frase} aria-label={e.frase} tabIndex={0}
    style={ocular?{'--estado-ocular':ocular.color} as CSSProperties:undefined}>
    {ocular?<img src={iconoOcular(ocular.recurso)} alt="" loading="lazy"/>:<IconoYugen id={e.icono} size={14}/>}
    <span>{e.nombre.split(':')[0]}</span>{e.restantes>0&&<b>{e.restantes}</b>}
  </li>;
 })}</ul>;
}
