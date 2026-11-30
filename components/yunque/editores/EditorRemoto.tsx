'use client';
// Editores de las primitivas «Manifestación remota», «Vínculo remoto», «Cadena» y «Conexión» del Yunque.
// Todo se configura con fichas, ruedas e interruptores; el motor solo conoce las primitivas (lib/manifestacion.ts).
import {Fichas,Interruptor,Rueda,Texto,type Opcion} from '../Controles';
import {TIPOS_DANO} from '../../../lib/catalogos';
import {
 describirManifestacion,validarManifestacion,describirAccionRemota,validarAccionRemota,describirCadena,validarCadena,describirConexion,validarConexion,
 type DefinicionManifestacion,type AccionRemota,type DefinicionCadena,type DefinicionConexion,type AfectaRemoto,type DanoSimple,
} from '../../../lib/manifestacion';

const AFECTA:Opcion<AfectaRemoto>[]=[{valor:'enemigos',nombre:'Enemigos',icono:'espada'},{valor:'aliados',nombre:'Aliados',icono:'escudo'},{valor:'todos',nombre:'Todos',icono:'yugen',ayuda:'Aliados y enemigos por igual'}];
const CARAS=[2,4,6,8,10,12,20];
const limpio=<T extends object>(o:T):T=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined)) as T;
const clave=(t:string,defecto:string)=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').replace(/^(\d)/,'_$1').slice(0,40)||defecto;
function Frase({texto,error}:{texto:string;error:string|null}){
 return <>{texto&&<p className="yq-frase" aria-live="polite">{texto}</p>}{error&&<p role="alert" className="yq-error">{error}</p>}</>;
}
const leer=(f:()=>string)=>{try{return f();}catch{return '';}};
/** Dados de un daño simple (atravesar, cable). */
function Dados<T extends DanoSimple>({valor,onChange,nombre}:{valor:T;onChange:(v:T)=>void;nombre:string}){
 return <div className="yq-dados" aria-label={`${nombre}: ${valor.cantidad}d${valor.caras}`}>
  <span className="yq-dados-etiqueta">{nombre}</span>
  <div className="yq-dados-linea">
   <Rueda nombre={`${nombre}-cantidad`} etiqueta="Cuántos dados" valor={valor.cantidad} min={0} max={50} onChange={cantidad=>onChange({...valor,cantidad:Math.round(cantidad)})}/>
   <b aria-hidden="true">d</b>
   <Rueda nombre={`${nombre}-caras`} etiqueta="Caras del dado" valor={valor.caras} valores={CARAS} onChange={caras=>onChange({...valor,caras})}/>
   <b aria-hidden="true">+</b>
   <Rueda nombre={`${nombre}-mod`} etiqueta="Cantidad que se suma" valor={valor.modificador||0} min={-999} max={999} onChange={m=>onChange(limpio({...valor,modificador:Math.round(m)||undefined}))}/>
  </div>
  <label className="yq-campo"><span>Tipo de daño</span><select value={valor.tipo_dano||''} onChange={ev=>onChange(limpio({...valor,tipo_dano:ev.target.value||undefined}))}><option value="">Sin tipo</option>{TIPOS_DANO.map(t=><option key={t.valor} value={t.valor}>{t.nombre}</option>)}</select></label>
 </div>;
}

export function EditorManifestacion({valor:m,onChange}:{valor:DefinicionManifestacion;onChange:(m:DefinicionManifestacion)=>void}){
 const set=(p:Partial<DefinicionManifestacion>)=>onChange(limpio({...m,...p}));
 const rueda=(k:'movimiento'|'armadura'|'ph'|'vida'|'alcance_separar',etiqueta:string,min:number,max:number)=>
  <label className="yq-campo" key={k}><span>{etiqueta}</span><Rueda nombre={k} etiqueta={etiqueta} valor={m[k]} min={min} max={max} onChange={v=>set({[k]:Math.round(v)} as Partial<DefinicionManifestacion>)} compacta/></label>;
 return <div className="yq-editor">
  <p className="yq-nota">Esta acción separa el objeto equipado: aparece en el tablero con iniciativa y movimiento propios, sin dejar de estar equipado. Su portador conserva los bonos, pasivas y habilidades del objeto.</p>
  <Texto etiqueta="Nombre en el tablero (vacío: el del objeto)" valor={m.nombre||''} max={60} onChange={nombre=>set({nombre:nombre||undefined})}/>
  <div className="yq-zona-pila">
   {rueda('alcance_separar','Aparece a (casillas del portador)',1,30)}
   {rueda('movimiento','Movimiento',0,30)}
   {rueda('armadura','ARM',0,40)}
   {rueda('vida','Vida (a 0 vuelve al portador)',1,999)}
   {rueda('ph','PH propios',0,50)}
  </div>
  <Fichas etiqueta="Vuelve al portador" opciones={[
   {valor:'al_ser_atacado',nombre:'Si la atacan',icono:'escudo',ayuda:'Cualquier intento de ataque la devuelve y el ataque se pierde'},
   {valor:'al_ser_impactado',nombre:'Si la impactan',icono:'espada',ayuda:'Solo un ataque que impactaría la devuelve'},
   {valor:'nunca',nombre:'Solo por contacto',icono:'anillo',ayuda:'Recibe el daño en su propia vida'}]} valor={m.retorno} onChange={retorno=>set({retorno})}/>
  <Fichas etiqueta="Sus técnicas las paga" opciones={[{valor:'portador',nombre:'El portador',icono:'humano'},{valor:'manifestacion',nombre:'Sus PH propios',icono:'pocion'}]} valor={m.paga} onChange={paga=>set({paga})} tono="arcano"/>
  <Interruptor etiqueta="Sus manos siguen reservadas mientras está separado (no se puede equipar otra arma en ellas)" valor={!!m.reservar_manos} onChange={v=>set({reservar_manos:v||undefined})}/>
  <Interruptor etiqueta="Al separarse sale disparado: daña en línea recta y aparece al final" valor={!!m.lanzamiento} onChange={v=>set({lanzamiento:v?{cantidad:2,caras:8,tipo_dano:'cortante',afecta:'enemigos',salvacion:{cd:12,atributo:'salvacion'}}:undefined})}/>
  {m.lanzamiento&&<fieldset className="yq-zona-bonos"><legend>Lanzamiento (una vez por criatura de la trayectoria)</legend>
   <Dados nombre="Daño del lanzamiento" valor={m.lanzamiento} onChange={lanzamiento=>set({lanzamiento})}/>
   <Fichas etiqueta="A quién hiere" opciones={AFECTA} valor={m.lanzamiento.afecta} onChange={afecta=>set({lanzamiento:{...m.lanzamiento!,afecta}})}/>
   <Interruptor etiqueta="Salvación para recibir la mitad" valor={!!m.lanzamiento.salvacion} onChange={v=>set({lanzamiento:limpio({...m.lanzamiento!,salvacion:v?{cd:12,atributo:'salvacion'}:undefined})})}/>
   {m.lanzamiento.salvacion&&<label className="yq-campo"><span>Dificultad</span><Rueda nombre="cd-lanzamiento" etiqueta="Dificultad de la salvación" valor={m.lanzamiento.salvacion.cd} min={1} max={40} onChange={cd=>set({lanzamiento:{...m.lanzamiento!,salvacion:{...m.lanzamiento!.salvacion!,cd:Math.round(cd)}}})} compacta/></label>}
   <p className="yq-nota">Si la casilla elegida está ocupada sigue hasta la siguiente libre. No cuenta como «atravesar»: en su primer turno puede volver a dañar a los mismos.</p>
  </fieldset>}
  <Interruptor etiqueta="Atraviesa criaturas y las hiere a su paso" valor={!!m.atravesar} onChange={v=>set({atravesar:v?{cantidad:1,caras:20,tipo_dano:'cortante',afecta:'enemigos',al_terminar_ocupada:'avanzar'}:undefined})}/>
  {m.atravesar&&<fieldset className="yq-zona-bonos"><legend>Al atravesar (una vez por criatura y turno)</legend>
   <Dados nombre="Daño" valor={m.atravesar} onChange={atravesar=>set({atravesar})}/>
   <Fichas etiqueta="A quién hiere" opciones={AFECTA} valor={m.atravesar.afecta} onChange={afecta=>set({atravesar:{...m.atravesar!,afecta}})}/>
   <Fichas etiqueta="Si termina en una casilla ocupada" opciones={[{valor:'avanzar',nombre:'Sigue hasta la siguiente libre'},{valor:'impedir',nombre:'No puede terminar ahí'}]} valor={m.atravesar.al_terminar_ocupada} onChange={al_terminar_ocupada=>set({atravesar:{...m.atravesar!,al_terminar_ocupada}})}/>
  </fieldset>}
  <p className="yq-nota">Las técnicas del objeto que debe usar la manifestación llevan el módulo «Vínculo remoto». Para una inmunidad al unirse, crea una regla «Al unirse con mi manifestación» que aplique un estado con «Anular ataques».</p>
  <Frase texto={leer(()=>describirManifestacion(m))} error={validarManifestacion(m)}/>
 </div>;
}

export function EditorAccionRemota({valor:r,onChange}:{valor:AccionRemota;onChange:(r:AccionRemota)=>void}){
 const set=(p:Partial<AccionRemota>)=>onChange(limpio({...r,...p}));
 const modo=r.reunir?`reunir_${r.reunir}`:r.intercambiar?'intercambiar':'nada';
 return <div className="yq-editor">
  <Fichas etiqueta="Quién la usa" opciones={[{valor:'portador',nombre:'El portador',icono:'humano'},{valor:'manifestacion',nombre:'El objeto separado',icono:'ala',ayuda:'Aparece en su barra durante su turno'}]} valor={r.emisor||'portador'} onChange={emisor=>set({emisor:emisor==='portador'?undefined:emisor,...(emisor==='manifestacion'?{reunir:undefined,intercambiar:undefined}:{})})}/>
  {r.emisor!=='manifestacion'&&<>
   <Fichas etiqueta="Disponible" opciones={[{valor:'siempre',nombre:'Siempre'},{valor:'unido',nombre:'Solo unido'},{valor:'separado',nombre:'Solo separado'}]} valor={r.requiere||'siempre'} onChange={v=>set({requiere:v==='siempre'?undefined:v as AccionRemota['requiere']})}/>
   <Fichas etiqueta="Además" opciones={[
    {valor:'nada',nombre:'Nada más'},
    {valor:'reunir_antes',nombre:'Llega y golpea',icono:'portal',ayuda:'El portador se teletransporta al objeto, se unen y luego se resuelve el área'},
    {valor:'reunir_despues',nombre:'Golpea y llega',icono:'portal',ayuda:'Se resuelve el área y después el portador se teletransporta y se unen'},
    {valor:'intercambiar',nombre:'Intercambiar',icono:'ala',ayuda:'Cambian de casilla sin unirse'}]} valor={modo} onChange={v=>set({reunir:v==='reunir_antes'?'antes':v==='reunir_despues'?'despues':undefined,intercambiar:v==='intercambiar'||undefined,...(v!=='nada'?{requiere:undefined}:{})})}/>
  </>}
  <p className="yq-nota">Áreas desde el objeto, en el corredor entre ambos o en casillas alternas: módulo «Alcance» → Origen.</p>
  <Frase texto={describirAccionRemota(r)} error={validarAccionRemota(r)}/>
 </div>;
}

export function EditorCadena({valor:c,onChange}:{valor:DefinicionCadena;onChange:(c:DefinicionCadena)=>void}){
 const set=(p:Partial<DefinicionCadena>)=>onChange(limpio({...c,...p}));
 return <div className="yq-editor">
  <p className="yq-nota">Tras el primer objetivo, la técnica salta al siguiente dentro del alcance de rebote: primero a quien menos golpes lleva y luego al más cercano. Cada salto tira su propio impacto.</p>
  <div className="yq-zona-pila">
   <label className="yq-campo"><span>Rebote (casillas)</span><Rueda nombre="rebote" etiqueta="Casillas entre saltos" valor={c.alcance_rebote} min={1} max={20} onChange={v=>set({alcance_rebote:Math.round(v)})} compacta/></label>
   <label className="yq-campo"><span>Impactos por objetivo</span><Rueda nombre="por-objetivo" etiqueta="Impactos por objetivo" valor={c.max_por_objetivo} min={1} max={5} onChange={v=>set({max_por_objetivo:Math.round(v)})} compacta/></label>
   <label className="yq-campo"><span>Saltos máximos (0: hasta agotar)</span><Rueda nombre="saltos" etiqueta="Saltos máximos" valor={c.max_saltos||0} min={0} max={60} onChange={v=>set({max_saltos:Math.round(v)||undefined})} compacta/></label>
  </div>
  <Fichas etiqueta="Salta entre" opciones={AFECTA} valor={c.afecta} onChange={afecta=>set({afecta})}/>
  <Interruptor etiqueta="La manifestación del lanzador puede conducirla (sin recibir daño)" valor={!!c.conductor_manifestacion} onChange={v=>set({conductor_manifestacion:v||undefined,usos_conductor:undefined})}/>
  {c.conductor_manifestacion&&<label className="yq-campo"><span>Usos del conductor por lanzamiento</span><Rueda nombre="conductor" etiqueta="Usos del conductor" valor={c.usos_conductor||1} min={1} max={10} onChange={v=>set({usos_conductor:Math.round(v)>1?Math.round(v):undefined})} compacta/></label>}
  <Frase texto={describirCadena(c)} error={validarCadena(c)}/>
 </div>;
}

export function EditorConexion({valor:c,onChange}:{valor:DefinicionConexion;onChange:(c:DefinicionConexion)=>void}){
 const set=(p:Partial<DefinicionConexion>)=>onChange(limpio({...c,...p}));
 return <div className="yq-editor">
  <p className="yq-nota">Quien falle la salvación queda conectado al lanzador. Otra acción con «Solo contra conectados» (Avanzado) y la misma clave descarga sobre él.</p>
  <Texto etiqueta="Nombre" valor={c.nombre} max={60} onChange={nombre=>set({nombre,...(c.clave==='conexion'||c.clave===clave(c.nombre,'conexion')?{clave:clave(nombre,'conexion')}:{})})}/>
  <Texto etiqueta="Clave" valor={c.clave} max={40} onChange={v=>set({clave:clave(v,'conexion')})} ayuda="La comparten la acción que conecta y la descarga."/>
  <label className="yq-campo"><span>Dificultad de la salvación</span><Rueda nombre="cd-conexion" etiqueta="Dificultad" valor={c.salvacion.cd} min={1} max={40} onChange={cd=>set({salvacion:{...c.salvacion,cd:Math.round(cd)}})} compacta/></label>
  <label className="yq-campo"><span>Conexiones a la vez (0: sin límite)</span><Rueda nombre="max-conexiones" etiqueta="Conexiones a la vez" valor={c.max_conexiones||0} min={0} max={10} onChange={v=>set({max_conexiones:Math.round(v)||undefined})} compacta/></label>
  <Interruptor etiqueta="Dirigida a la propia manifestación tiende un cable de daño entre ambos" valor={!!c.cable} onChange={v=>set({cable:v?{cantidad:1,caras:12,tipo_dano:'electrico',mantenimiento_ph:4,afecta:'enemigos',una_vez_por_turno:true}:undefined})}/>
  {c.cable&&<fieldset className="yq-zona-bonos"><legend>Cable</legend>
   <Dados nombre="Daño al tocarlo" valor={c.cable} onChange={cable=>set({cable})}/>
   <label className="yq-campo"><span>PH por turno para mantenerlo</span><Rueda nombre="cable-ph" etiqueta="PH por turno" valor={c.cable.mantenimiento_ph} min={0} max={20} onChange={v=>set({cable:{...c.cable!,mantenimiento_ph:Math.round(v)}})} compacta/></label>
   <Fichas etiqueta="A quién daña" opciones={AFECTA} valor={c.cable.afecta} onChange={afecta=>set({cable:{...c.cable!,afecta}})}/>
   <Interruptor etiqueta="Una vez por criatura y turno" valor={c.cable.una_vez_por_turno!==false} onChange={v=>set({cable:{...c.cable!,una_vez_por_turno:v}})}/>
   <p className="yq-nota">Hiere a quien lo cruza y a quien el cable barre al moverse cualquiera de sus extremos. Se corta al unirse o si no se paga.</p>
  </fieldset>}
  <Frase texto={leer(()=>describirConexion(c))} error={validarConexion(c)}/>
 </div>;
}
