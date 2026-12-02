// @ts-nocheck -- Runtime Deno de Supabase.
import {areaDesdeFicha,objetivoDelArea,mapaDe,casillasHuella,campoVisualDe,eventoConNiebla,mapaVisible,rumboDe,girarMirada,reflejarRumbo,elegirEvolucionCreacion,progresoCreaciones,capaCombatiente,fuentesInvocacion,accionesEnCombate,invocacionesDe,solicitarInvocacion,cancelarInvocacion,combatienteActivo,presupuestoRestante,actuarConReacciones,turnoConReacciones,responderReaccion,acciones,estadisticas,maxVida,dadoSeguro,desplazar,posicionesTablero,huellaDe,huellaReserva,dimensionesTablero,casillasAlcanzables,movimientoRestante,levantarse,phDisponibles,vistaOcular,reaccionesDe,responderVoz,resistirVoz,estaDominado,proyectarRespuesta,desproyectar,reaccionLaDecideGM,controlDe,controladosPor,recursosVisibles,estadosVisibles,esqueletoDeAccion,esqueletoVisual,conceptosDe,describirConcepto,dimensionDe,mismoTablero,medidasDe,encenderAntorcha,soltarAntorcha,recogerAntorcha,atacarCasilla,focosDeLuz} from '../equipo-combate/motor.js';
/** La animación sale del esqueleto del arma (motor: esqueletoDeAccion), nunca del nombre. */
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const respuesta=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
// El registro también contiene entradas antiguas. Conserva las acciones y oculta los saldos de vida.
function registroPublico(linea){
 const numero='-?\\d+(?:\\.\\d+)?';
 return linea
  .replace(new RegExp(` Vida ${numero}, (?=ARM )`, 'g'), ' ')
  .replace(new RegExp(`[;,] vida ${numero}\\.$`), '.')
  .replace(new RegExp(`(sacrifica ${numero} de su vida) \\(${numero}/${numero}\\)\\.$`), '$1.')
  .replace(new RegExp(`(cura a .+): ${numero} → ${numero}\\.$`), '$1.');
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return respuesta({error:'Método no permitido.'},405);
 const inicio=performance.now(),mediciones={};
 try{
  const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const auth=req.headers.get('Authorization');if(!auth?.startsWith('Bearer '))return respuesta({error:'Inicia sesión.'},401);
  const u=await fetch(`${url}/auth/v1/user`,{headers:{Authorization:auth,apikey:key}});if(!u.ok)return respuesta({error:'Sesión inválida.'},401);
  const user=await u.json();if(!user.id)return respuesta({error:'Inicia sesión.'},401);mediciones.auth_ms=performance.now()-inicio;
  const texto=await req.text();if(texto.length>5000)return respuesta({error:'Solicitud demasiado grande.'},413);
  const body=JSON.parse(texto);
  if(body.operacion==='capacidades')return respuesta({niebla:true,luz:true});
  const rpc=async(nombre,args)=>{const r=await fetch(`${url}/rest/v1/rpc/${nombre}`,{method:'POST',headers:{Authorization:`Bearer ${key}`,apikey:key,'Content-Type':'application/json'},body:JSON.stringify(args)});const data=await r.json();if(!r.ok){const e=new Error(data.message||'No se pudo consultar el encuentro.');e.code=data.code||`HTTP_${r.status}`;throw e;}return data;};
  if(body.combate_id!=null&&(typeof body.combate_id!=='string'||!/^[0-9a-f-]{36}$/i.test(body.combate_id)))throw Error('Encuentro inválido.');
  if(body.combate_id&&(typeof body.actor_id!=='string'||body.actor_id.length>100))throw Error('Selecciona un participante.');
  const args={p_usuario:user.id,p_combate:body.combate_id||null,p_actor:body.actor_id||null};
  if(body.action_id!==undefined&&(typeof body.action_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.action_id)))throw Error('action_id inválido.');
  if(body.operacion==='consultar_accion'){
   if(!body.action_id)throw Error('Selecciona una acción.');
   const {evento:_,...estado}=await rpc('jugador_accion_estado_servidor',{...args,p_action_id:body.action_id});
   return respuesta(estado);
  }
  // Potenciadores (rasgos combinables) y control mental viajan en el comando: forman parte de la idempotencia.
  const potenciadores=Array.isArray(body.potenciadores)?body.potenciadores.slice(0,4).map(p=>({rasgo:String(p?.rasgo||'').slice(0,60),potenciador:String(p?.potenciador||'').slice(0,60),unidades:Number.isInteger(p?.unidades)?p.unidades:undefined})):undefined;
  const controlado=typeof body.controlado_id==='string'&&body.controlado_id.length<=100?body.controlado_id:undefined;
  const comando={respuesta:typeof body.respuesta==='string'?body.respuesta.slice(0,200):undefined,version:body.version,operacion:body.operacion,accion_id:body.accion_id,objetivo_id:body.objetivo_id,forzar:body.forzar===true,destino:body.destino,centro:body.centro,rumbo:body.rumbo,antorcha:typeof body.antorcha==='string'?body.antorcha.slice(0,20):undefined,potenciadores,controlado_id:controlado};
  const lectura=performance.now();
  let ctx=body.operacion&&body.action_id?
   await rpc('jugador_preparar_accion_servidor',{...args,p_action_id:body.action_id,p_comando:comando}):
   await rpc('jugador_consultar_rapido_servidor',{...args,p_version:!body.operacion&&Number.isInteger(body.version)?body.version:null});
  mediciones.lectura_ms=performance.now()-lectura;
  if(ctx.sin_cambios)return respuesta(ctx);
  if(!body.combate_id){if(body.operacion)throw Error('Selecciona un encuentro.');return respuesta({encuentros:ctx});}
  const dados=[];const rng=(caras,motivo)=>{const valor=dadoSeguro(caras);dados.push({caras,valor,motivo});return valor;};
  let resultado;
  if(body.operacion&&!ctx.recibo?.confirmada){
   const motorInicio=performance.now();
   const c=ctx.combate,m=ctx.actor;
   const responde=['aceptar_reaccion','rechazar_reaccion'].includes(body.operacion);
   const mente=['responder_voz','resistir_voz'].includes(body.operacion);
   const oferta=c.reaccion_pendiente?.oferta;
   if(responde&&(!oferta||oferta.defensor!==m.id||reaccionLaDecideGM(m)))throw Error('No tienes esa reacción pendiente.');
   if(!responde&&oferta)throw Error('Espera la respuesta del defensor.');
   // Control mental: el jugador cuya criatura lo lanzó actúa con el afectado en su turno (el bando real no cambia).
   const dirigido=controlado?c.miembros.find(x=>x.id===controlado):undefined;
   // Su propia invocación la maneja entera en su turno (actuar, moverse, levantarse, terminarlo); al dominado solo le ordena actuar.
   const invocada=!!dirigido&&dirigido.invocacion?.invocador===m.id&&combatienteActivo(dirigido);
   if(controlado&&(!dirigido||(invocada?!['actuar','mover','girar','pasar','levantarse'].includes(body.operacion):(body.operacion!=='actuar'||controlDe(dirigido)?.controlador!=='fuente'||controlDe(dirigido)?.fuente!==m.id))))throw Error('No controlas a ese combatiente.');
   // Mientras la pantalla del GM valida su invocación, solo puede esperar o cancelarla.
   if(c.solicitud_invocacion?.actor===m.id&&!responde&&body.operacion!=='cancelar_invocacion')throw Error('Tu invocación se está validando: espera o cancélala.');
   if(!responde&&!mente&&!dirigido&&estaDominado(m))throw Error('Tu personaje está controlado: no decides sus actos.');
   // Una acción legendaria propia se puede usar fuera del turno; el motor comprueba lo que le queda en la ronda.
   const legendaria=body.operacion==='actuar'&&!dirigido&&c.actual!==m.id&&acciones(m).find(a=>a.id===body.accion_id)?.presupuesto==='legendaria';
   if(c.fase!=='en_curso'||!responde&&!mente&&!legendaria&&c.actual!==(dirigido||m).id||m.vida<=0)throw Error('Espera al turno de tu personaje.');
   if(!responde&&m.transformacion?.descontrolada)throw Error('Tu personaje está poseído y no puedes controlarlo.');
   if(!Number.isInteger(body.version)||body.version!==ctx.version)throw Error('El combate cambió. Recarga antes de actuar.');
   let next;
   // Con espejo mental, el jugador hace clic en la vista reflejada: se traduce a la casilla real.
   const espejo=m.espejo_mental,autor=dirigido||m,dimsReal=medidasDe(c,autor);
   const efecto=body.operacion==='actuar'?acciones(autor).find(a=>a.id===body.accion_id)?.efecto:undefined;
   if(espejo){
    const ancho=huellaDe(autor).ancho;
    if(body.destino)body.destino=desproyectar(body.destino,espejo,dimsReal,ancho);
    if(body.centro)body.centro=desproyectar(body.centro,espejo,dimsReal,efecto?.efecto==='desplazamiento'&&!efecto.portal?ancho:1);
   }
   if(c.politica?.niebla&&['actuar','mover'].includes(body.operacion)){
    const campo=campoVisualDe(c,m.id);
    const punto=body.operacion==='mover'?body.destino:body.centro;
    if(punto&&!campo.casillas.includes(punto.x+','+punto.y)||body.operacion==='actuar'&&body.objetivo_id&&!campo.fichas.includes(body.objetivo_id))
     throw Error('Elige una ficha o casilla dentro de tu campo visual.');
    if(body.operacion==='actuar'&&body.centro&&efecto?.tablero?.forma==='individual'&&!efecto.portal&&!efecto.zona&&efecto.efecto!=='desplazamiento'){
     const posiciones=posicionesTablero(c),origen=posiciones[autor.id];
     const area=origen?areaDesdeFicha(autor,origen,punto,efecto.tablero,dimsReal,mapaDe(c,autor)):[];
     const celdas=new Set(area.map(p=>p.x+','+p.y));
     const objetivos=body.objetivo_id?c.miembros.filter(t=>t.id===body.objetivo_id):c.miembros;
     if(!objetivos.some(t=>campo.fichas.includes(t.id)&&objetivoDelArea(autor,t,efecto)
       &&casillasHuella(t,posiciones[t.id]).some(p=>celdas.has(p.x+','+p.y))))
      throw Error('Elige una ficha visible como objetivo.');
    }
   }
   if(responde)next=responderReaccion(c,m.id,body.operacion==='aceptar_reaccion',rng);
   else if(body.operacion==='responder_voz')next=responderVoz(c,m.id,String(body.respuesta||''));
   else if(body.operacion==='resistir_voz')next=resistirVoz(c,m.id,rng);
   else if(body.operacion==='pasar')next=turnoConReacciones(c,'siguiente',rng);
   else if(body.operacion==='evolucion_creacion'){
    if(typeof body.accion_id!=='string'||body.accion_id.length>80||typeof body.objetivo_id!=='string'||body.objetivo_id.length>80)throw Error('Evolución inválida.');
    next=elegirEvolucionCreacion(c,m.id,body.accion_id,body.objetivo_id);
   }
   else if(body.operacion==='levantarse')next=levantarse(c,(dirigido||m).id);
   else if(body.operacion==='girar')next=girarMirada(c,autor.id,espejo?.espejar?reflejarRumbo(body.rumbo):body.rumbo);
   else if(body.operacion==='mover')next=desplazar(c,(dirigido||m).id,body.destino);
   else if(body.operacion==='antorcha'){
    if(dirigido)throw Error('Solo tu personaje maneja su antorcha.');
    const manejo={encender:encenderAntorcha,soltar:soltarAntorcha,recoger:recogerAntorcha}[body.antorcha];
    if(!manejo)throw Error('Operación de antorcha inválida.');
    next=manejo(c,m.id);
   }
   else if(body.operacion==='atacar_casilla'){
    // Ataque a ciegas: la casilla puede estar a oscuras; el motor decide si hay alguien.
    if(dirigido||!c.politica?.luz)throw Error('Ataque a ciegas no disponible.');
    if(typeof body.accion_id!=='string'||body.accion_id.length>300||!body.centro||!Number.isInteger(body.centro.x)||!Number.isInteger(body.centro.y))throw Error('Acción o casilla inválidas.');
    const {x,y,capa}=body.centro;
    if(capa!==undefined&&!['aire','suelo','agua','subsuelo','plano'].includes(capa))throw Error('Piso inválido.');
    next=atacarCasilla(c,m.id,body.accion_id,{x,y,capa},rng);resultado=next.resultado;
   }
   else if(body.operacion==='invocar'){if(dirigido||typeof body.habilidad_id!=='string'||body.habilidad_id.length>120)throw Error('Invocación inválida.');next=solicitarInvocacion(c,m.id,body.habilidad_id,body.propuesta);}
   else if(body.operacion==='cancelar_invocacion')next=cancelarInvocacion(c,m.id);
   else if(body.operacion==='actuar'){
    if(typeof body.accion_id!=='string'||body.accion_id.length>300||typeof body.objetivo_id!=='string'||(!body.centro&&!c.miembros.some(x=>x.id===body.objetivo_id)))throw Error('Acción u objetivo inválidos.');
    next=body.accion_id.startsWith("invocar:")?(()=>{if(dirigido)throw Error("Tu criatura no puede invocar desde aquí.");return solicitarInvocacion(c,m.id,body.accion_id.slice("invocar:".length),body.propuesta);})():actuarConReacciones(c,(dirigido||m).id,body.accion_id,body.objetivo_id,rng,body.forzar===true,body.centro,potenciadores);resultado=next.resultado;
   }else throw Error('Operación no permitida.');
   if(!['mover','girar','antorcha','invocar','cancelar_invocacion','evolucion_creacion'].includes(body.operacion)){
    const quien=dirigido||m,accion=body.operacion==='actuar'?acciones(quien).find(a=>a.id===body.accion_id):undefined;
    next.evento_visual={...(next.evento_visual?.id!==c.evento_visual?.id?next.evento_visual:undefined),id:crypto.randomUUID(),emisor:quien.id,nombre:quien.nombre,accion:accion?.nombre||(body.operacion==='pasar'?'Inicio del turno':undefined),dados,resultado,arma_visual:esqueletoDeAccion(quien,accion,body.accion_id),esqueleto:esqueletoVisual(accion?.efecto)};
   }
   delete next.historial;
   mediciones.motor_ms=performance.now()-motorInicio;
   const commitInicio=performance.now();
   ctx=body.action_id?
    await rpc('jugador_confirmar_accion_servidor',{...args,p_action_id:body.action_id,p_comando:comando,p_version:ctx.version,p_datos:next}):
    await rpc('jugador_confirmar_rapido_servidor',{...args,p_version:ctx.version,p_datos:next});
   mediciones.commit_ms=performance.now()-commitInicio;
  }
  const c=ctx.combate,m=ctx.actor,posiciones=posicionesTablero(c);
  mediciones.total_ms=performance.now()-inicio;
  const ocular=vistaOcular(c,m.id);
  const propias=new Set([m.id,...invocacionesDe(c,m.id).map(x=>x.id)]);
  const vitales=x=>propias.has(x.id)?{vida:x.vida,max_vida:maxVida(x)}:{};
  const vistaReal={progresion:progresoCreaciones(m),recibo:ctx.recibo,mediciones,propios:ctx.propios,id:ctx.id,nombre:ctx.nombre,version:ctx.version,fase:c.fase,ronda:c.ronda,actual:c.miembros.find(x=>x.id===c.actual)?.nombre||'',reaccion:c.reaccion_pendiente?.oferta.defensor===m.id&&!reaccionLaDecideGM(m)?c.reaccion_pendiente.oferta:undefined,reaccion_esperando:c.reaccion_pendiente&&c.reaccion_pendiente.oferta.defensor!==m.id?c.reaccion_pendiente.oferta.nombre:undefined,es_turno:!c.reaccion_pendiente&&c.fase==='en_curso'&&c.actual===m.id&&!m.transformacion?.descontrolada&&!estaDominado(m),puede_legendaria:!c.reaccion_pendiente&&c.fase==='en_curso'&&c.actual!==m.id&&m.vida>0&&!m.transformacion?.descontrolada&&!estaDominado(m)&&presupuestoRestante(c,m).legendaria>0&&acciones(m).some(a=>a.presupuesto==='legendaria'&&!a.bloqueada),mapa:c.mapa,cierre:c.cierre,modo:c.politica?.modo,evento_visual:c.evento_visual,actual_id:c.actual,tablero:dimensionesTablero(c),movimiento_restante:movimientoRestante(m),alcanzables:casillasAlcanzables(c,m.id),registro:c.registro.filter(l=>!l.startsWith('[GM]')).slice(0,12).map(registroPublico),actor:{control_perdido:!!m.transformacion?.descontrolada,derribado:m.estados.some(e=>e.tipo==='derribado'),agotado:m.agotado,imagen_url:m.transformacion?.imagen_etapa||m.configuracion.imagen_url,capa:capaCombatiente(m),id:m.id,personaje_id:m.personaje_id,nombre:m.nombre,vida:m.vida,max_vida:maxVida(m),ph:phDisponibles(m),fatiga:m.fatiga,stats:estadisticas(m),accion_usada:m.accion_usada,presupuesto:presupuestoRestante(c,m),rafaga:m.rafaga,estados:m.estados.map(e=>e.nombre),estados_detalle:estadosVisibles(m),recursos:recursosVisibles(m),guardia:{nombre:conceptosDe(m).guardia.nombre,frase:describirConcepto(conceptosDe(m).guardia)},controlado_por:controlDe(m)?.controlador||undefined,controlados:[...controladosPor(c,m.id),...invocacionesDe(c,m.id).filter(x=>combatienteActivo(x)&&!controladosPor(c,m.id).some(y=>y.id===x.id))].map(x=>({id:x.id,nombre:x.nombre,turno:c.actual===x.id,invocada:x.invocacion?.invocador===m.id,restantes:x.invocacion?.restantes,derribado:x.estados.some(e=>e.tipo==='derribado'),...vitales(x),movimiento_restante:c.actual===x.id?movimientoRestante(x):0,alcanzables:c.actual===x.id&&x.invocacion?.invocador===m.id?casillasAlcanzables(c,x.id):{},acciones:accionesEnCombate(c,x).filter(a=>!a.bloqueada&&!a.invocacion)})),reacciones:reaccionesDe(c,m),dominado:estaDominado(m),voz:m.voz_artefacto?.estado==='activa'?{...m.voz_artefacto,puede_resistir:!m.voz_resistida}:undefined},acciones:accionesEnCombate(c,m).map(a=>({...a,invocacion:undefined})),invocaciones:fuentesInvocacion(m).map(h=>({id:h.id,nombre:h.nombre,config:h.configuracion_invocacion})),solicitud_invocacion:c.solicitud_invocacion?.actor===m.id?{id:c.solicitud_invocacion.id,habilidad:c.solicitud_invocacion.habilidad}:null,invocacion_rechazada:c.invocacion_rechazada?.actor===m.id?c.invocacion_rechazada:null,objetivos:c.miembros.map(x=>({vfx:x.transformacion?.vfx,id:x.id,nombre:x.nombre,bando:x.bando,caido:x.vida<=0,...vitales(x),imagen_url:x.transformacion?.imagen_etapa||x.configuracion.imagen_url,estados:x.estados.map(e=>e.nombre),capa:capaCombatiente(x),estados_detalle:estadosVisibles(x),posicion:posiciones[x.id],huella:huellaDe(x),huella_reserva:huellaDe(huellaReserva(x)),rumbo:rumboDe(x)})),ocular,dados:ctx.recibo?.repetida?ctx.recibo.evento?.dados||[]:dados,resultado:ctx.recibo?.repetida?ctx.recibo.evento?.resultado:resultado};
  // Dimensiones de bolsillo: el jugador solo ve el tablero en el que está su personaje.
  const dim=dimensionDe(c,m);
  if(dim){vistaReal.mapa=dim.mapa;vistaReal.tablero=medidasDe(c,m);}
  if(c.dimensiones?.length){
   vistaReal.objetivos=vistaReal.objetivos.filter(t=>{const x=c.miembros.find(y=>y.id===t.id);return !x||mismoTablero(x,m);});
   vistaReal.dimension=dim?{nombre:dim.nombre,oxigeno:dim.oxigeno[m.id],turnos_restantes:dim.turnos_restantes}:undefined;
   vistaReal.en_otras_dimensiones=c.miembros.filter(x=>!mismoTablero(x,m)&&!x.generado_dimension).map(x=>({nombre:x.nombre,donde:dimensionDe(c,x)?.nombre||'el campo principal'}));
  }
  if(c.politica?.niebla&&!dim){
   const campo=campoVisualDe(c,m.id),visibles=new Set(campo.fichas),celdas=new Set(campo.casillas);
   const visiblesAlMover=alcanzables=>Object.fromEntries(Object.entries(alcanzables).filter(([clave])=>celdas.has(clave)));
   vistaReal.niebla=campo;
   vistaReal.objetivos=vistaReal.objetivos.filter(t=>visibles.has(t.id));
   vistaReal.mapa=mapaVisible(c.mapa,celdas);
   if(vistaReal.tablero.zonas)vistaReal.tablero.zonas=vistaReal.tablero.zonas.map((z,i)=>({
    ...z,uid:'zona-'+i,celdas:z.celdas.filter(k=>celdas.has(k)),
   })).filter(z=>z.celdas.length);
   vistaReal.alcanzables=visiblesAlMover(vistaReal.alcanzables);
   vistaReal.actor.controlados=vistaReal.actor.controlados.filter(t=>visibles.has(t.id)).map(t=>({...t,alcanzables:visiblesAlMover(t.alcanzables)}));
   if(c.actual&&!visibles.has(c.actual)){vistaReal.actual='Fuera de tu vista';vistaReal.actual_id=null;}
   if(vistaReal.reaccion_esperando)vistaReal.reaccion_esperando='Otro combatiente';
   if(vistaReal.cierre)vistaReal.cierre={...vistaReal.cierre,motivo:'Encuentro finalizado',participantes:vistaReal.cierre.participantes.filter(t=>visibles.has(t.id))};
   // El registro histórico se guarda como texto y puede mencionar a fichas que nunca estuvieron a la vista.
   vistaReal.registro=[];
   vistaReal.evento_visual=eventoConNiebla(c.evento_visual,celdas,visibles,propias);
   if(vistaReal.recibo?.evento)vistaReal.recibo={...vistaReal.recibo,evento:eventoConNiebla(vistaReal.recibo.evento,celdas,visibles,propias)};
   vistaReal.dados=vistaReal.recibo?.repetida?vistaReal.recibo.evento?.dados||[]:dados;
   vistaReal.resultado=vistaReal.recibo?.repetida?vistaReal.recibo.evento?.resultado:resultado;
   if(vistaReal.ocular?.amenaza)vistaReal.ocular.amenaza=vistaReal.ocular.amenaza.filter(k=>celdas.has(k));
   if(c.politica?.luz){
    // Las siluetas viajan sin identidad: solo dónde están y cuánto ocupan.
    const siluetas=new Set(campo.siluetas||[]);
    const sombras=c.miembros.filter(x=>siluetas.has(x.id)).map((x,i)=>({id:'sombra-'+i,posicion:posiciones[x.id],huella:huellaDe(x),capa:capaCombatiente(x)}));
    delete campo.siluetas;
    const clave=p=>p.x+','+p.y;
    vistaReal.luz={hora:c.politica.luz,sombras,
     ondas:(c.ondas||[]).filter(o=>!propias.has(o.autor)&&!visibles.has(o.autor)).map(o=>({id:o.id,celdas:o.celdas,tamano:o.tamano})),
     focos:focosDeLuz(c).filter(f=>celdas.has(clave(f))).map(f=>({x:f.x,y:f.y,radio:f.radio,penumbra:f.penumbra})),
     antorchas:(c.antorchas||[]).filter(a=>celdas.has(clave(a.posicion))).map(a=>({id:a.id,posicion:a.posicion}))};
    vistaReal.actor.antorcha=m.antorcha?{nombre:m.antorcha.nombre,restantes:m.antorcha.apaga_en_ronda==null?null:Math.max(0,m.antorcha.apaga_en_ronda-c.ronda)}:null;
   }
  }
  const fichas=new Set(vistaReal.objetivos.map(t=>t.id));
  for(const a of [...vistaReal.acciones,...vistaReal.actor.controlados.flatMap(x=>x.acciones)]){
   if(a.bloqueos_objetivo)a.bloqueos_objetivo=Object.fromEntries(Object.entries(a.bloqueos_objetivo).filter(([id])=>fichas.has(id)));
  }
  if(vistaReal.ocular){
   vistaReal.ocular.objetivos=Object.fromEntries(Object.entries(vistaReal.ocular.objetivos).filter(([id])=>fichas.has(id)));
  }
  // Espejo mental: solo la vista de este jugador cambia; el GM y el registro ven el tablero real.
  return respuesta(proyectarRespuesta(vistaReal,m.id,m.espejo_mental||m.percepcion_alterada));
 }catch(e){return respuesta({error:e.message||'No se pudo completar la acción.',code:e.code,incierta:['57014','55P03','40P01','40001'].includes(e.code)||String(e.code||'').startsWith('HTTP_5')||e instanceof TypeError||e instanceof SyntaxError||e.name==='AbortError'},400);}
});
