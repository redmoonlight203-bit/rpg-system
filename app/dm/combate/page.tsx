"use client";
import IconoYugen from "../../../components/IconoYugen";
import {Cabecera} from "../../../components/layout/Cabecera";
import {mensajeError} from '../../../lib/errores';
import {presupuestoEncuentro} from "../../../lib/presupuesto-encuentro";
import MetricasCombate from "../../../components/MetricasCombate";
import EstadoAccionCombate from "../../../components/EstadoAccionCombate";
import {useAccionSegura} from "../../../lib/useAccionSegura";
import {errorDeServidor} from "../../../lib/accion-segura";
import {registrarMetrica,medirConsulta} from "../../../lib/metricas-combate";
import {cambiosCombate,recibirEvento} from "../../../lib/combate-transferencia";
import EditorMapaCombate from "../../../components/EditorMapaCombate";
import PanelDimensionesCombate from "../../../components/dimensiones/PanelDimensionesCombate";
import PantallaCombate from "../../../components/PantallaCombate";
import {ConfigurarCiclo,ResumenEncuentro} from "../../../components/CicloEncuentro";
import {useSincronizacionCombate} from "../../../lib/useSincronizacionCombate";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import EquipoAparicion from '../../../components/combate/EquipoAparicion';
import {EQUIPO_BASE,elegirVariante,prepararEquipoOriginal,prepararVariante,prepararNivelMonstruo,type ConfiguracionMonstruo,type EquipoForzado,type FuenteMonstruo} from "../../../lib/monstruos";
import VentanaInvocacion,{cargarCatalogoInvocacion,disenaEnCombate,materializarInvocacion} from "../../../components/InvocarCombate";
import type {InvocacionEditor} from "../../../components/EditorInvocacion";
import {
  Swords,
  Users,
  Shield,
  Plus,
  ScrollText,
  GripVertical,
  Flame,
  Heart,
  Zap,
  Hammer,
  Trash2,
  X,
  BookOpen,
  Crosshair,
  Dices,
  Save,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";
import {sortearNivel,type NivelesCreacion} from '../../../lib/niveles-creaciones';
import {esMonstruo,escalarMalla,type RangoNivel} from "../../../lib/progresion";
import {
  nuevoCombate,
  posicionesTablero, dimensionesTablero, casillasAlcanzables, movimientoRestante, desplazar, levantarse, phDisponibles, registrarCambiosVida,
  agregar, agregarParty, vistaOcular, campoVisualDe, mapaVisible, rumboDe, girarMirada,
  encenderAntorcha, soltarAntorcha, recogerAntorcha, focosDeLuz,
  mover,
  retirar,
  iniciar,
  siguiente,
  actuarConReacciones,responderReaccion,turnoConReacciones,reaccionLaDecideGM,estadosVisibles,capaCombatiente,recursosVisibles,esqueletoDeAccion,esqueletoVisual,conceptosDe,describirConcepto,
  acciones,presupuestoRestante,situacionCombatiente,accionesEnCombate,fuentesInvocacion,cancelarInvocacion,PREFIJO_INVOCAR,type SolicitudInvocacion,
  estadisticas,
  maxVida,
  reglas,
  reglasMotor,
  dadoSeguro,
  elementoDe,
  finalizar,
  volverALaRealidadGM,
  descansar,
  configurarParticipante, configurarHuellaParticipante,
  usarObjeto,
  accionesObjeto,
  type Posicion,
  type Combate,
  type Combatiente,
  type Bando,
  type Fuente,
  bloqueoAccion,bloqueoObjetivoCombate,requiereFichaApuntada,pagadorDe,definicionContencion,liberarContencion,
  huellaReserva,
  evolucionarEnCombate, prepararEtapaHistorica, politicaHistorica,
} from "../../../lib/combate";
import EditorHuella from "../../../components/EditorHuella";
import EvolucionCombateGM from "../../../components/EvolucionCombateGM";
import {etapaVigenteLore,type LineaEvolutiva} from "../../../lib/evolucion";
import {huellaDe} from "../../../lib/huellas-combate";
import {EditorEquipoCombate,consultarEquipo,type ContextoEquipo} from "../../../components/EditorEquipoCombate";
import { formula } from "../../../lib/creacion";
import AnimacionDados, {
  type TiradaVisual,
} from "../../../components/AnimacionDados";
import {TableroCombate,BarraCombate,ChipsEstado} from "../../../components/TableroCombate";
import {PanelAntorcha,type VistaLuz} from "../../../components/CapaLuz";
import {HORAS_ENCUENTRO,type HoraEncuentro} from "../../../lib/luz";
import VentanaInventario from "../../../components/VentanaInventario";
import {consumiblesBarra,esAccionPropia,guardarFijados,leerFijados} from "../../../lib/combate-interfaz";
import {Hanko} from "../../../components/ui/Signature";
import RetratoCombate from "../../../components/RetratoCombate";
import { retratosCombate } from "../../../lib/retratos-combate";
import {describirEfecto,describirRegla,ayudaGuardia} from "../../../lib/descripciones";
import ContenidoAyuda from "../../../components/ContenidoAyuda";
import "./combate.css";
import "./diseno.css";
import {useDialogo} from "../../../components/Dialogo";
import MenuReaccion,{EsperandoReaccion} from "../../../components/MenuReaccion";
import MenuPotenciador from "../../../components/MenuPotenciador";
import type {EleccionPotenciador} from "../../../lib/rasgos";
import ControlArtefactoGM,{type ArtefactoGM} from "../../../components/ControlArtefactoGM";
import {normalizarHuella} from "../../../lib/huellas-combate";
type Personaje = {
  monstruo?:boolean;
  equipamiento?:Record<string,string>;

  naturaleza_vinculo?:{huella?:unknown}|null;
  balance_ipe?:number|null;
  imagen_url?:string;
  configuracion_monstruo?:ConfiguracionMonstruo|null;
  niveles_creacion?:NivelesCreacion|null;
  id: string;
  nombre: string;
  clase: string;
  stats: Record<string, number>;
  origen: "forja" | "jugador";
  es_grupo?:boolean;
  nivel?:number;
  nivel_maximo?:number;
  stats_rango?:Record<string,RangoNivel>;
};
type Preparado = {
  id: string;
  forja_id: string | null;
  personaje_id?: string;
  nombre: string;
  nivel?: number;
  stats: Record<string, number>;
  configuracion: Combatiente["configuracion"];
  vida_actual?: number;
  ph_actual?: number;
  fatiga_actual?: number;
  requiere_configuracion?: boolean;
};
type RespuestaAccion={id:string;version:number;datos?:Combate;pasos_deshacer?:number;repetida?:boolean;sql_ms?:number};
type Guardado = { id: string; nombre: string; version: number };
type OrdenAccionGM={actor:string;accion:string;objetivo:string;centro?:Posicion;forzar:boolean;legendaria:boolean};
export default function CampoCombate() {
  const {confirmar}=useDialogo();
  const [centro,setCentro]=useState<import("../../../lib/combate").Posicion|null>(null);
  const [modoMovimiento,setModoMovimiento]=useState(false);
  const [vistaMirada,setVistaMirada]=useState('');
  const [servidorNiebla,setServidorNiebla]=useState<boolean|null>(null);
  const [servidorLuz,setServidorLuz]=useState<boolean|null>(null);
  useEffect(()=>{
    let vivo=true;
    void Promise.all(['combate-jugador','equipo-combate'].map(funcion=>supabase.functions.invoke(funcion,{body:{operacion:'capacidades'},timeout:8000})))
      .then(respuestas=>{if(vivo){setServidorNiebla(respuestas.every(r=>r.data?.niebla===true&&!r.error));setServidorLuz(respuestas[0].data?.luz===true&&!respuestas[0].error);}})
      .catch(()=>{if(vivo){setServidorNiebla(false);setServidorLuz(false);}});
    return()=>{vivo=false;};
  },[]);
  // Ventana de invocación del GM: la suya (turno de un PNJ) o la de un jugador en modo «GM crea durante combate».
  const [invocar,setInvocar]=useState<{habilidad:Fuente;actorId:string;solicitud?:SolicitudInvocacion}|null>(null);
  const solicitudesVistas=useRef(new Set<string>());
  // Artefactos con voces o espejo: el GM los usa desde la tarjeta de cada combatiente.
  const [artefactosGM,setArtefactosGM]=useState<ArtefactoGM[]>([]);
  useEffect(()=>{let vivo=true;void supabase.from('forja_maestra').select('id,nombre,configuracion_artefacto').not('configuracion_artefacto','is',null).then(r=>{if(vivo&&!r.error)setArtefactosGM((r.data||[]) as ArtefactoGM[]);});return()=>{vivo=false;};},[]);
  const [catalogo, setCatalogo] = useState<Personaje[]>([]),
    [partidas, setPartidas] = useState<Guardado[]>([]),
    [c, setC] = useState<Combate>(nuevoCombate),
    [id, setId] = useState(() => crypto.randomUUID()),
    [version, setVersion] = useState(0),
    [nombre, setNombre] = useState("Encuentro en Ambrosía"),
    [busqueda, setBusqueda] = useState(""),
    [accion, setAccion] = useState("ataque"),
    [objetivo, setObjetivo] = useState(""),
    [error, setError] = useState(""),
    [ocupado, setOcupado] = useState(false),
    [cargando, setCargando] = useState(true);
  const [nombresEquipo,setNombresEquipo]=useState<Record<string,string>>({});
  const [equipoAparicion,setEquipoAparicion]=useState<Record<string,Record<string,EquipoForzado>>>({});
  const [variantesSeleccionadas,setVariantesSeleccionadas]=useState<Record<string,string>>({});
  // Líneas evolutivas de las plantillas (consulta aparte: si la columna aún no existe, el combate sigue igual).
  const [lineas,setLineas]=useState<Record<string,LineaEvolutiva>>({});
  const [etapasSeleccionadas,setEtapasSeleccionadas]=useState<Record<string,string>>({});
  useEffect(()=>{let vivo=true;void supabase.from('forja_maestra').select('id,linea_evolutiva').not('linea_evolutiva','is',null).then(r=>{if(vivo&&!r.error)setLineas(Object.fromEntries((r.data||[]).map(x=>[x.id,x.linea_evolutiva as LineaEvolutiva])));});return()=>{vivo=false;};},[]);
  async function catalogoFuentes():Promise<Fuente[]>{
    const r=await supabase.from('forja_maestra').select('*').eq('estado','aprobado');if(r.error)throw Error(r.error.message);
    return (r.data||[]).map(f=>({...f,stats:f.stats||{},efectos:f.configuracion_dados||[]}) as Fuente);
  }
  async function evolucionarParticipante(m:Combatiente,etapa:import("../../../lib/evolucion").EtapaEvolutiva,t:import("../../../lib/evolucion").TransicionEvolutiva){
    await ejecutar(async()=>{const fuentes=await catalogoFuentes();await guardar(evolucionarEnCombate(c,m.id,etapa,{action_id:crypto.randomUUID(),transicion_id:t.id,recuperacion:t.recuperacion,catalogo:fuentes}));setResumen(`${m.nombre} evoluciona: ${etapa.nombre}.`);});
  }
  async function recrearHistorica(m:Combatiente,etapa:import("../../../lib/evolucion").EtapaEvolutiva){
    await ejecutar(async()=>{
      if(c.fase!=='preparacion')throw Error('Elige la etapa histórica durante la preparación.');
      const copia=prepararEtapaHistorica(m,etapa);
      const vida=Math.max(1,Number(copia.stats.vida??copia.stats.hp??1));
      await guardar({...c,politica:politicaHistorica(c.politica),miembros:c.miembros.map(x=>x.id===m.id?{...copia,id:m.id,vida,ph:Math.max(0,Number(copia.stats.ph??0)),fatiga:0}:x)});
      setResumen(`Encuentro histórico: ${copia.nombre}. Es de práctica y no modifica al personaje real.`);
    });
  }
  const [cantidadesSeleccionadas,setCantidadesSeleccionadas]=useState<Record<string,number>>({});
  const [maximosSeleccionados,setMaximosSeleccionados]=useState<Record<string,number>>({});
  const [nivelesSeleccionados,setNivelesSeleccionados] = useState<Record<string,number>>({});
  const bloqueo = useRef(false),ejecucion=useRef(0);
  const [conexion,setConexion]=useState('conectando');
  async function recuperarAccionGM():Promise<RespuestaAccion>{
    const r=await medirConsulta('http.consulta_ligera',()=>supabase.rpc('combate_consultar_ligero',{p_id:id,p_version:null}).abortSignal(AbortSignal.timeout(10000)));
    if(r.error)throw errorDeServidor(r.error);if(!r.data)throw Error('El encuentro ya no está disponible.');
    return {...r.data,pasos_deshacer:r.data.datos?.pasos_deshacer};
  }
  const segura=useAccionSegura<RespuestaAccion>({clave:'gm:'+id,
    enviar:async comando=>{const {action_id,...args}=comando;const r=await supabase.rpc('combate_guardar_accion',{...args,p_action_id:action_id}).abortSignal(AbortSignal.timeout(15000));if(r.error)throw errorDeServidor(r.error);if(r.data?.repetida)return recuperarAccionGM();if(typeof r.data?.sql_ms==='number')registrarMetrica('sql.commit',r.data.sql_ms);return r.data;},
    consultar:async action_id=>{const r=await supabase.rpc('combate_accion_estado',{p_id:id,p_action_id:action_id}).abortSignal(AbortSignal.timeout(10000));if(r.error)throw errorDeServidor(r.error);return r.data;},
    descartar:async action_id=>{const r=await supabase.rpc('combate_descartar_accion',{p_id:id,p_action_id:action_id}).abortSignal(AbortSignal.timeout(10000));if(r.error)throw errorDeServidor(r.error);return r.data;},
    recuperar:recuperarAccionGM,
    onRecuperado:r=>{if(revisionRemota.current.id!==id||r.version<revisionRemota.current.version||!r.datos)return;revisionRemota.current={id,version:r.version};setC(recibirEvento({...r.datos,historial:[],pasos_deshacer:r.pasos_deshacer}));setVersion(r.version);setError('');++ejecucion.current;bloqueo.current=false;setOcupado(false);}
  });
  const oferta=c.reaccion_pendiente?.oferta;
  const defensor=c.miembros.find(m=>m.id===oferta?.defensor);
  const decideGM=!!defensor&&reaccionLaDecideGM(defensor);
  const bloqueado=ocupado||segura.pendiente||!!oferta;

  const [objetosMochila,setObjetosMochila]=useState<{id:string;nombre:string}[]>([]);
  const [editorEquipo,setEditorEquipo]=useState<{actor:string;contexto:ContextoEquipo}|null>(null);
  async function refrescarEncuentro(){const r=await medirConsulta('http.consulta_ligera',()=>supabase.rpc('combate_consultar_ligero',{p_id:id,p_version:null}));if(r.error)throw Error(r.error.message);if(r.data){setC(recibirEvento(r.data.datos as Combate));setVersion(r.data.version);}}
  async function abrirEquipoActual(participante:Combatiente|undefined=actor){if(!participante)return;await ejecutar(async()=>{if(c.fase==='preparacion'&&!participante.personaje_id){const r=await supabase.from('forja_maestra').select('id,nombre').eq('tipo_creacion','objeto').eq('estado','aprobado').order('nombre');if(r.error)throw Error(r.error.message);setObjetosMochila(r.data||[]);}const contexto=await consultarEquipo({combate_id:id,actor_id:participante.id,consultar:true});setEditorEquipo({actor:participante.id,contexto});});}
  async function agregarObjetoMochila(objetoId:string){
    if(!editorEquipo||c.fase!=='preparacion')throw Error('Prepara la mochila antes de iniciar el combate.');
    const participante=c.miembros.find(m=>m.id===editorEquipo.actor);if(!participante||participante.personaje_id)throw Error('Los jugadores utilizan las copias de su inventario.');
    const r=await supabase.rpc('combate_preparar_objeto',{p_id:objetoId});if(r.error)throw Error(r.error.message);
    const next=structuredClone(c),m=next.miembros.find(m=>m.id===participante.id)!;
    (m.configuracion.reserva||=[]).push(r.data as Fuente);await guardar(next);
    const contexto=await consultarEquipo({combate_id:id,actor_id:m.id,consultar:true});setEditorEquipo({actor:m.id,contexto});
  }
  const revisionRemota=useRef({id,version});
  revisionRemota.current={id,version};
  useSincronizacionCombate(async(recuperar=false)=>{
    if(bloqueo.current)return false;
    const solicitud={id,version};
    const r=await medirConsulta('http.consulta_ligera',()=>supabase.rpc('combate_consultar_ligero',{p_id:id,p_version:recuperar?null:version}).abortSignal(AbortSignal.timeout(10000)));
    if(r.error)throw Error(r.error.message);
    if(bloqueo.current)return false;
    if(revisionRemota.current.id!==solicitud.id)return;
    if(r.data&&!r.data.sin_cambios&&r.data.version>revisionRemota.current.version){setC(recibirEvento(r.data.datos as Combate));setVersion(r.data.version);}
  },id,true,setConexion);
  const buscarRef = useRef<HTMLInputElement>(null);
  const [biblioteca, setBiblioteca] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const [retratos, setRetratos] = useState<Record<string, string>>(retratosCombate);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("yugen:retratos-combate") || "{}");
      if (saved && typeof saved === "object" && !Array.isArray(saved))
        setRetratos({ ...retratosCombate, ...Object.fromEntries(Object.entries(saved).filter(([, v]) => typeof v === "string")) } as Record<string, string>);
    } catch { /* El combate funciona aunque el almacenamiento esté desactivado. */ }
  }, []);
  const claveRetrato = useCallback((m: Combatiente) => m.personaje_id ? `jugador:${m.personaje_id}` : `forja:${m.forja_id || m.id}`, []);
  const fotoDe = useCallback((m: Combatiente) =>
    m.transformacion?.imagen_etapa || (m.evolucion||m.etapa_historica ? m.configuracion.imagen_url : undefined) || m.configuracion.imagen_variante || retratos[claveRetrato(m)] || m.configuracion.imagen_url, [claveRetrato, retratos]);
  function configurarRetrato(m: Combatiente, value: string) {
    const url = value.trim();
    if (url && !/^https?:\/\//i.test(url) && !/^\/(?!\/)/.test(url)) {
      setError("Usa una URL http/https o una ruta de imagen que comience por /.");
      return;
    }
    const next = { ...retratos, [claveRetrato(m)]: url };
    setRetratos(next);
    try { localStorage.setItem("yugen:retratos-combate", JSON.stringify(next)); }
    catch { setError("El retrato se aplicó, pero este navegador no permite recordar la configuración."); }
  }
  function abrirBiblioteca() {
    setBiblioteca(true);
    requestAnimationFrame(() => buscarRef.current?.focus());
  }
  useEffect(() => {
    if (!biblioteca) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setBiblioteca(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [biblioteca]);
  const [roll, setRoll] = useState<{
    id: string;
    nombre: string;
    dados: TiradaVisual[];
    detalle?: string;
  } | null>(null);
  const eventoDados=c.evento_visual?.dados?.length?c.evento_visual:undefined;
  const [pendiente, setPendiente] = useState<{
    f: Preparado;
    bando: Bando;
  } | null>(null);
  const [vitales, setVitales] = useState<Record<string, number>>({});
  const [resumen, setResumen] = useState("");
  const [forzar, setForzar] = useState(false);
  const [potenciando,setPotenciando]=useState<{encuentro:string;version:number;orden:OrdenAccionGM;tecnica:ReturnType<typeof acciones>[number]}|null>(null);
  /** Legendaria fuera de turno: el actor temporal y la acción que el GM eligió (el objetivo sale de `destino`). */
  const [legendaria, setLegendaria] = useState<{actor:string;accion:string}|null>(null);
  const [legendariaObjetivo, setLegendariaObjetivo] = useState("");
  async function avanzar() {
    await ejecutar(async () => {
      const dados: TiradaVisual[] = [];
      const rng = (caras: number, motivo?: string) => {
        const valor = dadoSeguro(caras);
        dados.push({ caras, valor, motivo });
        return valor;
      };
      const next =
        turnoConReacciones(c,c.fase==="preparacion"?"iniciar":"siguiente",rng);
      next.evento_visual={...(next.evento_visual?.id!==c.evento_visual?.id?next.evento_visual:undefined),id:crypto.randomUUID(),nombre:"Inicio del turno",dados};
      await guardar(next);
      setForzar(false);
      setResumen("");
      if (dados.length)
        setRoll({
          id: crypto.randomUUID(),
          nombre: "Inicio del turno · estados y salvaciones",
          dados,
        });
    });
  }
  async function deshacerUltimo() {
    await ejecutar(async () => {
      await guardar(c,true);
      setRoll(null);
      setFlotante(null);
      setResumen("Última operación deshecha.");
    });
  }

  const [flotante, setFlotante] = useState<{
    texto: string;
    id: string;
  } | null>(null);
  useEffect(() => {
    if (!flotante) return;
    const t = setTimeout(() => setFlotante(null), 3400);
    return () => clearTimeout(t);
  }, [flotante]);
  useEffect(() => {
    if (!roll) return;
    const t = setTimeout(() => setRoll(null), 4200);
    return () => clearTimeout(t);
  }, [roll]);
  function mostrarIniciativa(m: Combatiente) {
    setRoll({
      id: crypto.randomUUID(),
      nombre: m.nombre,
      dados: [{ caras: 20, valor: m.dado_iniciativa }],
      detalle: `Iniciativa: ${m.dado_iniciativa} + ${m.iniciativa - m.dado_iniciativa} = ${m.iniciativa}`,
    });
  }
  async function confirmarAlta() {
    if (!pendiente) return;
    await ejecutar(async () => {
      if (
        !Number.isFinite(vitales.vida) ||
        vitales.vida < 1 ||
        Object.values(vitales).some((v) => !Number.isFinite(v) || v < 0)
      )
        throw Error(
          "Vida debe ser positiva y los valores deben ser números no negativos.",
        );
      const f = { ...pendiente.f, stats: { ...pendiente.f.stats, ...vitales } };
      if (
        c.miembros.some(
          (m) => m.personaje_id && m.personaje_id === f.personaje_id,
        )
      )
        throw Error("Este jugador ya está en el campo.");
      const next = agregar(c, f, pendiente.bando);
      await guardar(next);
      setPendiente(null);
      mostrarIniciativa(next.miembros[next.miembros.length - 1]);
    });
  }
  async function quitar(m: Combatiente) {
    if (
      !(await confirmar({titulo:'Retirar combatiente',mensaje:`¿Retirar a ${m.nombre} del combate? Su ficha e inventario se conservan.`,aceptar:'Retirar',peligro:true}))
    )
      return;
    await ejecutar(() => guardar(retirar(c, m.id)));
  }
  // Un clic ejecuta: el tablero y la barra pasan la acción, el objetivo y el centro elegidos en ese mismo clic.
  async function resolver(objetivoId?: string, opciones?: {accion?: string; centro?: Posicion}) {
    if (!actor) return;
    const id=opciones?.accion || elegidaActual;
    await actuar(actor, listaTurno, id, objetivoId, opciones?.centro);
  }
  /** Legendaria fuera de turno: solo la dispara el botón «Usar legendaria», con su propio objetivo. */
  async function usarLegendaria() {
    const sel = legendariaActual;
    if (!sel || !legendaria) return;
    await actuar(sel.m, sel.acciones, legendaria.accion, legendariaObjetivo || undefined, undefined, true);
  }
  async function actuar(actor: Combatiente, lista: ReturnType<typeof acciones>, elegida: string, objetivoId?: string, centroExplicito?: Posicion, esLegendaria=false) {
    if (!elegida||bloqueado||potenciacion) return;
    const tecnica=lista.find(a=>a.id===elegida);
    const motivo=tecnica&&bloqueoAccion(tecnica,actorParaAcciones(actor),c.actual===actor.id,presupuestoRestante(c,actor),forzar,esLegendaria);
    if(motivo){setError(motivo);return;}
    // Invocar abre su ventana: diseño o confirmación y, al aceptar, se paga.
    if (elegida.startsWith(PREFIJO_INVOCAR)) {
      const h = fuentesInvocacion(actor).find((x) => PREFIJO_INVOCAR + x.id === elegida);
      if (h) setInvocar({habilidad: h, actorId: actor.id});
      return;
    }
    const efecto=tecnica?.efecto;
    const propio=esAccionPropia(elegida,efecto);
    const orden:OrdenAccionGM={actor:actor.id,accion:elegida,objetivo:objetivoId??(propio?actor.id:esLegendaria||centroExplicito?'':destino),
      centro:centroExplicito||(objetivoId?posicionesTablero(c)[objetivoId]:esLegendaria?undefined:centro)||undefined,forzar,legendaria:esLegendaria};
    const bloqueo=tecnica&&bloqueoObjetivoCombate(c,actor,tecnica,c.miembros.find(m=>m.id===orden.objetivo),orden.centro);
    if(bloqueo){setError(bloqueo);return;}
    if(!actor.rafaga&&tecnica?.potenciadores?.some(p=>!p.recurso||p.recurso.saldo>=p.recurso.min)){
      setPotenciando({encuentro:id,version,orden,tecnica});return;
    }
    await aplicarAccion(actor,tecnica,orden);
  }
  const actorParaAcciones=(m:Combatiente)=>({...m,stats:estadisticas(m),ph:phDisponibles(pagadorDe(c,m))});
  async function aplicarAccion(actor:Combatiente,tecnica:ReturnType<typeof acciones>[number]|undefined,orden:OrdenAccionGM,potenciadores?:EleccionPotenciador[]){
    await ejecutar(async () => {
     try {
      const dados: TiradaVisual[] = [];
      const next = actuarConReacciones(
        c,
        orden.actor,
        orden.accion,
        orden.objetivo,
        (caras, motivo) => {
          const valor = dadoSeguro(caras);
          dados.push({ caras, valor, motivo });
          return valor;
        },
        orden.forzar,
        orden.centro,
        potenciadores,
      );
      next.evento_visual={...(next.evento_visual?.id!==c.evento_visual?.id?next.evento_visual:undefined),id:crypto.randomUUID(),nombre:actor.nombre,accion:tecnica?.nombre,dados,resultado:next.resultado,
        // La animación sale del esqueleto del arma o del concepto (el nombre solo para datos antiguos).
        arma_visual:esqueletoDeAccion(actor,tecnica,orden.accion),esqueleto:esqueletoVisual(tecnica?.efecto)};
      await guardar(next);
      if (dados.length)
        setRoll({ id: crypto.randomUUID(), nombre: actor.nombre, dados });
      if (next.resultado)
        setFlotante({ texto: next.resultado, id: crypto.randomUUID() });
      setResumen(next.registro.slice(0, 4).reverse().join(" "));
     } finally {
      if (orden.legendaria) setLegendaria(null);
     }
    });
  }
  async function confirmarProgreso() {
    await ejecutar(async()=>{
      const r=await supabase.rpc('combate_confirmar_progreso',{p_id:id,p_version:version});
      if(r.error)throw Error(r.error.message);
      setC(recibirEvento(r.data.datos as Combate));setVersion(r.data.version);
      setResumen('Progreso permanente aplicado a las fichas de jugadores. Este encuentro queda cerrado.');
    });
  }
  async function borrarEncuentro() {
    if (
      !version ||
      !(await confirmar({titulo:'Eliminar encuentro',mensaje:`¿Eliminar definitivamente el encuentro «${nombre}»?`,aceptar:'Eliminar',peligro:true}))
    )
      return;
    await ejecutar(async () => {
      const r = await supabase.rpc("combate_eliminar", {
        p_id: id,
        p_version: version,
      });
      if (r.error) throw Error(r.error.message);
      setPartidas((prev) => prev.filter((p) => p.id !== id));
      nuevo();
    });
  }

  async function abrir(p: Guardado) {
    await ejecutar(async()=>{
      // La lista contiene solo nombres. Al abrir siempre se obtiene la revisión actual.
      const r=await medirConsulta('http.consulta_ligera',()=>supabase.rpc('combate_consultar_ligero',{p_id:p.id,p_version:null}));
      if(r.error)throw Error(r.error.message);
      if(!r.data?.datos)throw Error('El encuentro ya no está disponible.');
      setPendiente(null);setRoll(null);setFlotante(null);setResumen('');
      setId(p.id);setNombre(p.nombre);setVersion(r.data.version);setC(r.data.datos as Combate);
      setAccion('ataque');setObjetivo('');setCentro(null);setModoMovimiento(false);setEditorEquipo(null);
    });
  }
  async function cargarPerfilesEncuentro(){
    const campos="id,nombre,imagen_url,clase,stats,es_grupo,stats_rango,nivel_maximo,nivel,configuracion_monstruo,naturaleza_vinculo,tipo,equipamiento" as const;
    const consulta=<T extends string>(seleccion:T)=>supabase.from("forja_maestra").select(seleccion)
      .eq("tipo_creacion","personaje").eq("estado","aprobado").order("nombre");
    const perfiles=await consulta(`${campos},balance_ipe,niveles_creacion` as const);
    if(perfiles.error?.code==='42703')return consulta(`${campos},balance_ipe` as const).then(r=>r.error?.code==='42703'?consulta(campos):r);
    return perfiles;
  }
  async function cargar(inicial = false) {
    try {
      const [p, b, j, categorias, equipo] = await Promise.all([
        cargarPerfilesEncuentro(),
        supabase
          .from("combates_yugen")
          .select("id,nombre,version")
          .order("updated_at", { ascending: false })
          .limit(20),
        supabase
          .from("personajes")
          .select("id,nombre,atributos,nivel,es_companero,party_activo")
          .eq("estado_aprobacion", "aprobado")
          .eq("estado_vida", "vivo")
          .or("es_companero.eq.false,party_activo.eq.true")
          .order("nombre"),
        supabase.from('categorias_forja').select('id,clave,parent_id'),
        supabase.from('forja_maestra').select('id,nombre').eq('estado','aprobado').in('tipo_creacion',['objeto','titulo']),
      ]);
      if (p.error || b.error || j.error || categorias.error || equipo.error)
        throw Error(p.error?.message || b.error?.message || j.error?.message || categorias.error?.message || equipo.error?.message);
      setNombresEquipo(Object.fromEntries((equipo.data||[]).map(x=>[x.id,x.nombre])));
      setCatalogo([
        ...(j.data || []).map((x) => ({
          id: String(x.id),
          nombre: x.nombre,
          clase: x.es_companero ? "Compañero NPC" : "Jugador",
          nivel: x.nivel || 1,
          stats: x.atributos || {},
          origen: "jugador" as const,
        })),
        ...(p.data || []).map((x) => ({...x,monstruo:esMonstruo(categorias.data||[],x.tipo),origen:"forja" as const})),
      ]);
      setPartidas(b.data || []);
      if (inicial && b.data?.length) await abrir(b.data[0] as Guardado);
    } catch (e) {
      setError(mensajeError(e,"No se pudo cargar."));
    } finally {
      setCargando(false);
    }
  }
  useEffect(() => {
    void cargar(true);
  }, []);
  async function ejecutar(fn: () => void | Promise<void>) {
    if (bloqueo.current) return;
    const turnoEjecucion=++ejecucion.current;
    bloqueo.current = true;
    setOcupado(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      if(turnoEjecucion===ejecucion.current)setError(mensajeError(e,"No se pudo guardar."));
    } finally {
      if(turnoEjecucion===ejecucion.current){bloqueo.current = false;setOcupado(false);}
    }
  }
  async function guardar(next: Combate, deshacer=false) {
    if(!next.evento_visual||next.evento_visual.id===c.evento_visual?.id)next=registrarCambiosVida(c,next);
    next = {...next, miembros: next.miembros.map(m=>({...m, configuracion:{...m.configuracion, imagen_url:((m.evolucion||m.etapa_historica)&&m.configuracion.imagen_url) || m.configuracion.imagen_variante || retratos[claveRetrato(m)] || m.configuracion.imagen_url || catalogo.find(p=>p.id===m.forja_id)?.imagen_url}}))};
    const r = {data:await segura.ejecutar({
      p_id: id,
      p_nombre: nombre,
      p_cambios: cambiosCombate(version===0?undefined:c,next),
      p_deshacer: deshacer,
      p_version: version,
    },deshacer?"deshacer":next.evento_visual?.movimientos?.length?"movimiento":"acción")};
    if(revisionRemota.current.id!==id||r.data.version<revisionRemota.current.version)return;
    if (!r.data?.version) throw Error("No se confirmó el guardado.");
    revisionRemota.current={id,version:r.data.version};
    setC(recibirEvento({...((r.data.datos||next) as Combate),historial:[],pasos_deshacer:r.data.pasos_deshacer}));
    setVersion(r.data.version);
    setPartidas((prev) =>
      [
        { id, nombre, version: r.data.version },
        ...prev.filter((p) => p.id !== id),
      ].slice(0, 20),
    );
  }
  // Solicitudes de invocación de los jugadores: esta pantalla las valida y materializa sola (sin clics),
  // salvo en «GM crea durante combate», donde abre la ventana para diseñarla.
  useEffect(()=>{
    const sol=c.solicitud_invocacion;
    if(!sol||c.fase!=='en_curso'||ocupado||bloqueo.current||solicitudesVistas.current.has(sol.id))return;
    const quien=c.miembros.find(m=>m.id===sol.actor);
    const h=quien&&fuentesInvocacion(quien).find(x=>x.id===sol.habilidad);
    // «GM crea durante combate»: la ventana se abre sola (ventanaInvocacion) y el GM la diseña.
    if(quien&&h&&(h.configuracion_invocacion as InvocacionEditor).modo==='gm_en_combate')return;
    solicitudesVistas.current.add(sol.id);
    const base=c;
    void ejecutar(async()=>{
      let next:Combate;
      try{
        if(!quien||!h)throw Error('La habilidad de invocar ya no está disponible.');
        next=await materializarInvocacion({combate:base,actorId:quien.id,habilidad:h,propuesta:sol.propuesta,datos:await cargarCatalogoInvocacion()});
      }catch(e){next=cancelarInvocacion(base,sol.actor,mensajeError(e,'No se pudo invocar.'));}
      try{await guardar(next);}catch(e){solicitudesVistas.current.delete(sol.id);throw e;}
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[c.solicitud_invocacion?.id,c.fase,ocupado]);
  /** La solicitud que el GM debe diseñar («GM crea durante combate»), si la hay. */
  function solicitudParaGM(){
    const sol=c.solicitud_invocacion;if(!sol||c.fase!=='en_curso')return null;
    const quien=c.miembros.find(m=>m.id===sol.actor),h=quien&&fuentesInvocacion(quien).find(x=>x.id===sol.habilidad);
    return h&&(h.configuracion_invocacion as InvocacionEditor).modo==='gm_en_combate'?{habilidad:h,actorId:sol.actor,solicitud:sol}:null;
  }
  function ventanaInvocacion(){
    const abierta=invocar||solicitudParaGM();
    if(!abierta)return null;
    const quien=c.miembros.find(m=>m.id===abierta.actorId),config=abierta.habilidad.configuracion_invocacion as InvocacionEditor|undefined;
    if(!quien||!config)return null;
    const sol=abierta.solicitud;
    return <VentanaInvocacion key={sol?.id||abierta.habilidad.id} titulo={sol?`${quien.nombre} invoca con ${abierta.habilidad.nombre}`:abierta.habilidad.nombre} config={config} nivel={estadisticas(quien).nivel||1} disenar={disenaEnCombate(config.modo)}
      nota={sol?'Un jugador pidió esta invocación y el GM la diseña. Si cancelas, se le avisa.':undefined}
      onCerrar={()=>{setInvocar(null);if(sol&&c.solicitud_invocacion?.id===sol.id)void ejecutar(()=>guardar(cancelarInvocacion(c,sol.actor,'El GM canceló la invocación.')));}}
      onConfirmar={async p=>{const next=await materializarInvocacion({combate:c,actorId:quien.id,habilidad:abierta.habilidad,propuesta:p,datos:await cargarCatalogoInvocacion()});await guardar(next);setInvocar(null);}}/>;
  }
  function nuevo() {
    setPendiente(null);
    setRoll(null);
    setFlotante(null);
    setResumen("");
    setId(crypto.randomUUID());
    setC(nuevoCombate());
    setVersion(0);
    setNombre("Nuevo encuentro");
    setAccion("ataque");
    setObjetivo("");
    setError("");
  }
  async function incorporar(
    origenId: string,
    bando: Bando,
    origen: "forja" | "jugador" = "forja",
    nivelSolicitado?:number,
  ) {
    await ejecutar(async () => {
      if (c.fase !== "preparacion")
        throw Error("Añade personajes durante la preparación.");
      if (!catalogo.some((p) => p.id === origenId && p.origen === origen))
        throw Error("Solo se admiten personajes del catálogo.");
      if(origen==='jugador'){
        const r=await supabase.rpc('combate_preparar_party',{p_personaje:origenId});
        if(r.error)throw Error(r.error.message);
        const fuentes=r.data as Preparado[];
        if(!Array.isArray(fuentes))throw Error('No se pudo preparar la party.');
        const next=agregarParty(c,fuentes,bando);
        if(next===c){setResumen('Todos los integrantes de esta party ya están en el campo.');return;}
        await guardar(next);
        const nuevos=next.miembros.filter(m=>!c.miembros.some(x=>x.id===m.id));
        mostrarIniciativa(nuevos[0]);
        setResumen(`Entran juntos: ${nuevos.map(m=>m.nombre).join(', ')}.`);
        return;
      }
      if(c.miembros.length>=100)throw Error('Máximo cien participantes.');
      const plantilla=catalogo.find(p=>p.id===origenId&&p.origen===origen);
      if(!plantilla)throw Error("No se encontró la plantilla.");
      if(!plantilla.es_grupo){
        const vinculo=await supabase.from('personajes').select('id')
          .eq('forja_origen_id',origenId).eq('forja_principal',true)
          .eq('estado_vida','vivo').eq('estado_aprobacion','aprobado').maybeSingle();
        // Vercel puede publicar esta pantalla antes de que se aplique la migración.
        if(vinculo.error&&!(vinculo.error.code==='42703'&&vinculo.error.message.includes('forja_principal')))
          throw Error(vinculo.error.message);
        if(vinculo.data){
          const r=await supabase.rpc('combate_preparar_jugador',{p_personaje:vinculo.data.id});
          if(r.error)throw Error(r.error.message);
          const ficha=r.data as Preparado;
          const next=agregarParty(c,[ficha],bando);
          if(next===c){setResumen(`${ficha.nombre} ya está en el campo.`);return;}
          await guardar(next);
          mostrarIniciativa(next.miembros[next.miembros.length-1]);
          return;
        }
      }
      const tope=plantilla.nivel_maximo||100;
      const min=Math.max(1,Math.min(tope,Math.floor(nivelSolicitado??nivelesSeleccionados[origenId]??plantilla.nivel??1)));
      const max=maximosSeleccionados[origenId]??min;
      if(!Number.isInteger(min)||max>tope||max<min)throw Error('Revisa el rango de niveles antes de desplegar el grupo.');
      const r=await supabase.rpc('combate_preparar_personaje',{p_forja:origenId});
      if(r.error)throw Error(r.error.message);
      const f=r.data as Preparado;
      const config=plantilla.configuracion_monstruo;
      const conVariantes=!!config?.variantes?.length;
      const seleccion=variantesSeleccionadas[origenId]||'aleatorio';
      const cantidad=plantilla.es_grupo||conVariantes?cantidadesSeleccionadas[origenId]||1:1;
      const perfiles=conVariantes&&seleccion==='una_de_cada'?config!.variantes.map(v=>v.id):Array.from({length:cantidad},()=>seleccion);
      if(c.miembros.length+perfiles.length>100)throw Error('Máximo cien participantes.');
      const lineaPlantilla=lineas[origenId];
      const etapa=lineaPlantilla?.etapas.find(e=>e.id===etapasSeleccionadas[origenId])||etapaVigenteLore(lineaPlantilla);
      const necesitaCatalogo=(conVariantes&&seleccion!==EQUIPO_BASE)||!!plantilla.niveles_creacion||!!etapa;
      const fuentes=necesitaCatalogo?await catalogoFuentes():[];
      let next=c;
      for(const perfil of perfiles){
       const nivel=sortearNivel(min,max);
       const escaladas=plantilla.es_grupo&&plantilla.stats_rango?escalarMalla(plantilla.stats_rango,nivel,plantilla.nivel_maximo||20):{};
       const bonos=f.configuracion.bonos_equipamiento||{};
       const actualizadas=Object.fromEntries(Object.entries(escaladas).map(([k,v])=>[k,v+(bonos[k]||0)]));
       let copia:Preparado={...f,id:crypto.randomUUID(),nivel,stats:{...f.stats,...actualizadas,nivel},configuracion:{
        ...f.configuracion,
        ...(plantilla.imagen_url?{imagen_url:plantilla.imagen_url}:{}),
        huella:normalizarHuella(plantilla.naturaleza_vinculo?.huella??f.configuracion.huella),
        stats_base:{...(f.configuracion.stats_base||f.stats),...escaladas,nivel},
       }};
       const baseDelNivel=copia.configuracion.stats_base!;
       if(plantilla.niveles_creacion)copia=prepararNivelMonstruo(copia,plantilla.niveles_creacion,nivel,fuentes as FuenteMonstruo[]);
       const variante=conVariantes&&perfil!==EQUIPO_BASE?elegirVariante(config!,perfil):undefined;
       const forzado=equipoAparicion[origenId]?.[variante?.id||EQUIPO_BASE];
       if(variante)copia=prepararVariante(copia,variante,fuentes as FuenteMonstruo[],Math.random,forzado);
       else if(plantilla.monstruo)copia=prepararEquipoOriginal(copia,config?.probabilidades_equipo,forzado);
       next=agregar(next,copia,bando);
       if(etapa&&(etapa.id!==lineaPlantilla?.inicial||!!lineaPlantilla.actual_lore)){
        const nuevo=next.miembros[next.miembros.length-1];
        const ajustadas=Object.fromEntries(Object.entries(etapa.stats).map(([k,v])=>
          [k,v+(copia.configuracion.stats_base?.[k]||0)-(baseDelNivel[k]||0)]));
        const destino={...etapa,stats:ajustadas,huella:variante?.huella||etapa.huella,
          ...(variante?.imagen_url?{retrato:variante.imagen_url,sprite:variante.imagen_url}:{})};
        next=evolucionarEnCombate(next,nuevo.id,destino,{action_id:crypto.randomUUID(),catalogo:fuentes,recuperacion:{modo:'completa'}});
        next={...next,miembros:next.miembros.map(x=>x.id===nuevo.id?{...x,nombre:`${x.nombre} · ${etapa.nombre}`}:x)};
       }
      }
      await guardar(next);
      setEquipoAparicion(prev=>{
        if(!prev[origenId])return prev;
        const siguientes={...prev};delete siguientes[origenId];return siguientes;
      });
      mostrarIniciativa(next.miembros[next.miembros.length - 1]);
      setResumen(next.miembros.slice(c.miembros.length).map(m=>`${m.nombre} · Nv. ${m.nivel}`).join(', '));
    });
  }
  function soltar(e: React.DragEvent, bando: Bando) {
    e.preventDefault();
    setArrastrando(false);
    setBiblioteca(false);
    if (ocupado) return;
    try {
      const d = JSON.parse(e.dataTransfer.getData("application/yugen"));
      if (d.tipo === "personaje")
        void incorporar(
          d.id,
          bando,
          d.origen === "jugador" ? "jugador" : "forja",
          d.nivel,
        );
      else if (d.tipo === "participante")
        void ejecutar(() => guardar(mover(c, d.id, bando)));
      else throw Error();
    } catch {
      setError("Solo se admiten personajes.");
    }
  }
  const actor = c.miembros.find((m) => m.id === c.actual),
    lista = useMemo(()=>actor ? accionesEnCombate(c,actor) : [],[actor,c]),
    restante = actor && c.fase === "en_curso" ? presupuestoRestante(c, actor) : null,
    // Quien no tiene el turno, sigue en pie y conserva legendarias, con sus acciones legendarias.
    legendarias = c.fase === "en_curso" ? c.miembros.filter((m) => m.id !== c.actual && situacionCombatiente(m) === "activo" && presupuestoRestante(c, m).legendaria > 0).map((m) => ({m, restantes: presupuestoRestante(c, m).legendaria, acciones: accionesEnCombate(c,m).filter((a) => a.presupuesto === "legendaria")})).filter((x) => x.acciones.length) : [],
    legendariaActual = legendaria && legendarias.find((x) => x.m.id === legendaria.actor && x.acciones.some((a) => a.id === legendaria.accion)),
    elegida =
      lista.some((a) => a.id === accion) || accion === "guardia" ? accion : "",
    accionElegida = lista.find((a) => a.id === elegida),
    efecto = accionElegida?.efecto,
    bloqueoElegida=actor&&accionElegida?bloqueoAccion(accionElegida,actorParaAcciones(actor),c.actual===actor.id,restante,forzar):undefined,
    puedeAccion=!!actor&&!!accionElegida&&!bloqueoElegida,
    destino = c.miembros.some((m) => m.id === objetivo)
      ? objetivo
      : "";
  const elegidaActual = elegida;
  const listaTurno = lista;
  const potenciacion=potenciando?.encuentro===id?potenciando:null;
  const ordenPotenciada=potenciacion?.orden;
  const actorPotenciado=ordenPotenciada?.legendaria?c.miembros.find(m=>m.id===ordenPotenciada.actor):actor;
  const accionPotenciada=ordenPotenciada&&actorPotenciado?.id===ordenPotenciada.actor
    ?(ordenPotenciada.legendaria?accionesEnCombate(c,actorPotenciado):lista).find(a=>a.id===ordenPotenciada.accion):undefined;
  const bloqueoPotenciado=ordenPotenciada&&(c.fase!=='en_curso'||!actorPotenciado||actorPotenciado.vida<=0||!accionPotenciada
    ?'El combate cambió y esta técnica ya no está disponible.'
    :c.reaccion_pendiente?'Hay una reacción pendiente.'
    :bloqueoAccion(accionPotenciada,actorParaAcciones(actorPotenciado),c.actual===actorPotenciado.id,presupuestoRestante(c,actorPotenciado),ordenPotenciada.forzar,ordenPotenciada.legendaria)
      ||bloqueoObjetivoCombate(c,actorPotenciado,accionPotenciada,c.miembros.find(m=>m.id===ordenPotenciada.objetivo),ordenPotenciada.centro));
  // Consumibles de la mochila del actor en la barra (fijados por quien dirige el turno, solo en este navegador).
  const presupuestos=useMemo(()=>presupuestoEncuentro(c.miembros,catalogo),[c.miembros,catalogo]);
  const [fijados,setFijados]=useState<string[]>([]);
  useEffect(()=>{setFijados(leerFijados(actor?.id||''));},[actor?.id]);
  const mochilaActor=useMemo(()=>actor?(actor.configuracion.reserva||[]).map(p=>({id:p.id||'',nombre:p.nombre,consumible:!!p.consumible,imagen_url:p.imagen_url,acciones:accionesObjeto(actor,p)})):[],[actor]);
  const consumibles=consumiblesBarra(mochilaActor,fijados);
  async function usarConsumible(piezaId:string){
    if(!actor)return;
    const pieza=mochilaActor.find(p=>p.id===piezaId),accionObjeto=pieza?.acciones.find(a=>!a.bloqueada);
    if(!pieza||!accionObjeto)return;
    await ejecutar(()=>guardar(usarObjeto(c,actor.id,pieza.id,accionObjeto.id,destino||actor.id)));
  }
  const fichasTablero=useMemo(()=>{
    const posiciones=posicionesTablero(c);
    return c.miembros.map(m=>({vfx:m.transformacion?.vfx,id:m.id,nombre:m.nombre,bando:m.bando,vida:m.vida,max_vida:maxVida(m),imagen_url:fotoDe(m),estados:m.estados.map(e=>e.nombre),capa:capaCombatiente(m),estados_detalle:estadosVisibles(m),posicion:posiciones[m.id],huella:huellaDe(m),huella_reserva:huellaDe(huellaReserva(m)),rumbo:rumboDe(m)}));
  },[c,fotoDe]);
  const observador=c.miembros.find(m=>m.id===vistaMirada);
  const campoMirada=useMemo(()=>observador?campoVisualDe(c,observador.id):undefined,[c,observador]);
  // Dimensiones de bolsillo: el GM mira un tablero a la vez (por defecto, el de quien tiene el turno).
  const [tableroElegido,setTableroElegido]=useState<{turno:string|null|undefined;id:string}|null>(null);
  const tableroVista=tableroElegido&&tableroElegido.turno===c.actual?tableroElegido.id:((observador||actor)?.en_dimension||'');
  const dimensionVista=tableroVista?c.dimensiones?.find(d=>d.id===tableroVista):undefined;
  const mapaMirada=useMemo(()=>dimensionVista?dimensionVista.mapa:campoMirada?mapaVisible(c.mapa,new Set(campoMirada.casillas)):c.mapa,[c.mapa,campoMirada,dimensionVista]);
  const enTableroVista=useMemo(()=>new Set(c.miembros.filter(m=>(m.en_dimension||'')===(dimensionVista?.id||'')).map(m=>m.id)),[c.miembros,dimensionVista]);
  const orientable=c.fase==='preparacion'?observador:c.fase==='en_curso'&&(!observador||observador.id===actor?.id)?actor:undefined;
  // Iluminación: el GM ve todas las luces y ondas; mirando como una criatura, solo lo que ella distingue.
  const luzTablero=useMemo<VistaLuz|null>(()=>{
    if(!c.politica?.luz||dimensionVista)return null;
    const pos=posicionesTablero(c),vistas=campoMirada?new Set(campoMirada.casillas):null,clave=(p:{x:number;y:number})=>p.x+','+p.y;
    return {hora:c.politica.luz,
      sombras:(campoMirada?.siluetas||[]).map((id,i)=>{const m=c.miembros.find(x=>x.id===id)!;return {id:'sombra-'+i,posicion:pos[id],huella:huellaDe(m)};}),
      ondas:(c.ondas||[]).filter(o=>!campoMirada||(o.autor!==observador?.id&&!campoMirada.fichas.includes(o.autor))).map(o=>({id:o.id,celdas:o.celdas,tamano:o.tamano})),
      focos:focosDeLuz(c).filter(f=>!vistas||vistas.has(clave(f))),
      antorchas:(c.antorchas||[]).filter(a=>!vistas||vistas.has(clave(a.posicion))).map(a=>({id:a.id,posicion:a.posicion}))};
  },[c,campoMirada,observador,dimensionVista]);
  const portador=c.fase==='preparacion'?observador:actor;
  const alcanzablesTablero=useMemo(()=>actor&&c.fase==='en_curso'?casillasAlcanzables(c,actor.id):{},[c,actor]);
  useEffect(()=>{setModoMovimiento(false);setCentro(null);setLegendaria(null);setLegendariaObjetivo('');},[c.actual]);
  useEffect(() => {
    const atajo = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || ocupado || biblioteca || pendiente || potenciacion || !actor || c.fase !== "en_curso") return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input,select,textarea,button,summary"))) return;
      const index = "qwer".indexOf(event.key.toLowerCase());
      if(index<0)return;
      const a=lista[index],guardia=index===lista.length&&!actor.accion_usada&&restante?.principal!==0&&!actor.rafaga?.restantes;
      if(a?bloqueoAccion(a,actorParaAcciones(actor),true,restante,forzar):!guardia)return;
      event.preventDefault();
      setAccion(a?.id||'guardia');setCentro(null);setModoMovimiento(false);
    };
    window.addEventListener("keydown", atajo);
    return () => window.removeEventListener("keydown", atajo);
  }, [actor, lista, ocupado, biblioteca, pendiente, potenciacion, c.fase, forzar, restante]);
  function tarjeta(m: Combatiente) {
    const s = estadisticas(m);
    return (
      <article
        key={m.id}
        className={`battle-unit ${actor && destino === m.id ? "is-target" : ""} ${c.actual === m.id ? "is-current" : ""} ${m.vida <= 0 ? "is-down" : ""} ${c.actual === m.id && m.vida > 0 && m.vida / maxVida(m) <= 0.25 ? "is-critical" : ""}`}
        onClick={(e) => {if(c.fase==='en_curso'&&!ocupado&&actor&&puedeAccion&&!(e.target as HTMLElement).closest('button,input,select,textarea,a,summary'))setObjetivo(m.id);}}
        draggable={!ocupado && c.fase === "preparacion"}
        onDragStart={(e) =>
          e.dataTransfer.setData(
            "application/yugen",
            JSON.stringify({ tipo: "participante", id: m.id }),
          )
        }
      >
        <div className="battle-unit-head">
          <span className="battle-rank">INI {m.iniciativa}</span>
          <span className="battle-id">
            {m.bando === "jugador" ? "Jugador" : m.bando === "enemigo" ? "Enemigo" : "Aliado"}
            {m.nivel!==undefined?` · Nivel ${m.nivel}`:null}
            {c.actual === m.id ? " · EN TURNO" : ""}
          </span>
          {c.fase === "preparacion" && (
            <button
              className="battle-remove"
              disabled={bloqueado}
              title="Retirar del combate sin borrar su ficha"
              aria-label={`Retirar ${m.nombre}`}
              onClick={() => void quitar(m)}
            >
              <Trash2 size={13} />
              Retirar
            </button>
          )}
        </div>
        <div className="battle-identity">
        <RetratoCombate activo={c.fase === "en_curso" && c.actual === m.id} nombre={m.nombre} src={fotoDe(m)} />
        <div><h3>
          <button
            className={`battle-target-name ${destino === m.id ? "target-selected" : ""}`}
            disabled={
              ocupado || !puedeAccion || c.fase !== "en_curso"
            }
            title={
              efecto?.efecto === "dano"
                ? "Seleccionar objetivo: " + m.nombre
                : "Seleccionar a " + m.nombre
            }
            onClick={() => {
              setObjetivo(m.id);
            }}
          >
            {m.nombre}
          </button>
        </h3>
        <span className="battle-owner-tag">{c.actual === m.id ? "En turno" : m.bando === "jugador" ? "Aliado" : "Adversario"}</span>
        </div></div>
        {actor && destino === m.id && <span className="battle-state target"><Crosshair size={12} /> Objetivo</span>}
        <button className="battle-button battle-inventory-open" disabled={bloqueado} onClick={()=>void abrirEquipoActual(m)}>Inventario y equipo</button>
        {m.personaje_id && (
          <span className="battle-owner-tag">Personaje de jugador</span>
        )}
        <EvolucionCombateGM m={m} fase={c.fase} lineaPlantilla={m.forja_id?lineas[m.forja_id]:null} deshabilitado={bloqueado}
          onEvolucionar={(etapa,t)=>void evolucionarParticipante(m,etapa,t)} onHistorica={etapa=>void recrearHistorica(m,etapa)}/>
        {c.fase==='preparacion'&&<details className="battle-size">
          <summary>Tamaño en este encuentro · {huellaDe(m).ancho} × {huellaDe(m).alto}</summary>
          <fieldset disabled={bloqueado}>
            <EditorHuella titulo={`Tamaño de ${m.nombre}`} valor={m.configuracion.huella} defecto="1 × 1 por defecto"
              onChange={h=>void ejecutar(()=>guardar(configurarHuellaParticipante(c,m.id,h)))}/>
          </fieldset>
        </details>}
        {c.actual === m.id && m.vida > 0 && m.vida / maxVida(m) <= 0.25 && (
          <p className="battle-danger-label">Vida crítica · Es su turno</p>
        )}
        <div className="battle-vital">
          <span>
            VIDA{" "}
            <b>
              {m.vida}/{maxVida(m)}
            </b>
          </span>
          <div>
            <i style={{ width: `${(100 * m.vida) / maxVida(m)}%` }} />
          </div>
        </div>
        <div className="battle-metrics">
          <span>
            <Shield size={13} />
            ARM <b>{s.armadura || 0}</b>
          </span>
          <span>
            PH{" "}
            <b>
              {m.ph}/{s.ph || 0}
            </b>
          </span>
          <span>
            Fatiga{" "}
            <b>
              {m.fatiga}/{s.fatiga || 0}
              {m.agotado ? " · AGOTADO" : ""}
            </b>
          </span>
        </div>
        {!!m.motor?.modificadores.length && <div className="battle-metrics">{m.motor.modificadores.map((x,i)=><span key={i} title={x.cambios.map(v=>`${v.atributo}: ${v.operacion} ${v.valor}`).join(' · ')}>{x.nombre} · {x.duracion?`${x.duracion} turnos`:'combate'}</span>)}</div>}
        {!!m.motor?.progreso.length && <p className="text-xs text-amber-300">Progreso permanente: {m.motor.progreso.map(x=>`${x.atributo} ${x.delta>0?'+':''}${x.delta}`).join(' · ')}</p>}
        {(s.fatiga || 0) > 0 && <div className="battle-fatigue-pips" aria-hidden="true">{Array.from({ length: Math.min(12, Math.max(0, Math.floor(s.fatiga || 0))) }, (_, i) => <i className={i < m.fatiga ? "filled" : ""} key={i} />)}</div>}
        {m.arma && (
          <p className="battle-weapon">
            <Flame size={13} />
            {m.arma.nombre} · {formula(m.arma.efecto)} · {m.arma.restantes}{" "}
            turnos
          </p>
        )}
        <div className="battle-states" aria-label="Estados activos">
          {m.vida <= 0 && <span className="battle-state">Fuera de combate</span>}
          {m.agotado && <span className="battle-state">Agotado</span>}
          {estadosVisibles(m).map((e) => <span className={`battle-state estado-${e.categoria||'narrativo'}`} key={e.id} title={e.frase} tabIndex={0}><IconoYugen id={e.icono} size={12}/> {e.nombre.split(':')[0]}{e.restantes > 0 ? ` · ${e.restantes}` : ""}</span>)}
          {recursosVisibles(m,true).map(r=><span className="battle-state battle-recurso" key={r.id} style={{['--recurso' as string]:r.color||'var(--color-gold)'}} title={`${r.nombre}: ${r.saldo} / ${r.tope}`}>◆ {r.nombre} {r.saldo}/{r.tope}</span>)}
          {!m.estados.length && !m.agotado && m.vida > 0 && <span className="battle-no-state">Sin estados</span>}
        </div>
        <details>
          <summary>Equipo, pasivas y configuración</summary>
          <label className="battle-portrait-setting">
            Imagen del personaje (opcional)
            <input type="text" placeholder="https://… o /personajes/axel.webp" defaultValue={retratos[claveRetrato(m)] || ""} key={`${claveRetrato(m)}:${retratos[claveRetrato(m)] || ""}`} onBlur={(e) => configurarRetrato(m, e.target.value)} />
            <small>Se recuerda en este navegador. Vacío: mostrar iniciales.</small>
          </label>
          <div className="battle-traits">
            <label>
              Bono de salvación
              <input
                type="number"
                min="-1000"
                max="1000"
                disabled={bloqueado}
                key={`${m.id}:${m.stats.salvacion || 0}`}
                defaultValue={m.stats.salvacion || 0}
                onBlur={(e) => {
                  if (Number(e.target.value) !== (m.stats.salvacion || 0))
                    void ejecutar(() =>
                      guardar(
                        configurarParticipante(c, m.id, {
                          salvacion: Number(e.target.value),
                        }),
                      ),
                    );
                }}
              />
            </label>
            <label>
              Cercanía
              <select
                disabled={bloqueado}
                value={m.grupo_cercania || ""}
                onChange={(e) =>
                  void ejecutar(() =>
                    guardar(
                      configurarParticipante(c, m.id, {
                        grupo_cercania: e.target.value,
                      }),
                    ),
                  )
                }
              >
                <option value="">Separado</option>
                {["A", "B", "C", "D"].map((g) => (
                  <option key={g} value={g}>
                    Grupo {g}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                disabled={bloqueado}
                checked={m.corrupto || false}
                onChange={(e) =>
                  void ejecutar(() =>
                    guardar(
                      configurarParticipante(c, m.id, {
                        corrupto: e.target.checked,
                      }),
                    ),
                  )
                }
              />{" "}
              Oscuridad / corrupción
            </label>
          </div>
          <p>
            Iniciativa d20 ({m.dado_iniciativa}) +{" "}
            {m.iniciativa - m.dado_iniciativa}. Impacto +{s.bono_impacto || 0};
            daño +{s.dano || 0}.
          </p>
          {Object.entries(m.configuracion.equipamiento || {}).map(([k, p]) => (
            <p key={k}>
              {k}: {p.nombre}
            </p>
          ))}
          {reglas(m).map((r) => (
            <p key={r.id}>
              {r.nombre} · {r.condicion} ·{" "}
              {Object.entries(r.bonos)
                .filter(([, v]) => v)
                .map(([k, v]) => `${k} ${v >= 0 ? "+" : ""}${v}`)
                .join(", ")}
            </p>
          ))}
          {m.estados.length>0&&<ChipsEstado estados={estadosVisibles(m)}/>}
        </details>
        <ControlArtefactoGM c={c} m={m} artefactos={artefactosGM} ocupado={bloqueado} aplicar={f=>void ejecutar(()=>guardar(f(c)))}/>
      </article>
    );
  }
  return (
    <main className="battle-theme">
      {c.miembros.filter(m=>m.contencion||definicionContencion(m)).map(m=><aside key={m.id} className="battle-action" aria-label={`Contención de ${m.nombre}`}>
        <strong>Contención de {m.nombre}</strong>
        <p>{m.contencion?.estado==='despertar_pendiente'?'Despertar pendiente de preparar el siguiente encuentro.':m.contencion?.estado==='agrietada'?`Agrietada · próximo desgaste ${(m.contencion.turnos+1)*(m.contencion.def?.dados_por_turno||1)}d${m.contencion.def?.caras||20}.`:m.contencion?.estado==='liberada'?'Liberada.':'Intacta.'}</p>
        {!m.contencion&&c.fase==='en_curso'&&m.vida>0&&<button type="button" disabled={bloqueado} onClick={async()=>{if(await confirmar({titulo:'Liberar la contención',mensaje:`¿Confirmar la liberación de ${m.nombre} en este encuentro?`,aceptar:'Liberar'}))void ejecutar(()=>guardar(liberarContencion(c,m.id)));}}>Liberar contención</button>}
      </aside>)}
      {potenciacion&&<MenuPotenciador accion={accionPotenciada||potenciacion.tecnica} ocupado={bloqueado} bloqueo={bloqueoPotenciado}
        onCancelar={()=>setPotenciando(null)} onConfirmar={elecciones=>{
          if(bloqueoPotenciado||!actorPotenciado||!accionPotenciada)return;
          setPotenciando(null);
          const orden=potenciacion.orden;
          const centro=potenciacion.version!==version&&requiereFichaApuntada(accionPotenciada.efecto)?undefined:orden.centro;
          void aplicarAccion(actorPotenciado,accionPotenciada,{...orden,centro},elecciones);
        }}/>}
      {oferta&&(decideGM
       ?<MenuReaccion oferta={oferta} ocupado={ocupado||segura.pendiente} onDecidir={si=>void ejecutar(()=>guardar(responderReaccion(c,oferta.defensor,si)))}/>
       :<EsperandoReaccion nombre={oferta.nombre}/>)}
      {roll && c.fase !== "en_curso" && (
        <AnimacionDados
          key={JSON.stringify(roll)}
          nombre={roll.nombre}
          dados={roll.dados}
          detalle={roll.detalle}
          onClose={() => setRoll(null)}
        />
      )}
      {flotante && (
        <div
          key={flotante.id}
          role="status"
          className={`battle-floating-result ${flotante.texto === "Critico" ? "result-critical" : flotante.texto === "Fallo critico" ? "result-fumble" : ""}`}
        >
          {flotante.texto}
        </div>
      )}

      {pendiente && (
        <div className="battle-modal-backdrop">
          <section
            className="battle-setup"
            role="dialog"
            aria-modal="true"
            aria-labelledby="setup-title"
          >
            <h2 id="setup-title">Preparar a {pendiente.f.nombre}</h2>
            <p>
              Esta ficha aún no define vida de combate. Confirma sus valores
              totales, incluido el equipo, para este encuentro. La ficha
              original se conserva.
            </p>
            <div>
              {Object.entries(vitales).map(([k, v]) => (
                <label key={k}>
                  {k}
                  <input
                    type="number"
                    min={k === "vida" ? 1 : 0}
                    value={v}
                    onChange={(e) =>
                      setVitales((prev) => ({
                        ...prev,
                        [k]: Number(e.target.value),
                      }))
                    }
                  />
                </label>
              ))}
            </div>
            {error && <p role="alert">{error}</p>}
            <button
              autoFocus
              disabled={bloqueado}
              className="battle-primary"
              onClick={() => void confirmarAlta()}
            >
              Añadir al campo
            </button>
            <button
              disabled={bloqueado}
              className="battle-button"
              onClick={() => setPendiente(null)}
            >
              Cancelar
            </button>
          </section>
        </div>
      )}
      <Cabecera kanji="戦" migas="Kuroi · Sesión" titulo="Campo de batalla" subtitulo="Un personaje, una acción. El sistema lleva las cuentas."
        acciones={<div className="battle-header-actions"><PantallaCombate/>
        <button className="battle-button" onClick={abrirBiblioteca} aria-expanded={biblioteca} aria-controls="battle-library"><BookOpen size={16} aria-hidden="true" />Personajes</button>
        <Link className="battle-button" href="/dm/forja">
          La creación
        </Link></div>}/>
      {c.fase==="preparacion"&&<section className="arena-lobby" aria-label="Preparación de la batalla">
        <h2>Elige tu combate</h2>
        <div className="arena-modos">{([
          ["entrenamiento","Práctica","Prueba habilidades y estrategias en una copia temporal."],
          ["oficial","Combate de campaña","Conserva los resultados y adjudica experiencia y botín al cierre."]
        ] as const).map(([modo,titulo,detalle])=>{
          const elegido=(c.politica?.modo||"oficial")===modo;
          return <button type="button" key={modo} aria-pressed={elegido} disabled={bloqueado}
            onClick={()=>{if(!elegido)void ejecutar(()=>guardar({...c,politica:{...nuevoCombate().politica!,...c.politica,modo}}))}}>
            <span aria-hidden="true">{modo==="oficial"?<Swords/>:<Dices/>}</span><strong>{titulo}</strong><small>{detalle}</small>{elegido&&<b>Seleccionado</b>}
          </button>})}</div>
        <div className="arena-preparar"><button className="battle-button" disabled={bloqueado} onClick={abrirBiblioteca}>Elegir combatientes</button>
        <button className="battle-button" onClick={()=>{const panel=document.querySelector<HTMLDetailsElement>('#arena-mapa details');if(panel){panel.open=true;panel.scrollIntoView({block:"start"});panel.querySelector("summary")?.focus()}}}>Preparar escenario</button>
        <span>{c.miembros.filter(m=>m.bando==="jugador").length} aliados · {c.miembros.filter(m=>m.bando==="enemigo").length} enemigos</span>
        <button className="battle-primary" disabled={bloqueado||!c.miembros.length} onClick={()=>void avanzar()}>Iniciar {c.politica?.modo==="entrenamiento"?"práctica":"combate"}</button></div>
      </section>}
      <div className="battle-toolbar">
        <input
          aria-label="Nombre del encuentro"
          disabled={bloqueado}
          value={nombre}
          maxLength={120}
          onChange={(e) => setNombre(e.target.value)}
        />
        <select
          disabled={bloqueado}
          aria-label="Encuentros guardados"
          value={partidas.some((p) => p.id === id) ? id : ""}
          onChange={(e) => {
            const p = partidas.find((p) => p.id === e.target.value);
            if (p) void abrir(p);
          }}
        >
          <option value="">Encuentros guardados</option>
          {partidas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
        <button disabled={bloqueado} className="battle-button" onClick={nuevo}>
          <Plus size={13} />
          Nuevo
        </button>
        <button
          disabled={bloqueado}
          className="battle-button"
          onClick={() => void ejecutar(() => guardar(c))}
        >
          <Save size={15} />{ocupado ? "Guardando…" : "Guardar"}
        </button>
        <button
          disabled={bloqueado}
          className="battle-button"
          onClick={() => void cargar()}
        >
          Recargar lista
        </button>
        <button
          disabled={bloqueado || version === 0}
          className="battle-button battle-delete-encounter"
          onClick={() => void borrarEncuentro()}
        >
          <Trash2 size={14} />
          Borrar encuentro
        </button>
        <button
          className="battle-button"
          disabled={bloqueado || c.fase==='finalizado' || !!c.progreso_confirmado || !(c.pasos_deshacer??c.historial?.length)}
          onClick={() => void deshacerUltimo()}
        >
          Deshacer última operación
        </button>
        {c.fase === "en_curso" && c.miembros.filter(m => m.transformacion?.descontrolada).map(m => (
          <button
            key={`realidad-${m.id}`}
            className="battle-button"
            disabled={bloqueado}
            title="Solo el GM puede devolver a su forma base a un personaje que ha perdido el control."
            onClick={() => void ejecutar(() => guardar(volverALaRealidadGM(c, m.id)))}
          >
            Devolver a {m.nombre} a su forma base
          </button>
        ))}
        {c.fase === "en_curso" && (
          <button
            className="battle-button"
            disabled={bloqueado}
            onClick={() => void (async () => {
              if (await confirmar({titulo:"Terminar combate",mensaje:"¿Terminar este combate?",aceptar:"Terminar"}))
                void ejecutar(() => guardar(finalizar(c)));
            })()}
          >
            Terminar combate
          </button>
        )}
        {c.fase !== "en_curso" && (
          <button
            className="battle-button"
            disabled={bloqueado || !c.miembros.length}
            onClick={() => void ejecutar(() => guardar(descansar(c)))}
          >
            Descanso fuera de combate
          </button>
        )}
      </div>
      <div id="arena-mapa"><EditorMapaCombate combate={c} ocupado={bloqueado} onGuardar={next=>ejecutar(()=>guardar(next))}/></div>
      <PanelDimensionesCombate combate={c} ocupado={bloqueado} onGuardar={next=>ejecutar(()=>guardar(next))}/>
      <ConfigurarCiclo combate={c} ocupado={bloqueado} onGuardar={next=>ejecutar(()=>guardar(next))}/>
      {c.fase==='finalizado'&&<ResumenEncuentro onRecargar={refrescarEncuentro} id={id} version={version} combate={c} ocupado={bloqueado}/>}
      {c.politica?.modo!=='entrenamiento'&&c.fase==='finalizado'&&c.miembros.some(m=>m.personaje_id&&m.motor?.progreso.length)&&<section className="rounded-xl border border-amber-800 p-4"><h2 className="font-semibold">Progreso permanente de jugadores</h2><p className="my-2 text-sm text-neutral-400">El crecimiento de reglas se confirma junto con las recompensas. También puedes aplicarlo aquí; después el resultado queda cerrado para revisiones. Las plantillas de la Forja conservan sus valores originales.</p><button className="battle-button" disabled={bloqueado||!!c.progreso_confirmado} onClick={()=>void confirmarProgreso()}>{c.progreso_confirmado?'Progreso aplicado':'Aplicar progreso a las fichas'}</button></section>}
      {ventanaInvocacion()}
      <VentanaInventario abierta={!!editorEquipo} onCerrar={()=>setEditorEquipo(null)} titulo={`Inventario de ${c.miembros.find(m=>m.id===editorEquipo?.actor)?.nombre||'participante'}`} consumibles={editorEquipo?.actor===actor?.id?consumiblesBarra(mochilaActor,[]).map(x=>({id:x.nombre,nombre:x.nombre,cantidad:x.cantidad,imagen_url:x.imagen_url})):[]} fijados={fijados} onFijados={editorEquipo?.actor===actor?.id?ids=>{setFijados(ids);guardarFijados(actor?.id||'',ids);}:undefined}>{editorEquipo&&<EditorEquipoCombate key={`${editorEquipo.actor}:${editorEquipo.contexto.version}`} catalogo={c.fase==='preparacion'&&!c.miembros.find(m=>m.id===editorEquipo.actor)?.personaje_id?objetosMochila:undefined} onAgregar={agregarObjetoMochila} contexto={editorEquipo.contexto} solicitud={{combate_id:id,actor_id:editorEquipo.actor}} onCerrar={()=>setEditorEquipo(null)} onGuardado={async()=>{await refrescarEncuentro();setEditorEquipo(null);}}/>}</VentanaInventario>
      <MetricasCombate/>
      <EstadoAccionCombate estado={segura.estado} revisando={segura.revisando} onComprobar={segura.comprobar} onReintentar={segura.reintentar} onDescartar={segura.descartar} conexion={conexion}/>
      {error && (
        <p className="battle-error" role="alert">
          {error}
        </p>
      )}
      <div className="battle-layout">
        {biblioteca && <div className={`battle-library-backdrop ${arrastrando ? "is-dragging" : ""}`} onClick={() => setBiblioteca(false)} />}
        {biblioteca && <aside className="battle-library" id="battle-library" aria-label="Biblioteca de personajes" onDragStartCapture={() => setArrastrando(true)} onDragEndCapture={() => setArrastrando(false)}>
          <button className="battle-library-close battle-button" onClick={() => setBiblioteca(false)} aria-label="Cerrar biblioteca"><X size={18} /></button>
          <div className="battle-section-title">
            <Users size={15} />
            <h2>Personajes</h2>
            <span>{catalogo.length}</span>
          </div>
          <p>Arrastra a un bando o utiliza los botones J / E.</p>
          <input
            ref={buscarRef}
            aria-label="Buscar personajes"
            placeholder="Buscar personaje…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          {cargando ? (
            <p>Cargando…</p>
          ) : (
            catalogo
              .filter((p) =>
                p.nombre.toLowerCase().includes(busqueda.toLowerCase()),
              )
              .map((p) => (
                <div
                  key={`${p.origen}:${p.id}`}
                  className="battle-source"
                  draggable={!ocupado && c.fase === "preparacion"}
                  onDragStart={(e) =>
                    e.dataTransfer.setData(
                      "application/yugen",
                      JSON.stringify({
                        tipo: "personaje",
                        id: p.id,
                        origen: p.origen,
                        nivel: nivelesSeleccionados[p.id]??p.nivel??1,
                      }),
                    )
                  }
                >
                  <div>
                    <GripVertical size={13} />
                    <strong>{p.nombre}</strong>
                    <span>{p.clase}</span>
                  </div>
                  <p>
                    {p.origen === "jugador" ? (p.clase === "Compañero NPC" ? "COMPAÑERO NPC" : "JUGADOR") : "LA CREACIÓN"} · Nv. {nivelesSeleccionados[p.id]??p.nivel??1}{maximosSeleccionados[p.id]!==undefined?`–${maximosSeleccionados[p.id]}`:null} ·{" "}
                    {p.stats.vida ?? p.stats.hp ?? "Configurar"} vida ·{" "}
                    {p.stats.armadura || 0} ARM
                  </p>
                  {p.origen==="forja"&&<div className="space-y-2 text-xs">
                    {(p.es_grupo||!!p.configuracion_monstruo?.variantes?.length)&&<label className="block">Nivel del grupo
                      <select className="w-full rounded border border-neutral-700 bg-well p-2" value={maximosSeleccionados[p.id]===undefined?'fijo':'rango'}
                        onChange={e=>{const siguientes={...maximosSeleccionados};if(e.target.value==='fijo')delete siguientes[p.id];else siguientes[p.id]=nivelesSeleccionados[p.id]??p.nivel??1;setMaximosSeleccionados(siguientes);}}>
                        <option value="fijo">Nivel fijo</option><option value="rango">Sortear un nivel por ejemplar</option>
                      </select>
                    </label>}
                    <div className="flex flex-wrap gap-3">
                      <label className="flex items-center gap-2">{maximosSeleccionados[p.id]===undefined?'Nivel':'Nivel mínimo'}
                        <input type="number" min={1} max={p.nivel_maximo||100} value={nivelesSeleccionados[p.id]??p.nivel??1}
                          onChange={e=>{const nivel=Math.max(1,Math.min(p.nivel_maximo||100,Math.floor(Number(e.target.value)||1)));setNivelesSeleccionados(prev=>({...prev,[p.id]:nivel}));setMaximosSeleccionados(prev=>prev[p.id]!==undefined&&prev[p.id]<nivel?{...prev,[p.id]:nivel}:prev);}}
                          className="w-16 rounded border border-neutral-700 bg-well p-1"/>
                      </label>
                      {maximosSeleccionados[p.id]!==undefined&&<label className="flex items-center gap-2">Nivel máximo
                        <input type="number" min={nivelesSeleccionados[p.id]??p.nivel??1} max={p.nivel_maximo||100} value={maximosSeleccionados[p.id]}
                          onChange={e=>setMaximosSeleccionados(prev=>({...prev,[p.id]:Math.min(p.nivel_maximo||100,Math.max(nivelesSeleccionados[p.id]??p.nivel??1,Math.floor(Number(e.target.value)||1)))}))}
                          className="w-16 rounded border border-neutral-700 bg-well p-1"/>
                      </label>}
                    </div>
                  </div>}
                  {p.origen==='forja'&&lineas[p.id]&&<label className="block text-xs">Etapa evolutiva<select aria-label={`Etapa evolutiva de ${p.nombre}`} className="w-full rounded border border-neutral-700 bg-well p-2" value={etapasSeleccionadas[p.id]||etapaVigenteLore(lineas[p.id])?.id||lineas[p.id].inicial} onChange={e=>setEtapasSeleccionadas({...etapasSeleccionadas,[p.id]:e.target.value})}>{lineas[p.id].etapas.map(e=><option key={e.id} value={e.id}>{e.nombre}{e.id===etapaVigenteLore(lineas[p.id])?.id?' · Lore actual':''}</option>)}</select></label>}
                  {!!p.configuracion_monstruo?.variantes?.length&&<label className="block text-xs">Variante<select aria-label={`Variante de ${p.nombre}`} className="w-full rounded border border-neutral-700 bg-well p-2" value={variantesSeleccionadas[p.id]||'aleatorio'} onChange={e=>setVariantesSeleccionadas({...variantesSeleccionadas,[p.id]:e.target.value})}><option value="aleatorio">Sortear variante por aparición</option><option value="una_de_cada">Una de cada variante</option><option value={EQUIPO_BASE}>Especie base</option>{p.configuracion_monstruo.variantes.map(v=><option key={v.id} value={v.id}>{v.nombre}</option>)}</select></label>}
                  {(p.es_grupo||!!p.configuracion_monstruo?.variantes?.length)&&variantesSeleccionadas[p.id]!=='una_de_cada'&&<label className="block text-xs">Cantidad
                    <input type="number" min={1} max={20} value={cantidadesSeleccionadas[p.id]||1}
                      onChange={e=>setCantidadesSeleccionadas({...cantidadesSeleccionadas,[p.id]:Math.max(1,Math.min(20,Math.floor(Number(e.target.value)||1)))})} className="ml-2 w-16 rounded bg-well p-1"/>
                  </label>}
                  {p.monstruo&&<EquipoAparicion nombre={p.nombre} original={p.equipamiento} config={p.configuracion_monstruo}
                    variante={variantesSeleccionadas[p.id]||'aleatorio'} nombres={nombresEquipo} seleccion={equipoAparicion[p.id]||{}}
                    onChange={(perfil,piezas)=>setEquipoAparicion(prev=>({...prev,[p.id]:{...prev[p.id],[perfil]:piezas}}))}/>}
                  <div className="battle-source-actions">
                    <button
                      disabled={bloqueado || c.fase !== "preparacion"}
                      onClick={() => void incorporar(p.id, "jugador", p.origen)}
                    >
                      J · Jugador
                    </button>
                    <button
                      disabled={bloqueado || c.fase !== "preparacion"}
                      onClick={() => void incorporar(p.id, "enemigo", p.origen)}
                    >
                      E · Enemigo
                    </button>
                  </div>
                </div>
              ))
          )}
          {!cargando && !catalogo.filter((p) => p.nombre.toLowerCase().includes(busqueda.toLowerCase())).length && <p>No se encontraron personajes.</p>}
        </aside>}
        <section className="battle-arena">
          <div className="battle-flow">
            <div>
              <span>RONDA</span>
              <strong>{String(c.ronda).padStart(2, "0")}</strong>
            </div>
            <div>
              <span>
                {c.fase === "preparacion"
                  ? "PREPARACIÓN"
                  : c.fase === "finalizado"
                    ? "FINALIZADO"
                    : "TURNO ACTUAL"}
              </span>
              {c.fase === "finalizado" && <Hanko estado="finalizado"/>}<h2>{actor?.nombre || (c.fase === "finalizado" ? "Encuentro finalizado" : "Forma los bandos")}</h2>{restante&&<p className="battle-presupuesto" aria-label="Acciones restantes">Le quedan: {restante.principal} principal{restante.principal===1?'':'es'} · {restante.adicional} adicional{restante.adicional===1?'':'es'} · {restante.legendaria} legendaria{restante.legendaria===1?'':'s'}</p>}
            </div>
            <div className="battle-initiative" aria-label="Orden de iniciativa">
              <span>INICIATIVA · D20</span>
              <div>{[...c.miembros].sort((a, b) => b.iniciativa - a.iniciativa).map((m) => (
                <button key={m.id} className={`battle-initiative-token ${c.actual === m.id ? "active" : ""} ${m.vida <= 0 ? "is-down" : ""}`} onClick={() => mostrarIniciativa(m)} aria-current={c.actual === m.id ? "step" : undefined} title={`Ver tirada de iniciativa de ${m.nombre}`}>
                  <RetratoCombate activo={c.fase === "en_curso" && c.actual === m.id} nombre={m.nombre} src={fotoDe(m)} compacto />
                  <span>{m.nombre}<b><Dices size={13} />{m.iniciativa}</b></span>
                </button>
              ))}{!c.miembros.length && <p>Añade personajes para ordenar sus turnos.</p>}</div>
            </div>
            <button
              disabled={
                ocupado || !c.miembros.length || c.fase === "finalizado"
              }
              className="battle-primary"
              onClick={() => void avanzar()}
            >
              {c.fase === "preparacion" ? "Iniciar combate" : "Siguiente turno"}
            </button>
          </div>
          {c.fase==='en_curso'&&<section className="battle-action battle-legendarias" aria-label="Acciones legendarias">
            <h3>Acciones legendarias</h3>
            {legendarias.length?<>
              {legendarias.map(({m,restantes,acciones:acs})=><div key={m.id} className="battle-legendaria">
                <strong>{m.nombre} · {restantes} por ronda</strong>
                {acs.map(a=><button type="button" key={a.id} aria-pressed={legendaria?.actor===m.id&&legendaria.accion===a.id} disabled={ocupado} onClick={()=>setLegendaria(legendaria?.actor===m.id&&legendaria.accion===a.id?null:{actor:m.id,accion:a.id})}>{a.nombre}</button>)}
              </div>)}
              {legendariaActual&&<p>{legendariaActual.m.nombre} actúa fuera de turno. Elige el objetivo y confirma.
                {' '}<select aria-label="Objetivo de la acción legendaria" value={legendariaObjetivo} onChange={e=>setLegendariaObjetivo(e.target.value)}><option value="">Sin objetivo</option>{c.miembros.map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
                {' '}<button type="button" disabled={ocupado} onClick={()=>void usarLegendaria()}>Usar legendaria</button>
                {' '}<button type="button" onClick={()=>setLegendaria(null)}>Cancelar</button></p>}
            </>:<p>Nadie tiene una legendaria a mano. Kuroi calla hasta la próxima ronda.</p>}
          </section>}
          {c.miembros.length>0&&<><div className="orientacion-tablero">
            <label>Visión del encuentro <select className="bg-well p-1" disabled={bloqueado||c.fase!=='preparacion'||servidorNiebla!==true} value={c.politica?.niebla||''}
              onChange={e=>{const niebla=e.target.value as 'individual'|'bando'|'';void ejecutar(()=>guardar({...c,politica:{...nuevoCombate().politica!,...c.politica,niebla:niebla||undefined}}));}}>
              <option value="">Tablero completo</option><option value="individual">Niebla individual</option><option value="bando">Niebla por bando</option>
            </select></label>
            <label>Ver como <select className="bg-well p-1" value={observador?.id||''} onChange={e=>setVistaMirada(e.target.value)}>
              <option value="">GM · Todo el tablero</option>{c.miembros.map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select></label>
            <label title={HORAS_ENCUENTRO.find(h=>h.valor===c.politica?.luz)?.ayuda||'Sin luz: se ve todo lo que entra en el cono.'}>Iluminación <select className="bg-well p-1" disabled={bloqueado||c.fase!=='preparacion'||servidorLuz!==true} value={c.politica?.luz||''}
              onChange={e=>{const luz=e.target.value as HoraEncuentro|'';void ejecutar(()=>guardar({...c,politica:{...nuevoCombate().politica!,...c.politica,luz:luz||undefined}}));}}>
              <option value="">Sin iluminación</option>{HORAS_ENCUENTRO.map(h=><option key={h.valor} value={h.valor}>{h.nombre}</option>)}
            </select></label>
            {c.fase==='preparacion'&&servidorNiebla===false&&<small>Actualiza el servidor de combate para activar la niebla multijugador.</small>}
            {c.fase==='preparacion'&&servidorNiebla===true&&servidorLuz===false&&<small>Actualiza el servidor de combate para activar la iluminación.</small>}
            {c.politica?.luz&&!c.politica?.niebla&&<small>Con «Tablero completo» los jugadores lo ven todo: elige una niebla para que la oscuridad oculte.</small>}
          </div>
          {c.politica?.luz&&portador&&c.fase!=='finalizado'&&<PanelAntorcha quien={portador.nombre} antorcha={portador.antorcha?{nombre:portador.antorcha.nombre,restantes:portador.antorcha.apaga_en_ronda==null?null:Math.max(0,portador.antorcha.apaga_en_ronda-c.ronda)}:null}
            puede={portador.vida>0&&!c.reaccion_pendiente} ocupado={bloqueado}
            onAccion={a=>void ejecutar(()=>guardar(({encender:encenderAntorcha,soltar:soltarAntorcha,recoger:recogerAntorcha})[a](c,portador.id)))}/>}{!!c.dimensiones?.length&&<div role="group" aria-label="Tablero que ves" className="flex flex-wrap gap-2 my-2 text-sm">{[{id:'',nombre:'Campo principal'},...c.dimensiones.map(d=>({id:d.id,nombre:d.nombre}))].map(t=><button key={t.id||'principal'} type="button" className={`px-3 py-1 rounded border ${tableroVista===t.id?'border-violet-400 bg-violet-900/40':'border-neutral-700'}`} aria-pressed={tableroVista===t.id} onClick={()=>setTableroElegido({turno:c.actual,id:t.id})}>{t.nombre}{t.id&&` · ${c.miembros.filter(m=>m.en_dimension===t.id).length} dentro`}</button>)}</div>}
          <TableroCombate luz={luzTablero} niebla={dimensionVista?undefined:campoMirada} perspectiva={observador?.id} rumbo={orientable?rumboDe(orientable):undefined}
            onGirar={orientable&&orientable.vida>0&&!c.reaccion_pendiente?direccion=>void ejecutar(()=>guardar(girarMirada(c,orientable.id,direccion))):undefined} ocular={(observador||actor)&&c.fase==='en_curso'?vistaOcular(c,(observador||actor)!.id):null} turnoPropio={c.fase==='en_curso'&&!!actor&&c.actual===actor.id} mapa={mapaMirada} key={id+':'+(observador?.id||'gm')} habilidad={!observador&&c.fase==='en_curso'?efecto:undefined} lanzador={actor?.id} centro={centro} bloqueoHabilidad={bloqueoElegida} bloqueosObjetivo={accionElegida?.bloqueos_objetivo} objetivosExcepcion={accionElegida?.objetivos_excepcion} puedeApuntar={puedeAccion&&c.fase==='en_curso'} onApuntar={(p,id)=>{setCentro(p);setObjetivo(id||'');}} evento={observador?undefined:c.evento_visual} fichas={(campoMirada&&!dimensionVista?fichasTablero.filter(f=>campoMirada.fichas.includes(f.id)):fichasTablero).filter(f=>enTableroVista.has(f.id))} {...(dimensionVista?{columnas:dimensionVista.mapa.columnas,filas:dimensionVista.mapa.filas}:dimensionesTablero(c))} actual={c.actual} objetivo={destino} moviendo={!observador&&modoMovimiento&&c.fase==='en_curso'} alcanzables={alcanzablesTablero} ocupado={bloqueado} onObjetivo={setObjetivo} onMover={p=>{if(actor)void ejecutar(()=>guardar(desplazar(c,actor.id,p)));}} puedeEjecutar={!observador&&!!actor&&actor.vida>0&&puedeAccion&&c.fase==='en_curso'} onEjecutar={sel=>{if(sel.objetivo)setObjetivo(sel.objetivo);if(sel.centro)setCentro(sel.centro);void resolver(sel.objetivo??'',{centro:sel.centro});}}/></>}
          {c.fase==='en_curso'&&actor&&<BarraCombate
            actor={{...actor,capa:capaCombatiente(actor),estados:actor.estados.map(e=>e.nombre),estados_detalle:estadosVisibles(actor),recursos:recursosVisibles(actor,true),
              guardia:{nombre:conceptosDe(actor).guardia.nombre,frase:describirConcepto(conceptosDe(actor).guardia)},
              ph:phDisponibles(pagadorDe(c,actor)),derribado:actor.estados.some(e=>e.tipo==='derribado'),stats:{...estadisticas(actor),ph:estadisticas(pagadorDe(c,actor)).ph||0},max_vida:maxVida(actor),imagen_url:fotoDe(actor)}}
            acciones={lista} avisoAccion={error}
            restante={restante||undefined} seleccion={elegida} puede={actor.vida>0} ocupado={bloqueado}
            onLevantarse={()=>void ejecutar(()=>guardar(levantarse(c,actor.id)))}
            onSeleccion={id=>{setAccion(id);setCentro(null);setModoMovimiento(false);}}
            onResolver={id=>void resolver(undefined,{accion:id})} onPasar={()=>{setModoMovimiento(false);void avanzar();}}
            onInventario={()=>void abrirEquipoActual()} consumibles={consumibles} onConsumible={id=>void usarConsumible(id)}
            objetivo={efecto?.tablero?(centro?`Casilla ${centro.x+1}, ${centro.y+1}`:undefined):c.miembros.find(m=>m.id===destino)?.nombre}
            moviendo={modoMovimiento} onMovimiento={()=>setModoMovimiento(v=>!v)} movimiento={movimientoRestante(actor)}
            forzar={forzar} onForzar={setForzar}
            dados={eventoDados?.dados??roll?.dados} tiradaId={eventoDados?.id??roll?.id}
            nombreTirada={eventoDados?.accion||eventoDados?.nombre||roll?.nombre} resultado={eventoDados?eventoDados.resultado:flotante?.texto}
          />}
          <details className="battle-team-details" open={c.fase==='preparacion'}><summary>Participantes, equipo y ajustes</summary>
          <div className="battle-teams">
            {(["jugador", "enemigo"] as Bando[]).map((b) => (
              <section
                key={b}
                className={`battle-team team-${b}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => soltar(e, b)}
                aria-label={`Bando ${b}`}
              >
                <div className="battle-section-title">
                  <span className="battle-team-dot" />
                  <h2>Bando {b}</h2>
                  <span>{c.miembros.filter((m) => m.bando === b).length}</span>
                  {c.fase === "preparacion" && <button className="battle-button battle-add" disabled={bloqueado} onClick={abrirBiblioteca}><Plus size={14} /> Añadir</button>}
                </div>
                {c.fase==='preparacion' && presupuestos[b].participantes>0 && <p>
                  Presupuesto de catálogo · {presupuestos[b].medidos ? `${presupuestos[b].ipe.toFixed(2)} IPE` : 'Sin medición'}
                  {' · '}{presupuestos[b].medidos}/{presupuestos[b].participantes} participantes medidos
                </p>}
                {c.miembros.some((m) => m.bando === b) ? (
                  <div className="battle-team-grid">
                    {c.miembros.filter((m) => m.bando === b).map(tarjeta)}
                  </div>
                ) : (
                  <div className="battle-drop">
                    <Users size={28} />
                    <p>Arrastra un personaje aquí</p>
                    <span>Se calcularán equipo, pasivas e iniciativa.</span>
                    <button className="battle-button" disabled={bloqueado || c.fase !== "preparacion"} onClick={abrirBiblioteca}>Elegir personaje</button>
                  </div>
                )}
              </section>
            ))}
          </div>
          </details>
          <>
          {c.fase === "preparacion" && <details className="battle-action battle-options"><summary>Opciones del encuentro</summary>            <label className="battle-rule">
              Regla de armadura
              <select
                disabled={bloqueado || c.fase !== "preparacion"}
                value={c.regla}
                onChange={(e) =>
                  void ejecutar(() =>
                    guardar({
                      ...c,
                      regla: e.target.value as Combate["regla"],
                    }),
                  )
                }
              >
                <option value="impacto">Impacto: 1d20 + bono ≥ ARM</option>
                <option value="reduccion">Daño automático menos ARM</option>
                <option value="directo">Daño directo</option>
              </select>
            </label>
            <p>
              En impacto: 1 natural falla, 20 natural duplica los dados de daño.
              Sin gasto de Fatiga recuperas 1 al terminar; al máximo requiere
              descanso. Las salvaciones elementales son d20 + salvacion contra
              CD 12. Los estados narrativos se registran; los estados
              automáticos configurados sí se resuelven. Los grupos de cercanía
              determinan chispas y Superconducción.
            </p>
          </details>}</>

        </section>
      <section className="battle-log">
        <div className="battle-section-title">
          <ScrollText size={15} />
          <h2>Registro</h2>
          <span>{version ? "GUARDADO EN SUPABASE" : "SIN GUARDAR"}</span>
        </div>
        <div>
          {c.registro.length ? (
            c.registro.map((l, i) => <p key={i}>{l}</p>)
          ) : (
            <p>
              Aquí aparecerán las tiradas, los costes y los cambios de recursos.
            </p>
          )}
        </div>
      </section>
      </div>
    </main>
  );
}


