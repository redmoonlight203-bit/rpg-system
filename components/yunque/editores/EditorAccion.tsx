'use client';
// Editor de una acción dentro de su nodo: fichas para efecto, elemento y naturaleza; dados y costes como ruedas.
import {OPCIONES_ELEMENTO_O_NINGUNO} from '../../../lib/catalogos';
import {SelectorRegla} from '../../SelectorRegla';
import {Fichas,Rueda,Texto,type Opcion} from '../Controles';
import {elementoDe,formaGratis,grupoBarra,tipoPresupuesto,type TipoPresupuesto} from '../../../lib/combate';
import {nuevaOrden} from '../../../lib/ordenes-condicionadas';
import {nuevaContencion} from '../../../lib/contencion';
import {formula,type Efecto} from '../../../lib/creacion';
import {Interruptor} from '../Controles';
import EditorDefensas from './EditorDefensas';
import FichasGrimorioElementos from '../../grimorio/FichasGrimorioElementos';
import EditorRasgo,{rasgoVacio} from './EditorRasgo';
import EditorConcepto from './EditorConcepto';
import ImagenAccion from './ImagenAccion';
import {DESARMADO_BASE} from '../../../lib/conceptos-basicos';
import {ETIQUETAS,NOMBRE_ETIQUETA,etiquetasDe} from '../../../lib/rasgos';
import type {Borrador} from '../../../lib/yunque-borrador';
import type {Nodo} from '../../../lib/yunque-grafo';
import type {Operacion} from '../../../lib/yunque-operaciones';

export type EditorNodoProps={b:Borrador;nodo:Nodo;operar:(o:Operacion)=>void};
const EFECTOS:Opcion<Efecto['efecto']>[]=[
 {valor:'desplazamiento',nombre:'Dash',icono:'ojo',ayuda:'Desplazamiento a una casilla libre.'},
 {valor:'dano',nombre:'Atacar',icono:'espada',ayuda:'Un golpe, disparo o hechizo que causa daño.'},
 {valor:'curacion',nombre:'Curar',icono:'pocion',ayuda:'Recupera vida sin superar el máximo.'},
 {valor:'estado',nombre:'Estado',icono:'fuego',ayuda:'Veneno, quemadura, aturdir o un estado propio.'},
 {valor:'crear_arma',nombre:'Crear arma',icono:'arco',ayuda:'Un arma temporal fija o elegida con un dado.'},
 {valor:'transformacion',nombre:'Transformarse',icono:'alma',ayuda:'Cambia estadísticas por etapas.'},
 {valor:'recuperar_ph',nombre:'Recuperar PH',icono:'agua',ayuda:'Devuelve puntos de habilidad.'},
 {valor:'reducir_fatiga',nombre:'Aliviar fatiga',icono:'vida',ayuda:'Reduce el cansancio del objetivo.'},
];
const ELEMENTOS=OPCIONES_ELEMENTO_O_NINGUNO as Opcion<NonNullable<Efecto['elemento']>>[];
const NATURALEZAS:Opcion<NonNullable<Efecto['naturaleza']>>[]=[
 {valor:'automatica',nombre:'Según costes',ayuda:'La naturaleza se deduce de lo que cuesta.'},{valor:'fisica',nombre:'Física',ayuda:'Sin PH ni fatiga.'},
 {valor:'magica',nombre:'Mágica',ayuda:'Gasta PH.'},{valor:'natural',nombre:'Natural',ayuda:'Genera fatiga.'},
];
const SUBMENTE:Opcion<string>[]=['control','miedo','ilusion','confusion','memoria','posesion'].map(v=>({valor:v,nombre:v.replace('ilusion','ilusión').replace('confusion','confusión').replace('posesion','posesión')}));
const IGNORA:Opcion<string>[]=[{valor:'categoria:mental',nombre:'Inmunidad mental'},{valor:'dano:fuego',nombre:'Inmune al fuego'},{valor:'dano:hielo',nombre:'Inmune al hielo'},{valor:'dano:electricidad',nombre:'Inmune al rayo'},{valor:'dano:veneno',nombre:'Inmune al veneno'},{valor:'dano:magico',nombre:'Inmune a la magia'}];
const PRESUPUESTOS:Opcion<TipoPresupuesto>[]=[
 {valor:'principal',nombre:'Principal',ayuda:'Gasta la acción del turno.'},
 {valor:'adicional',nombre:'Adicional',ayuda:'Una extra en tu turno, sin gastar la principal.'},
 {valor:'legendaria',nombre:'Legendaria',ayuda:'Fuera de tu turno, se recarga cada ronda.'}];
const CARAS=[2,3,4,6,8,10,12,20,100];
/** Quita las claves con `undefined` para que el borrador no arrastre campos vacíos. */
const limpio=(e:Efecto):Efecto=>Object.fromEntries(Object.entries(e).filter(([,v])=>v!==undefined)) as Efecto;

export default function EditorAccion({b,nodo,operar,onAnimacion}:EditorNodoProps&{onAnimacion:()=>void}){
 const i=nodo.ruta[1] as number,e=b.efectos[i];
 if(!e)return null;
 const patch=(p:Partial<Efecto>)=>operar({op:'fijar',ruta:nodo.ruta,valor:limpio({...e,...p})});
 function cambiarEfecto(v:Efecto['efecto']){
  if(v===e.efecto)return;
  const p:Partial<Efecto>={efecto:v,vuelo:undefined,tabla_armas:undefined,aprendizaje:undefined,aterrizar:undefined,orden_condicionada:v==='estado'?e.orden_condicionada:undefined};
  if(v==='crear_arma')Object.assign(p,{tablero:undefined,arma_nombre:e.arma_nombre||'Nueva arma',arma_slot:e.arma_slot||'mano_der',duracion:Math.max(1,e.duracion||3)});
  if(v==='desplazamiento')p.tablero={alcance:e.tablero?.alcance||3,forma:'individual',tamano:0,afecta:'todos'};
  if(v==='estado')Object.assign(p,{estado_tipo:'aturdido',estado:e.estado||'Aturdido',duracion:Math.max(1,e.duracion)});
  else p.estado_def=undefined;
  if(v==='transformacion')p.transformacion=e.transformacion||{id:e.id,nombre:e.nombre||'Transformación',tipo:'forma',etapas:[{id:'etapa_1',nombre:'Primera etapa',stats:{vida:20}}]};
  else p.transformacion=undefined;
  patch(p);
 }
 function cambiarNaturaleza(v:NonNullable<Efecto['naturaleza']>){
  patch({naturaleza:v,...(v==='magica'?{coste_ph:Math.max(1,e.coste_ph)}:v==='natural'?{coste_ph:0,coste_fatiga:Math.max(1,e.coste_fatiga||0)}:v==='fisica'?{coste_ph:0,coste_fatiga:0}:{})});
 }
 const dados=e.efecto!=='desplazamiento'&&e.efecto!=='estado'&&e.efecto!=='transformacion'&&!e.tabla_armas;
 const elemental=['dano','crear_arma'].includes(e.efecto)&&!e.tabla_armas;
 const dura=e.efecto==='crear_arma'||e.efecto==='transformacion';
 const pasivo=!!e.solo_pasivo;
 return <div className="yq-editor">
  <label className="yq-campo"><span>{e.solo_pasivo?'Nombre de la pasiva':'Nombre de la acción'}</span><input maxLength={120} value={e.nombre} placeholder="Tajo, Bola de fuego…" onChange={v=>patch({nombre:v.target.value})}/></label>
  {!e.solo_pasivo&&<ImagenAccion valor={e.imagen||''} onChange={url=>patch({imagen:url||undefined})}/>}

  {pasivo&&<>
   <h4 className="yq-ficha-titulo">Defensas e inmunidades</h4>
   <EditorDefensas valor={e.inmunidades||[]} onChange={inmunidades=>patch({inmunidades:inmunidades.length?inmunidades:undefined})} objeto={b.tipo==='objeto'} porTurnos={false}/>
   <Interruptor etiqueta="Concede un rasgo combinable (recursos y potenciadores)" valor={!!e.rasgo} onChange={v=>patch({rasgo:v?e.rasgo||rasgoVacio():undefined})}/>
   {e.rasgo&&<EditorRasgo valor={e.rasgo} onChange={rasgo=>patch({rasgo})}/>}
   <Interruptor etiqueta="Sustituye un concepto básico (desarmado o guardia)" valor={!!e.concepto} onChange={v=>patch({concepto:v?e.concepto||structuredClone({...DESARMADO_BASE,nombre:'Mordisco',dano:{...DESARMADO_BASE.dano,cantidad:2,caras:6,tipo_dano:'perforante'},requiere_mano:false}):undefined})}/>
   {e.concepto&&<EditorConcepto valor={e.concepto} onChange={concepto=>patch({concepto})}/>}
   {e.concepto?.id==='desarmado'&&<button type="button" className="yq-boton" onClick={onAnimacion}>Editar animación</button>}
   <Interruptor etiqueta="Contención irreversible" valor={!!e.contencion} onChange={v=>patch(v?{contencion:nuevaContencion(),estado:e.estado||e.nombre||'Contención'}:{contencion:undefined})}/>
   {e.contencion&&<div className="yq-fila">
    <label>Umbral de vida (%)<Rueda nombre="umbral-contencion" etiqueta="Umbral de ruptura" valor={e.contencion.umbral_pct} min={1} max={99} onChange={umbral_pct=>patch({contencion:{...e.contencion!,umbral_pct}})}/></label>
    <label>Dados añadidos por turno<Rueda nombre="contencion-dados" etiqueta="Dados añadidos por turno" valor={e.contencion.dados_por_turno} min={1} max={10} onChange={dados_por_turno=>patch({contencion:{...e.contencion!,dados_por_turno}})}/></label>
    <label>Caras del dado<Rueda nombre="contencion-caras" etiqueta="Caras del desgaste" valor={e.contencion.caras} valores={CARAS} onChange={caras=>patch({contencion:{...e.contencion!,caras}})}/></label>
    <Interruptor etiqueta="Esperar la confirmación de muerte del GM" valor={e.contencion.requiere_muerte_confirmada!==false} onChange={requiere_muerte_confirmada=>patch({contencion:{...e.contencion!,requiere_muerte_confirmada}})}/>
    <p className="yq-nota">La grieta permanece aunque recuperes vida. El GM ve el desgaste y el aviso de encuentro pendiente.</p>
   </div>}
   {b.tipo==='objeto'&&<>
    <Interruptor etiqueta="El objeto está vivo: tiene su propia vida" valor={!!e.vida_objeto} onChange={v=>patch({vida_objeto:v?e.vida_objeto||{maxima:20}:undefined})}/>
    {e.vida_objeto&&<div className="yq-fila">
     <Texto etiqueta="Nombre de esa vida" valor={e.vida_objeto.nombre||''} max={60} placeholder="El Ate, el espíritu…" onChange={nombre=>patch({vida_objeto:{...e.vida_objeto!,nombre:nombre||undefined}})}/>
     <label>Vida máxima<Rueda nombre="vida_objeto" etiqueta="Vida máxima del objeto" valor={e.vida_objeto.maxima} min={1} max={9999} onChange={maxima=>patch({vida_objeto:{...e.vida_objeto!,maxima:Math.round(maxima)}})} compacta/></label>
    </div>}
    <Interruptor etiqueta="Da luz a quien lo lleva equipado (farol, gema, antorcha de la Forja)" valor={!!e.luz} onChange={v=>patch({luz:v?e.luz||{radio:3,penumbra:2}:undefined})}/>
    {e.luz&&<div className="yq-fila">
     <label>Luz<Rueda nombre="luz-radio" etiqueta="Casillas iluminadas" valor={e.luz.radio} min={0} max={10} onChange={radio=>patch({luz:{...e.luz!,radio:Math.round(radio)}})} compacta/></label>
     <label>Penumbra<Rueda nombre="luz-penumbra" etiqueta="Casillas de penumbra más allá" valor={e.luz.penumbra} min={0} max={6} onChange={penumbra=>patch({luz:{...e.luz!,penumbra:Math.round(penumbra)}})} compacta/></label>
    </div>}
    {e.luz&&<p className="yq-nota">Con iluminación en el encuentro, el portador alumbra a su alrededor mientras lo lleve equipado. No se consume.</p>}
    {e.vida_objeto&&<p className="yq-nota">Su vida es independiente de la del portador: curar al portador no la cura, se guarda entre combates y se gasta con «Cuesta vida del objeto» (Avanzado de una acción).</p>}
   </>}
  </>}
  {!pasivo&&<>
  {['curacion','recuperar_ph','reducir_fatiga'].includes(e.efecto)&&<Fichas etiqueta="Recuperaciones" opciones={EFECTOS.filter(o=>['curacion','recuperar_ph','reducir_fatiga'].includes(o.valor))} valor={e.efecto} onChange={cambiarEfecto}/>}
  {(e.efecto==='desplazamiento'||e.vuelo||e.estado_def?.id.startsWith('movimiento_'))&&<Fichas etiqueta="Movimiento" opciones={[
   {valor:'suelo',nombre:'Desplazarse',icono:'ojo'},{valor:'aire',nombre:'Volar',icono:'ala'},{valor:'agua',nombre:'Nadar',icono:'agua'},{valor:'subsuelo',nombre:'Excavar',icono:'subsuelo'}
  ]} valor={e.vuelo?'aire':e.estado_def?.efectos.find(p=>p.tipo==='capa')?.capa??'suelo'} onChange={modo=>{
   if(modo==='suelo'){patch({efecto:'desplazamiento',estado_def:undefined,vuelo:undefined,estado:'',estado_tipo:undefined,aterrizar:undefined,tablero:{alcance:3,forma:'individual',tamano:0,afecta:'todos'}});return;}
   const capa=modo==='agua'?'agua':modo==='subsuelo'?'subsuelo':'aire';
   const nombre=capa==='agua'?'Nadar':capa==='subsuelo'?'Excavar':'Volar';
   const turnos=Math.max(1,e.duracion||1);
   patch({efecto:'estado',estado:nombre,estado_tipo:'narrativo',duracion:turnos,aterrizar:undefined,vuelo:capa==='aire'||undefined,tablero:{alcance:0,forma:'individual',tamano:0,afecta:'yo'},estado_def:capa==='aire'?undefined:{id:'movimiento_'+capa,nombre,categoria:'fisico',duracion:{tipo:'turnos',turnos},efectos:[{tipo:'capa',capa}]}});
  }}/>}
  <Fichas etiqueta="Qué hace" opciones={b.tipo==='habilidad'?[...EFECTOS,{valor:'invocar',nombre:'Invocar',icono:'espectro',ayuda:'Convertir en una acción de invocación.'}]:EFECTOS} valor={e.efecto} onChange={v=>v==='invocar'?operar({op:'convertir_invocacion',id:e.id}):cambiarEfecto(v)}/>
  {e.efecto==='desplazamiento'&&<label className="yq-campo"><span>Casillas de dash</span><Rueda nombre="dash" etiqueta="Alcance del desplazamiento" valor={e.tablero?.alcance||1} min={1} max={30} onChange={alcance=>patch({tablero:{alcance,forma:'individual',tamano:0,afecta:'todos'}})}/></label>}
  {dados&&<div className="yq-dados" aria-label={`Dados: ${formula(e)}`}>
   <span className="yq-dados-etiqueta">{e.efecto==='crear_arma'?'Daño del arma':'Dados'}</span>
   <div className="yq-dados-linea">
    <Rueda nombre="cantidad" etiqueta={e.rafaga?'Cuántos disparos (un dado cada uno)':'Cuántos dados'} valor={e.cantidad} min={e.rafaga?2:0} max={e.rafaga?20:100} onChange={cantidad=>patch({cantidad})}/>
    <b aria-hidden="true">d</b>
    <Rueda nombre="caras" etiqueta="Caras del dado" valor={e.caras} valores={CARAS} onChange={caras=>patch({caras})}/>
    <b aria-hidden="true">+</b>
    <Rueda nombre="modificador" etiqueta="Cantidad que se suma" valor={e.modificador} min={-999} max={999} onChange={modificador=>patch({modificador})}/>
   </div>
  </div>}
  {e.efecto==='dano'&&!e.tabla_armas&&<>
   <Interruptor etiqueta="Ataque múltiple: cada dado es un disparo" valor={!!e.rafaga} onChange={v=>patch(v
    ?{rafaga:true,cantidad:Math.max(2,Math.min(20,e.cantidad)),componentes:undefined,...(e.tablero&&e.tablero.forma!=='individual'?{tablero:{...e.tablero,forma:'individual',tamano:0}}:{})}
    :{rafaga:undefined})}/>
   {e.rafaga&&<p className="yq-nota">{e.cantidad} disparos de 1d{e.caras}{e.modificador?` ${e.modificador>0?'+':'−'} ${Math.abs(e.modificador)}`:''}: cada uno tira para impactar por separado y puede ir al mismo enemigo o a otro. El coste se paga una vez. Tras el primer disparo solo se puede seguir disparando o moverse; los que queden se pierden al terminar el turno.</p>}
  </>}
  {e.efecto==='estado'&&<Interruptor etiqueta="Implantar una orden condicionada" valor={!!e.orden_condicionada} onChange={v=>patch(v?{orden_condicionada:nuevaOrden(),estado:e.estado||'Orden condicionada',tablero:{forma:'individual',tamano:0,afecta:'enemigos',alcance:8},salvacion:{cd:18,atributo:'salvacion',exito:'anula'}}:{orden_condicionada:undefined})}/>}
  {e.orden_condicionada&&<div className="yq-fila">
   <label>Disparador<select value={e.orden_condicionada.disparador} onChange={x=>{const disparador=x.target.value as NonNullable<Efecto['orden_condicionada']>['disparador'];patch({orden_condicionada:{...e.orden_condicionada!,disparador,resultado:disparador==='ataque'?e.orden_condicionada!.resultado:'cancelar'}});}}>
    <option value="ataque">Ataque a un objetivo</option><option value="tecnica">Uso de otra técnica</option><option value="movimiento">Movimiento voluntario</option>
   </select></label>
   <label>Resultado<select value={e.orden_condicionada.resultado} onChange={x=>patch({orden_condicionada:{...e.orden_condicionada!,resultado:x.target.value as NonNullable<Efecto['orden_condicionada']>['resultado']}})}>
    {e.orden_condicionada.disparador==='ataque'&&<option value="redirigir_aliado">Ataca al aliado alcanzable más cercano</option>}<option value="cancelar">Interrumpe ese intento</option>
   </select></label>
   <label>Rondas<Rueda nombre="orden-rondas" etiqueta="Rondas de vigencia" valor={e.orden_condicionada.rondas} min={1} max={10} onChange={rondas=>patch({orden_condicionada:{...e.orden_condicionada!,rondas}})}/></label>
   <label>Máximo simultáneo<Rueda nombre="orden-max" etiqueta="Órdenes simultáneas" valor={e.orden_condicionada.max_activas} min={1} max={10} onChange={max_activas=>patch({orden_condicionada:{...e.orden_condicionada!,max_activas}})}/></label>
   <Interruptor etiqueta="Segunda salvación al activarse" valor={!!e.orden_condicionada.resistencia} onChange={v=>patch({orden_condicionada:{...e.orden_condicionada!,resistencia:v?{cd:14,atributo:'salvacion'}:undefined}})}/>
   {e.orden_condicionada.resistencia&&<label>CD de resistencia<Rueda nombre="orden-resistencia" etiqueta="CD de resistencia" valor={e.orden_condicionada.resistencia.cd} min={1} max={100} onChange={cd=>patch({orden_condicionada:{...e.orden_condicionada!,resistencia:{...e.orden_condicionada!.resistencia!,cd}}})}/></label>}
   <Interruptor etiqueta="Conservar la orden si termina la fase" valor={!!e.orden_condicionada.persiste_sin_fase} onChange={persiste_sin_fase=>patch({orden_condicionada:{...e.orden_condicionada!,persiste_sin_fase}})}/>
  </div>}
  {e.tablero&&<Interruptor etiqueta="Restringir a los afectados por mi dominio activo" valor={!!e.requiere_dominio} onChange={requiere_dominio=>patch({requiere_dominio:requiere_dominio||undefined})}/>}
  {e.efecto==='estado'&&!e.orden_condicionada&&<p className="yq-nota">Qué estado aplica, cuánto dura y sus bonos se eligen en su nodo «Estado».</p>}
  {elemental&&<Fichas etiqueta="Elemento" opciones={ELEMENTOS} valor={e.elemento_def?undefined:elementoDe(e)} onChange={elemento=>patch({elemento,elemento_def:undefined})} tono="arcano"/>}
  {elemental&&<FichasGrimorioElementos actual={e.elemento_def} onElegir={elemento_def=>patch({elemento:elemento_def.base,elemento_def})}/>}
  {!e.rafaga&&<>
   <Fichas etiqueta="Presupuesto" opciones={PRESUPUESTOS} valor={tipoPresupuesto(e)} onChange={v=>patch({presupuesto:v==='principal'?undefined:v})}/>
   <p className="yq-nota">Legendaria: fuera de tu turno, se recarga cada ronda.{tipoPresupuesto(e)!=='principal'&&` Solo se puede usar si quien la tiene cuenta con acciones ${tipoPresupuesto(e)==='adicional'?'adicionales':'legendarias'}: del núcleo, la raza, el clan o la especie.`}</p>
  </>}
  <Fichas etiqueta="Naturaleza" opciones={NATURALEZAS} valor={e.naturaleza||'automatica'} onChange={cambiarNaturaleza}/>
  <div className="yq-costes">
   <label><span>Coste PH</span><Rueda nombre="coste_ph" etiqueta="PH que gasta" valor={e.coste_ph} min={0} max={999} onChange={coste_ph=>patch({coste_ph})} compacta/></label>
   <label><span>Fatiga</span><Rueda nombre="coste_fatiga" etiqueta="Fatiga que genera" valor={e.coste_fatiga||0} min={0} max={999} onChange={coste_fatiga=>patch({coste_fatiga})} compacta/></label>
   {dura&&<label><span>Turnos</span><Rueda nombre="duracion" etiqueta="Cuántos turnos dura" valor={e.duracion} min={e.efecto==='crear_arma'?1:0} max={999} onChange={duracion=>patch({duracion})} compacta/></label>}
  </div>
  <button type="button" className="yq-boton" onClick={onAnimacion}>Editar animación</button>
  {e.efecto==='dano'&&<fieldset className="yq-fichas yq-etiquetas"><legend>Etiquetas de técnica (potenciadores compatibles)</legend><div>{ETIQUETAS.map(t=>{const derivada=etiquetasDe({...e,etiquetas:[]}).includes(t),on=derivada||!!e.etiquetas?.includes(t);return <button key={t} type="button" aria-pressed={on} disabled={derivada} title={derivada?'Se deduce de la acción':undefined} onClick={()=>{const l=on?(e.etiquetas||[]).filter(x=>x!==t):[...(e.etiquetas||[]),t];patch({etiquetas:l.length?l:undefined});}}><span>{NOMBRE_ETIQUETA[t]}</span></button>;})}</div></fieldset>}
  {(e.efecto==='dano'||e.efecto==='estado')&&<details className="yq-mente">
   <summary>Mente e inmunidades{e.categoria==='mental'?' · mental':''}{e.ignora?.length?` · atraviesa ${e.ignora.length}`:''}</summary>
   <Interruptor etiqueta="Es un efecto mental" valor={e.categoria==='mental'} onChange={v=>patch({categoria:v?'mental':undefined,subcategoria:v?e.subcategoria||'control':undefined})}/>
   {e.categoria==='mental'&&<Fichas etiqueta="Tipo mental" opciones={SUBMENTE} valor={e.subcategoria} onChange={subcategoria=>patch({subcategoria})}/>}
   <fieldset className="yq-fichas"><legend>Atraviesa inmunidades</legend><div>{IGNORA.map(o=>{const on=!!e.ignora?.includes(o.valor);return <button key={o.valor} type="button" aria-pressed={on} onClick={()=>{const l=on?(e.ignora||[]).filter(x=>x!==o.valor):[...(e.ignora||[]),o.valor];patch({ignora:l.length?l:undefined});}}><span>{o.nombre}</span></button>;})}</div></fieldset>
  </details>}
  </>}
  <details className="yq-mente"><summary>Avanzado{e.requisito_forma?' · requisito de forma':''}{e.companero_magico?' · compañero':''}{formaGratis(e)?' · gratis en forma':''}{grupoBarra(e)?` · grupo ${grupoBarra(e)}`:''}</summary>
   <SelectorRegla tipo="forma" opcional textoOpcional="Siempre cuesta lo indicado" etiqueta="Gratis (0 PH) mientras esté en la forma" valor={formaGratis(e)||''} onChange={f=>patch({gratis_en_forma:f||undefined,ley_limitless:undefined})}/>
   <SelectorRegla tipo="grupo" crear opcional textoOpcional="En la barra normal" etiqueta="Grupo en la barra de combate" ayuda="Las acciones del mismo grupo se abren juntas desde un botón (p. ej. «Axioma»)." valor={grupoBarra(e)||''} onChange={g=>patch({grupo_barra:g||undefined,axioma:undefined})}/>
   <Texto etiqueta="Requiere la zona (clave)" valor={e.requiere_zona??''} max={40} placeholder="Sin requisito" ayuda="Solo se usa mientras quien la lanza mantiene una zona con esta clave (p. ej. cumulonimbus)." onChange={v=>{const k=v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40);patch({requiere_zona:k||undefined});}}/>
   <label className="yq-campo"><span>Usos por encuentro (0: sin límite)</span><Rueda nombre="usos_encuentro" etiqueta="Usos por encuentro" valor={e.usos_encuentro||0} min={0} max={20} onChange={v=>patch({usos_encuentro:Math.round(v)||undefined})} compacta/></label>
   <Interruptor etiqueta="Silenciosa: no deja onda de ruido en la oscuridad" valor={!!e.sin_ruido} onChange={v=>patch({sin_ruido:v||undefined})}/>
   {(e.naturaleza==='magica'||(!e.naturaleza||e.naturaleza==='automatica')&&e.coste_ph>0)&&<Interruptor etiqueta="Magia sin destello: no delata al lanzador en la oscuridad" valor={!!e.sin_destello} onChange={v=>patch({sin_destello:v||undefined})}/>}
   {e.salvacion&&e.estado_impacto&&<Interruptor etiqueta="El estado al impactar solo se aplica si falla la salvación" valor={!!e.estado_solo_fallo} onChange={v=>patch({estado_solo_fallo:v||undefined})}/>}
   {e.efecto==='curacion'&&<Interruptor etiqueta="Cura la vida de los objetos vivos del objetivo (no la suya)" valor={!!e.cura_objeto} onChange={v=>patch({cura_objeto:v||undefined})}/>}
   <Interruptor etiqueta="Cuesta vida del objeto vivo equipado" valor={!!e.coste_vida_objeto} onChange={v=>patch({coste_vida_objeto:v?{cantidad:2,caras:12,insuficiente:'impedir'}:undefined})}/>
   {e.coste_vida_objeto&&<>
    <div className="yq-fila">
     <label>Dados<Rueda nombre="cvo-cantidad" etiqueta="Dados de vida sacrificada" valor={e.coste_vida_objeto.cantidad} min={0} max={50} onChange={cantidad=>patch({coste_vida_objeto:{...e.coste_vida_objeto!,cantidad:Math.round(cantidad)}})} compacta/></label>
     <label>Caras<Rueda nombre="cvo-caras" etiqueta="Caras" valor={e.coste_vida_objeto.caras} valores={CARAS} onChange={caras=>patch({coste_vida_objeto:{...e.coste_vida_objeto!,caras}})} compacta/></label>
     <label>Fijo<Rueda nombre="cvo-mod" etiqueta="Cantidad fija" valor={e.coste_vida_objeto.modificador||0} min={-999} max={999} onChange={m=>patch({coste_vida_objeto:{...e.coste_vida_objeto!,modificador:Math.round(m)||undefined}})} compacta/></label>
    </div>
    <Fichas etiqueta="Si no le queda vida suficiente" opciones={[{valor:'impedir',nombre:'No se completa',ayuda:'No se paga nada a medias'},{valor:'hasta_cero',nombre:'Lo vacía hasta 0'}]} valor={e.coste_vida_objeto.insuficiente} onChange={insuficiente=>patch({coste_vida_objeto:{...e.coste_vida_objeto!,insuficiente}})}/>
   </>}
   <Texto etiqueta="Solo contra conectados (clave de la conexión)" valor={e.descarga?.clave??''} max={40} placeholder="Cualquier objetivo" ayuda="Descarga sobre quien conectó otra acción con esta clave (módulo «Conexión»)." onChange={v=>{const k=v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40);patch({descarga:k?{...e.descarga,clave:k}:undefined});}}/>
   {e.descarga&&<Interruptor etiqueta="Tras cada descarga el objetivo puede romper la conexión (salvación CD 12)" valor={!!e.descarga.salvacion_romper} onChange={v=>patch({descarga:{...e.descarga!,salvacion_romper:v?{cd:12,atributo:'salvacion'}:undefined}})}/>}
   <Interruptor etiqueta="Solo se puede usar al alcanzar un atributo o etapa" valor={!!e.requisito_forma} onChange={v=>patch({requisito_forma:v?{atributo:'',minimo:1}:undefined})}/>
   {e.requisito_forma&&<div className="yq-fila">
    <SelectorRegla tipo="atributo" etiqueta="Atributo o etapa" valor={e.requisito_forma.atributo} onChange={atributo=>patch({requisito_forma:{...e.requisito_forma!,atributo}})}/>
    <label>Mínimo<Rueda nombre="minimo" etiqueta="Valor mínimo requerido" valor={e.requisito_forma.minimo} min={-999} max={999} onChange={minimo=>patch({requisito_forma:{...e.requisito_forma!,minimo}})} compacta/></label>
   </div>}
   {e.naturaleza==='magica'||e.coste_ph>0?<>
    <Interruptor etiqueta="Un compañero concede ventaja mágica una vez por ronda" valor={!!e.companero_magico} onChange={v=>patch({companero_magico:v?e.companero_magico||'Compañero':undefined})}/>
    {e.companero_magico!==undefined&&<Texto etiqueta="Nombre del compañero (solo para el registro)" valor={e.companero_magico} max={80} onChange={companero_magico=>patch({companero_magico:companero_magico||'Compañero'})}/>}
   </>:null}
  </details>
 </div>;
}
