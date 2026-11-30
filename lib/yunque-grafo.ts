import {esNodoFicha,idNodoVariante} from './yunque-ficha';
import {probabilidadEquipo} from './monstruos';
import {etapaVigenteLore} from './evolucion';
import type {Borrador} from "./yunque-borrador";
import {fraseAlcance} from './tablero-alcance';
import {EFECTOS_NOMBRE,SLOTS,validarEfectos,validarReaccion,type Efecto} from "./creacion";
import {EVENTOS,EFECTOS_REGLA,validarReglas,type Regla,type EfectoRegla,type CondicionRegla} from "./reglas";
import {describirEfecto,describirRegla,describirReaccion,condicionClara} from "./descripciones";
import {validarPasivas,EVENTOS_PASIVA,CONDICIONES_PASIVA} from "./pasivas";
import {reaccionDe,validarTactica,validarRequisitos,presupuestoDeStats} from "./combate";
import {describirVision,validarVision} from "./vision";
import {describirZona,validarZona} from "./zonas";
import {describirManifestacion,validarManifestacion,describirAccionRemota,validarAccionRemota,describirCadena,validarCadena,describirConexion,validarConexion} from "./manifestacion";
import {normalizarReaccion,lineaCosteReaccion} from "./reacciones";
import {leerOrigen,MENSAJE_ORIGEN} from "./yunque-origen";
import {plantillaPorId} from "./yunque-plantillas";
import {definicionBase,definicionAplicada,describirEstado,TIPOS_ESTADO_LEGADO} from "./estados";
/** Un estado admite animación si tiene definición propia o es uno del catálogo con duración propia (no los antiguos con dados de la acción). */
export const estadoAnimable=(e:Pick<Efecto,'estado_def'|'estado_tipo'>):boolean=>!!e.estado_def||!!definicionBase(e.estado_tipo)&&!TIPOS_ESTADO_LEGADO.includes(e.estado_tipo||'narrativo');
/**
 * Grafo DERIVADO del Borrador (solo lectura): `aGrafo` nunca modifica `b`.
 * El Borrador es la única fuente de verdad; las ediciones son operaciones puras sobre él.
 */
export const TIPOS_FICHA=['ficha','legado','tamano','naturaleza','niveles','variantes','variante','atributos_variante','equipo_variante','poderes_variante','pieza_variante','poder_variante'] as const;
export type TipoFicha=typeof TIPOS_FICHA[number];
export type TipoNodo=TipoFicha | 'artefacto'|'nucleo'|'accion'|'alcance'|'salvacion'|'estado'|'reaccion'|'transformacion'|'recurso'|'vfx'|'tabla_armas'|'vision'|'zona'|'manifestacion'|'remoto'|'cadena'|'conexion'|'cuando'|'si'|'entonces'|'pasiva'|'vinculo'|'invocacion'|'requisitos';
export type Ruta=(string|number)[];
export type Puerto={id:string;lado:'entrada'|'salida';acepta:TipoNodo[];etiqueta?:string};
/** Vínculo del nodo con su plantilla viva; `huerfana`: la plantilla ya no existe en el catálogo. */
export type SelloPlantilla={id:string;nombre:string;version:number;huerfana:boolean};
export type Nodo={id:string;tipo:TipoNodo;ruta:Ruta;titulo:string;frase:string;error:string|null;puertos:Puerto[];
 /** Línea corta siempre visible bajo la frase (coste y usos de una reacción). */
 insignia?:string;
 /** Un editor contextual conserva su nodo mientras exista el dueño de los datos. */
 animacionContexto?:'etapas'|'regla'|'reaccion'|'pasiva'|'estado'|'zona'|'potenciador';
 /** Solo en acciones, reglas y pasivas desplegadas desde una plantilla. */
 plantilla?:SelloPlantilla;
 /** Acción «siempre activa» (defensas, rasgos, conceptos): se muestra y se agrupa como pasiva. */
 pasivo?:boolean};
export type Cable={id:string;desde:{nodo:string;puerto:string};hasta:{nodo:string;puerto:string}};
export type Grafo={nodos:Nodo[];cables:Cable[]};
export function ocultarRamaFicha(grafo:Grafo):Grafo{
 return {
  nodos:grafo.nodos.filter(n=>!esNodoFicha(n.id)).map(n=>n.id==='nucleo'?{...n,puertos:n.puertos.filter(p=>p.id!=='ficha')}:n),
  cables:grafo.cables.filter(c=>!esNodoFicha(c.desde.nodo)&&!esNodoFicha(c.hasta.nodo)),
 };
}
/** `estado`: solo las creaciones aprobadas (o sin estado, p. ej. en pruebas) cuentan como presentes en La Creación. */
export type ContextoGrafo={creaciones:{id:string;nombre:string;tipo_creacion?:string;estado?:string}[];monstruo?:boolean;naturalezas?:{id:string;nombre:string}[]};
/** Una creación archivada o pendiente ya no está en La Creación: sus vínculos se marcan como rotos. */
export const vigente=(c:{estado?:string}):boolean=>!c.estado||c.estado==='aprobado';
const MODULOS:TipoNodo[]=['alcance','salvacion','estado','reaccion','transformacion','recurso','vfx','tabla_armas','vision','zona','manifestacion','remoto','cadena','conexion'];
const entrada=(acepta:TipoNodo[],etiqueta?:string):Puerto=>({id:'entrada',lado:'entrada',acepta,...(etiqueta?{etiqueta}:{})});
const salida=(id:string,acepta:TipoNodo[],etiqueta?:string):Puerto=>({id,lado:'salida',acepta,...(etiqueta?{etiqueta}:{})});
const SIEMPRE:CondicionRegla={tipo:'siempre'};
const RELLENO:EfectoRegla={tipo:'perder_accion',destino:'yo'};
/** Datos antiguos o incompletos: un validador o una descripción que fallan marcan el nodo, nunca rompen el grafo. */
const ROTO='Datos antiguos o incompletos: revisa este nodo.';
const fallo=(f:()=>string|null|undefined):string|null=>{try{return f()||null;}catch{return ROTO;}};
const texto=(f:()=>string,defecto:string):string=>{try{return f();}catch{return defecto;}};
export function aGrafo(b:Borrador,ctx:ContextoGrafo):Grafo{
 const nodos:Nodo[]=[];const cables:Cable[]=[];
 const nodo=(id:string,tipo:TipoNodo,ruta:Ruta,titulo:string,frase:string,error:string|null,puertos:Puerto[])=>{nodos.push({id,tipo,ruta,titulo,frase,error,puertos});};
 /** Rellena `plantilla` desde el `origen` del dato; un origen dañado marca el nodo (si no tenía otro error). */
 const sellar=(id:string,dato:{origen?:unknown})=>{
  if(dato.origen===undefined)return;
  const n=nodos.find(x=>x.id===id);if(!n)return;
  const o=leerOrigen(dato.origen);
  if(!o){n.error=n.error||MENSAJE_ORIGEN;return;}
  const p=plantillaPorId(o.plantilla);
  n.plantilla={id:o.plantilla,nombre:p?p.nombre:o.plantilla,version:o.version,huerfana:!p};
 };
 const cable=(d:string,pd:string,h:string,ph='entrada')=>{cables.push({id:`${d}:${pd}>${h}:${ph}`,desde:{nodo:d,puerto:pd},hasta:{nodo:h,puerto:ph}});};
 const animacionContextual=(padre:string,tipo:TipoNodo,ruta:Ruta,titulo:string,frase:string,contexto:NonNullable<Nodo['animacionContexto']>,
  propio?:{puerto:string;etiqueta:string;id:string})=>{
  const puerto=salida(propio?.puerto??'animacion',['vfx'],propio?.etiqueta??'Animación');
  nodos.find(n=>n.id===padre)?.puertos.push(puerto);
  const id=propio?.id??`vfx:${padre}`;
  nodo(id,'vfx',ruta,titulo,frase,null,[entrada([tipo])]);
  nodos[nodos.length-1].animacionContexto=contexto;
  cable(padre,puerto.id,id);
 };
 const monstruo=ctx.monstruo??b.ramaMonstruo;
 const ofertaRequisitos=b.tipo!=='personaje'||Object.keys(b.requisitos_uso||{}).length>0;
 // Núcleo
 nodo('nucleo','nucleo',[],String(b.nombre??'').trim()||'Sin nombre',`${b.tipo}${b.clasificacion?' · '+b.clasificacion:''}`,null,[
  salida('acciones',b.tipo==='habilidad'?['accion','invocacion']:['accion'],b.tipo==='personaje'?'Acciones del personaje':'Acciones'),salida('reglas',['cuando'],'Reglas'),salida('pasivas',['pasiva'],'Pasivas'),
  salida('vinculos',['vinculo'],'Vínculos'),salida('requisitos',['requisitos'],'Requisitos')]);
 if(b.tipo==='personaje'){
  const n=nodos[nodos.length-1];let p:ReturnType<typeof presupuestoDeStats>|null=null;
  try{const s:Record<string,number>={...(b.stats||{})};if(b.malla)for(const [k,r] of Object.entries(b.rangos||{}))if(k.startsWith('acciones_')&&r)s[k]=r.max;p=presupuestoDeStats(s);}catch{p=null;}
  if(p)n.insignia=`Acciones: ${p.principal} principal · ${p.adicional} ${p.adicional===1?'adicional':'adicionales'} · ${p.legendaria} ${p.legendaria===1?'legendaria':'legendarias'}`;
 }
 // Acciones y módulos
 b.efectos.forEach((e:Efecto,i)=>{
  if(!e||typeof e!=='object')return;
  const id='accion:'+e.id,ruta:Ruta=['efectos',i];
  const error=fallo(()=>validarEfectos([e])||validarTactica(e));
  // La acción dice qué hace; el detalle de cada módulo (p. ej. qué hace el estado) solo aparece en su propio nodo.
  const estado=e.efecto==='estado'&&!e.solo_pasivo&&e.vision?.modo!=='abrir';
  const resumen=estado&&!e.aprendizaje?`Aplica ${e.estado_def?.nombre||e.estado||'un estado'}.`:texto(()=>describirEfecto(e).resumen,'Acción sin describir.');
  nodo(id,'accion',ruta,String(e.nombre??'').trim()||(e.solo_pasivo?'Rasgo siempre activo':EFECTOS_NOMBRE[e.efecto])||'Acción',resumen,error,[entrada(e.efecto==='transformacion'?['nucleo']:['nucleo','transformacion']),salida('modulos',MODULOS,'Módulos')]);
  sellar(id,e);
  if(e.solo_pasivo){nodos[nodos.length-1].pasivo=true;cable('nucleo','pasivas',id);}else cable('nucleo','acciones',id);
  const modulo=(tipo:TipoNodo,sub:string|null,titulo:string,frase:string,err:string|null=null)=>{
   const mid=`${tipo}:${e.id}`;
   nodo(mid,tipo,sub?[...ruta,sub]:ruta,titulo,frase,err,[entrada(['accion'])]);cable(id,'modulos',mid);
   if(tipo==='vfx'&&e.solo_pasivo)nodos[nodos.length-1].pasivo=true;
  };
  if(e.tablero)modulo('alcance','tablero','Alcance',fraseAlcance(e.tablero,e));
  if(e.salvacion)modulo('salvacion','salvacion','Salvación',`CD ${e.salvacion.cd} de ${e.salvacion.atributo}; si la supera: ${e.salvacion.exito}.`);
  if(estado&&e.aprendizaje)modulo('estado',null,'Aprendizaje',`d20 contra CD ${e.aprendizaje.cd}${e.aprendizaje.requiere_ojo?' · Requiere ojo lector':''}.`);
  else if(estado){const d=e.estado_def||definicionBase(e.estado_tipo);const legado=!e.estado_def&&TIPOS_ESTADO_LEGADO.includes(e.estado_tipo||'narrativo');modulo('estado',null,'Estado',d?texto(()=>describirEstado(definicionAplicada(e.estado_def?d:{...d,nombre:e.estado||d.nombre.split(':')[0]},e.duracion,legado)),`Aplica ${e.estado}.`):e.estado?`${e.estado}: estado narrativo (solo bonos).`:'Estado sin nombre.');}
  const reaccion=(()=>{try{return reaccionDe(normalizarReaccion(e));}catch{return null;}})();
  if(reaccion)modulo('reaccion',e.reaccion?'reaccion':'defensa','Reacción',texto(()=>describirReaccion(reaccion,e.coste_ph||0),'Reacción.'),fallo(()=>validarReaccion(reaccion)));
  if(reaccion){const n=nodos.find(x=>x.id===`reaccion:${e.id}`);if(n)n.insignia=texto(()=>lineaCosteReaccion(reaccion,e.coste_ph||0),'Sin coste');}
  if(e.transformacion||e.efecto==='transformacion')modulo('transformacion','transformacion','Transformación',e.transformacion?.nombre||'Transformación sin configurar.');
  if(Array.isArray(e.transformacion?.etapas)){
   const padre=nodos.find(n=>n.id===`transformacion:${e.id}`);
   for(const etapa of e.transformacion.etapas){
    if(!padre||!etapa?.id)continue;
    const puerto=salida('poder:'+etapa.id,['accion'],`${etapa.nombre} · Acciones exclusivas`);
    padre.puertos.push(puerto);
    for(const poder of new Set(Array.isArray(etapa.habilidades)?etapa.habilidades:[])){
     if(b.efectos.some(a=>a?.id===poder&&a.efecto!=='transformacion'))cable(padre.id,puerto.id,'accion:'+poder);
    }
   }
  }
  if(e.transformacion)animacionContextual(`transformacion:${e.id}`,'transformacion',[...ruta,'transformacion'],'Animaciones de transformación','Entrada y aura por etapa.','etapas');
  if(reaccion?.principal&&!reaccion.esquiva_opuesta)animacionContextual(`reaccion:${e.id}`,'reaccion',ruta,'Animación de reacción','Efecto al activar la reacción.','reaccion');
  if(e.efecto==='estado'&&!e.solo_pasivo&&estadoAnimable(e)){const a=(e.estado_def||definicionBase(e.estado_tipo))?.animacion;animacionContextual(`estado:${e.id}`,'estado',ruta,'Animación del estado',a?'Efecto al aplicarse el estado.':'Sin efecto: pulsa para elegir uno.','estado');}
  if(e.recurso)modulo('recurso','recurso','Recurso',`${e.recurso.nombre}: inicia en ${e.recurso.inicial}, cambia ${e.recurso.cambio}.`);
  if(e.vfx)modulo('vfx','vfx','Animación','Animación configurada.');
  if(e.tabla_armas)modulo('tabla_armas','tabla_armas','Tabla de armas',`d${e.tabla_armas.caras}: un arma por cara.`);
  if(e.vision)modulo('vision','vision','Visión',texto(()=>describirVision(e.vision!).resumen,'Ojo sin describir.'),fallo(()=>validarVision(e.vision)));
  if(e.zona)modulo('zona','zona','Zona',texto(()=>describirZona(e.zona!,id=>definicionBase(id)?.nombre||id),'Zona sin describir.'),fallo(()=>validarZona(e.zona)));
  // Cada potenciador de un rasgo tiene su capa visual (al lanzar y en cada golpe), que crece con el gasto.
  (Array.isArray(e.rasgo?.potenciadores)?e.rasgo.potenciadores:[]).forEach((p,k)=>{
   if(!p?.id)return;
   const capas=Object.keys(p.animacion||{}).length;
   animacionContextual(id,'accion',[...ruta,'rasgo','potenciadores',k],`Animación · ${p.nombre||'Potenciador'}`,
    capas?`${capas===2?'Al lanzar y en cada golpe':p.animacion?.lanzar?'Al lanzar':'En cada golpe'}; crece con lo que se gasta.`:'Sin capa: pulsa para elegir una.','potenciador',
    {puerto:`potenciador:${p.id}`,etiqueta:`${p.nombre||'Potenciador'} · Animación`,id:`vfx:${id}:potenciador:${p.id}`});
   const n=nodos[nodos.length-1];if(e.solo_pasivo)n.pasivo=true;
  });
  if(e.zona)animacionContextual(`zona:${e.id}`,'zona',[...ruta,'zona'],'Animación de la zona',e.zona.animacion?'Efecto al disiparse la zona.':'Sin efecto: pulsa para elegir uno.','zona');
  if(e.manifestacion)modulo('manifestacion','manifestacion','Manifestación',texto(()=>describirManifestacion(e.manifestacion!),'Manifestación sin describir.'),fallo(()=>validarManifestacion(e.manifestacion)));
  if(e.remoto)modulo('remoto','remoto','Vínculo remoto',texto(()=>describirAccionRemota(e.remoto!),'Sin describir.'),fallo(()=>validarAccionRemota(e.remoto)));
  if(e.cadena)modulo('cadena','cadena','Cadena',texto(()=>describirCadena(e.cadena!),'Cadena sin describir.'),fallo(()=>validarCadena(e.cadena)));
  if(e.conexion)modulo('conexion','conexion','Conexión',texto(()=>describirConexion(e.conexion!),'Conexión sin describir.'),fallo(()=>validarConexion(e.conexion)));
 });
 // Reglas: cuando → si (→ si anidados) → entonces (→ ramas éxito/fallo)
 b.reglas.forEach((r:Regla,i)=>{
  if(!r||typeof r!=='object')return;
  const ruta:Ruta=['reglas',i];
  const cuando='cuando:'+r.id;
  // Datos antiguos o malformados: sin efectos ni condición no rompen el grafo (los validadores los señalan).
  r={...r,efectos:Array.isArray(r.efectos)?r.efectos:[],condicion:r.condicion&&typeof r.condicion==='object'?r.condicion:SIEMPRE};
  const cabecera=fallo(()=>r.efectos.length?validarReglas([{...r,condicion:SIEMPRE,efectos:[RELLENO]}]):validarReglas([r]));
  nodo(cuando,'cuando',ruta,r.nombre||'Regla',`${EVENTOS[r.evento]||r.evento} → ${texto(()=>describirRegla(r).resumen,'…')}`,cabecera,[entrada(['nucleo']),salida('si',['si'],'Si')]);
  sellar(cuando,r);
  cable('nucleo','reglas',cuando);
  animacionContextual(cuando,'cuando',ruta,'Animación de regla','Efecto al activarse la regla.','regla');
  const condicion=(c:CondicionRegla,id:string,rutaC:Ruta,padre:string,puertoPadre:string)=>{
   if(!c||typeof c!=='object')c=SIEMPRE;
   const compuesta=c.tipo==='todas'||c.tipo==='alguna'||c.tipo==='no';
   nodo(id,'si',rutaC,c.tipo==='todas'?'Todas':c.tipo==='alguna'?'Alguna':c.tipo==='no'?'No':'Si',texto(()=>condicionClara(c),'Condición sin describir.'),fallo(()=>validarReglas([{...r,condicion:c,efectos:[RELLENO]}])),
    [entrada(['cuando','si','entonces']),...(id===`si:${r.id}`?[salida('entonces',['entonces'],'Entonces')]:[]),...(compuesta?[salida('condiciones',['si'],'Condiciones')]:[])]);
   cable(padre,puertoPadre,id);
   if(c.tipo==='todas'||c.tipo==='alguna')(c.condiciones??[]).forEach((h,k)=>condicion(h,`${id}:${k}`,[...rutaC,'condiciones',k],id,'condiciones'));
   if(c.tipo==='no')condicion(c.condicion??SIEMPRE,`${id}:0`,[...rutaC,'condicion'],id,'condiciones');
  };
  const raiz=`si:${r.id}`;
  condicion(r.condicion,raiz,[...ruta,'condicion'],cuando,'si');
  const efectos=(lista:EfectoRegla[],prefijo:string,rutaL:Ruta,padre:string,puertoPadre:string)=>lista.forEach((ef,j)=>{
   if(!ef||typeof ef!=='object')return;
   const id=`${prefijo}:${j}`,rutaE:Ruta=[...rutaL,j];
   const ramas=ef.tipo==='salvacion'||ef.tipo==='condicional';
   nodo(id,'entonces',rutaE,EFECTOS_REGLA[ef.tipo]||ef.tipo||'Efecto',texto(()=>describirRegla({...r,descripcion:'',condicion:SIEMPRE,efectos:[ef],coste_ph:0,coste_fatiga:0,enfriamiento:0,limite_por_turno:0}).resumen,'Efecto sin describir.'),
    fallo(()=>validarReglas([{...r,condicion:SIEMPRE,efectos:[ef]}])),
    [entrada(['si','entonces']),...(ef.tipo==='condicional'?[salida('prueba',['si'],'Condición')]:[]),...(ramas?[salida('exito',['entonces'],'Éxito'),salida('fallo',['entonces'],'Fallo')]:[])]);
   cable(padre,puertoPadre,id);
   if(ef.tipo==='condicional')condicion(ef.condicion??SIEMPRE,`si:${id}`,[...rutaE,'condicion'],id,'prueba');
   if(ramas){efectos(ef.exito||[],`${id}:exito`,[...rutaE,'exito'],id,'exito');efectos(ef.fallo||[],`${id}:fallo`,[...rutaE,'fallo'],id,'fallo');}
  });
  efectos(r.efectos,`entonces:${r.id}`,[...ruta,'efectos'],raiz,'entonces');
 });
 // Pasivas
 b.reglas_pasivas.forEach((p,i)=>{
  if(!p||typeof p!=='object')return;
  const id='pasiva:'+p.id;
  nodo(id,'pasiva',['reglas_pasivas',i],p.nombre||'Pasiva',`${EVENTOS_PASIVA[p.evento]??p.evento}, ${CONDICIONES_PASIVA[p.condicion]??p.condicion}.`,fallo(()=>validarPasivas([p])),[entrada(['nucleo'])]);
  sellar(id,p);
  cable('nucleo','pasivas',id);
  // Una pasiva permanente no «se activa»: solo las que reaccionan a un momento tienen animación.
  if(p.evento!=='permanente'){animacionContextual(id,'pasiva',['reglas_pasivas',i],'Animación de pasiva',p.animacion?'Efecto al activarse la pasiva.':'Sin efecto: pulsa para elegir uno.','pasiva');nodos[nodos.length-1].pasivo=true;}
 });
 // Vínculos con otras creaciones
 const vincular=(grupo:string,creacionId:string,ruta:Ruta,etiqueta:string)=>{
  const c=ctx.creaciones.find(x=>x.id===creacionId&&vigente(x));
  const id=`vinculo:${grupo}:${creacionId}`;
  nodo(id,'vinculo',ruta,c?c.nombre:'Creación desconocida',c?`${etiqueta}${c.tipo_creacion?' · '+c.tipo_creacion:''}`:etiqueta,c?null:'Esta creación ya no está en La Creación.',[entrada(['nucleo'])]);
  cable('nucleo','vinculos',id);
 };
 b.habilidades.forEach((id,i)=>vincular('habilidad',id,['habilidades',i],'Habilidad'));
 b.pasivas.forEach((id,i)=>vincular('pasiva',id,['pasivas',i],'Pasiva'));
 for(const [slot,id] of Object.entries(b.equipamiento))if(id)vincular(slot,id,['equipamiento',slot],
  `Equipo · ${SLOTS.find(x=>x.clave===slot)?.nombre??slot}${monstruo?` · ${probabilidadEquipo(b.monstruo?.probabilidades_equipo?.[slot])} % de aparición`:''}`);
 // Invocación y requisitos
 if(b.invocacion){
  nodo('invocacion','invocacion',['invocacion'],'Invocación',`Modo ${b.invocacion.modo}, hasta clase ${b.invocacion.claseMaxima}, ${b.invocacion.duracionTurnos} turnos.`,null,[entrada(['nucleo','accion'])]);
  cable('nucleo','acciones','invocacion');
 }
 // Requisitos: siempre presentes salvo en personajes sin requisitos, para poder editarlos.
 if(ofertaRequisitos){
  const q=b.requisitos_uso||{};
  const partes=[q.nivel_minimo?`Nivel ${q.nivel_minimo}`:'',q.razas?.length?`Razas: ${q.razas.join(', ')}`:'',q.habilidades?.length?`${q.habilidades.length} habilidad(es) previa(s)`:'',Object.keys(q.minimos||{}).length?'Mínimos de atributos':''].filter(Boolean);
  nodo('requisitos','requisitos',['requisitos_uso'],'Requisitos',partes.join(' · ')||'Sin requisitos.',fallo(()=>validarRequisitos(q)),[entrada(['nucleo'])]);
  cable('nucleo','requisitos','requisitos');
 }
 if(b.tipo==='objeto'){
  nodos.find(n=>n.id==='nucleo')!.puertos.push(salida('artefacto',['artefacto'],'Artefacto'));
  if(b.artefacto){nodo('artefacto','artefacto',['artefacto'],'Artefacto',b.artefacto?`${b.artefacto.niveles?.length??0} niveles · Inventario de prueba`:'Configurar niveles, formas y absorción.',null,[entrada(['nucleo'])]);
  cable('nucleo','artefacto','artefacto');}
 }
 const raiz=nodos.find(n=>n.id==='nucleo')!;
 const ficha=(padre:Nodo,id:string,tipo:TipoFicha,ruta:Ruta,titulo:string,frase:string,puerto:string=titulo,error:string|null=null)=>{
  const salidaId=tipo==='variante'?'variantes':tipo==='pieza_variante'?'piezas':tipo==='poder_variante'?'poderes':tipo;
  if(!padre.puertos.some(p=>p.id===salidaId))padre.puertos.push(salida(salidaId,[tipo],puerto));
  nodo(id,tipo,ruta,titulo,frase,error,[entrada([padre.tipo])]);
  cable(padre.id,salidaId,id);
  return nodos[nodos.length-1];
 };
 const f=ficha(raiz,'ficha','ficha',[],'Ficha',b.tipo==='personaje'?'Identidad, etapas y configuración de combate.':'Configuración de la creación.');
 if(b.tipo==='personaje'){
  const etapa=etapaVigenteLore(b.linea);
  ficha(f,'ficha:legado','legado',['linea'],'Evolución y legado',etapa?`Lore actual · ${etapa.nombre}`:'Etapas de vida y evoluciones.','Legado');
  ficha(f,'ficha:tamano','tamano',['huella'],'Tamaño',`${b.huella?.ancho??1} × ${b.huella?.alto??1} en el tablero.`);
  const naturaleza=ctx.naturalezas?.find(x=>x.id===b.naturalezaVinculo?.naturaleza_id);
  ficha(f,'ficha:naturaleza','naturaleza',['naturalezaVinculo'],'Naturaleza adquirida',naturaleza?.nombre||'Ninguna naturaleza.','Naturaleza');
 }
 if(monstruo||['habilidad','pasiva','objeto'].includes(b.tipo)){
  const cantidad=b.niveles?.niveles.length;
  ficha(f,'ficha:niveles','niveles',['niveles'],'Progresión por nivel',cantidad?`${cantidad} ${cantidad===1?'nivel configurado':'niveles configurados'}.`:'Define los desbloqueos.','Progresión');
 }
 if(monstruo){
  const variantes=b.monstruo?.variantes||[];
  const pesoTotal=variantes.reduce((n,v)=>n+v.peso,0);
  const grupo=ficha(f,'ficha:variantes','variantes',['monstruo'],'Variantes',`${variantes.length} ${variantes.length===1?'aparición alternativa':'apariciones alternativas'}.`);
  variantes.forEach((v,i)=>{
   const id=idNodoVariante(v.id),ruta:Ruta=['monstruo','variantes',i];
   const vNode=ficha(grupo,id,'variante',ruta,v.nombre||'Variante sin nombre',
    pesoTotal>0?`Aparición · ${Math.round(v.peso/pesoTotal*1000)/10} %`:'Peso de aparición sin configurar.','Variantes');
   const huella=v.huella||b.huella;
   ficha(vNode,id+':tamano','tamano',[...ruta,'huella'],'Tamaño',`${huella?.ancho??1} × ${huella?.alto??1}${v.huella?' propio':' de la especie'}.`);
   ficha(vNode,id+':atributos','atributos_variante',[...ruta,'bonos'],'Estadísticas',
    `${Object.values(v.bonos).filter(Boolean).length} ajustes al perfil de la especie.`);
   const eq=ficha(vNode,id+':equipo','equipo_variante',[...ruta,'equipamiento'],'Equipamiento',
    `${Object.keys(v.equipamiento).length} espacios con equipo propio.`,'Equipo');
   eq.puertos.push(salida('piezas',['pieza_variante','vinculo'],'Espacios'));
   for(const [slot,pieza] of Object.entries(v.equipamiento)){
    const nombre=SLOTS.find(x=>x.clave===slot)?.nombre||slot;
    const resumen=pieza.modo==='generado'?pieza.nombre||'Equipo generado':pieza.opciones.map(id=>ctx.creaciones.find(c=>c.id===id)?.nombre||'Objeto no disponible').join(' / ');
    ficha(eq,id+':pieza:'+slot,'pieza_variante',[...ruta,'equipamiento',slot],nombre,resumen?`${resumen} · ${probabilidadEquipo(pieza.probabilidad)} % de aparición`:'Selecciona un objeto.','Espacios');
   }
   const poderes=ficha(vNode,id+':poderes','poderes_variante',ruta,'Habilidades y pasivas',
    `${v.habilidades.length} habilidades · ${v.pasivas.length} pasivas.`,'Poderes');
   poderes.puertos.push(salida('poderes',['poder_variante','vinculo'],'Poderes'));
   for(const [campo,tipo] of [['habilidades','Habilidad'],['pasivas','Pasiva']] as const){
    v[campo].forEach((ref,k)=>{
     const c=ctx.creaciones.find(x=>x.id===ref&&vigente(x));
     ficha(poderes,`${id}:${campo}:${ref}`,'poder_variante',[...ruta,campo,k],c?.nombre||'Poder no disponible',tipo,'Poderes',
      c?null:'Esta creación ya no está en La Creación.');
    });
   }
  });
 }
 return {nodos,cables};
}
/** Valor del borrador en una ruta de nodo (o `undefined` si la ruta ya no existe). */
export const leerRuta=(b:unknown,ruta:Ruta):unknown=>ruta.reduce<unknown>((x,k)=>x!==null&&typeof x==='object'?(x as Record<string|number,unknown>)[k]:undefined,b);
const mismoNodo=(a:Nodo,b:Nodo)=>a.id===b.id&&a.tipo===b.tipo&&a.titulo===b.titulo&&a.frase===b.frase&&a.error===b.error
 &&a.ruta.length===b.ruta.length&&a.ruta.every((k,i)=>k===b.ruta[i])&&JSON.stringify(a.puertos)===JSON.stringify(b.puertos)
 &&a.animacionContexto===b.animacionContexto&&JSON.stringify(a.plantilla)===JSON.stringify(b.plantilla)&&a.pasivo===b.pasivo;
/**
 * Reutiliza los nodos y cables de `previo` que no cambiaron (mismos datos) y, si nada cambió, devuelve `previo` tal cual.
 * Así la interfaz puede memorizar por identidad: al escribir en un nodo, los demás conservan su objeto y no se repintan.
 */
export function estabilizar(previo:Grafo|null|undefined,nuevo:Grafo):Grafo{
 if(!previo)return nuevo;
 const nodos=new Map(previo.nodos.map(n=>[n.id,n])),cables=new Map(previo.cables.map(c=>[c.id,c]));
 let igual=previo.nodos.length===nuevo.nodos.length&&previo.cables.length===nuevo.cables.length;
 const ns=nuevo.nodos.map((n,i)=>{const p=nodos.get(n.id);const r=p&&mismoNodo(p,n)?p:n;if(r!==previo.nodos[i])igual=false;return r;});
 // El id de un cable ya dice qué une: el mismo id es el mismo cable.
 const cs=nuevo.cables.map((c,i)=>{const r=cables.get(c.id)??c;if(r!==previo.cables[i])igual=false;return r;});
 return igual?previo:{nodos:ns,cables:cs};
}
