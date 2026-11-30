import {cargarDependencia} from './helpers/cargar-ts.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';
const c=cargarDependencia('./combate'),v=cargarDependencia('./vision'),ui=cargarDependencia('./combate-interfaz');
const ojoBase=(p={})=>({...v.nuevaVision(),revelar:{vida:true,acciones:true,estados:true},puntos_debiles:{cantidad:1,cambia:'combate',recompensa:{dano:50}},...p});
const habilidad=(vision,extra={})=>({id:'h',nombre:'Linaje',stats:{},efectos:[{id:'ojo',nombre:'Abrir el ojo',efecto:'estado',cantidad:0,caras:4,modificador:0,tipo_dano:'',estado:'',duracion:0,coste_ph:3,vision,...extra}]});
const tecnica={id:'largo',nombre:'Estocada',stats:{},efectos:[{id:'golpe',nombre:'Estocada',efecto:'dano',cantidad:1,caras:6,modificador:0,tipo_dano:'',estado:'',duracion:0,tablero:{forma:'individual',alcance:2,tamano:0,afecta:'enemigos'}}]};
function personaje(id,pos,extra={}){return {id,forja_id:null,nombre:id,posicion:pos,stats:{vida:100,armadura:12,ph:20,fatiga:5,bono_impacto:0,dano:0,iniciativa:0,movimiento:4},configuracion:{tipo_creacion:'personaje',...extra}};}
/** a (jugador) en (2,2), b (enemigo) en (5,2), z (enemigo lejano) en (11,7). `a` actúa primero. */
function campo(vision,{enemigo={},a={},aliado}={}){
 let x=c.nuevoCombate();
 x=c.agregar(x,personaje('a',{x:2,y:2},{habilidades:vision?[habilidad(vision)]:[],...a}),'jugador',()=>20);
 x=c.agregar(x,personaje('b',{x:5,y:2},enemigo),'enemigo',()=>2);
 x=c.agregar(x,personaje('z',{x:11,y:7}),'enemigo',()=>1);
 if(aliado)x=c.agregar(x,aliado,'jugador',()=>3);
 return c.iniciar(x,()=>10);
}
const yo=x=>x.miembros.find(m=>m.id==='a'),el=x=>x.miembros.find(m=>m.id==='b');
const conPos=(x,id,pos)=>({...x,miembros:x.miembros.map(m=>m.id===id?{...m,posicion:pos}:m)});

test('validación del ojo: acepta la base y rechaza datos imposibles',()=>{
 assert.equal(v.validarVision(v.nuevaVision()),null);
 assert.match(v.validarVision({...v.nuevaVision(),apariencia:{...v.nuevaVision().apariencia,color:'rojo'}}),/#rrggbb/);
 assert.match(v.validarVision({...v.nuevaVision(),puntos_debiles:{cantidad:5,cambia:'ronda',recompensa:{}}}),/1 a 4/);
 assert.match(v.validarVision({...v.nuevaVision(),modo:'mirar'}),/activa/);
});
test('puntos débiles: deterministas, distintos y en la cantidad pedida',()=>{
 const p=v.puntosDebiles('semilla',3);assert.equal(p.length,3);assert.equal(new Set(p).size,3);
 assert.deepEqual(v.puntosDebiles('semilla',3),p);
 assert.equal(v.direccionAtaque({x:5,y:2},{x:4,y:2}),'o');assert.equal(v.direccionAtaque({x:5,y:2},{x:6,y:1}),'ne');
});
test('abrir el ojo cobra PH y la acción; usarlo otra vez lo cierra gratis',()=>{
 let x=c.actuar(campo(ojoBase()),'a','hab:h:ojo','a',()=>10);
 assert.ok(yo(x).estados.some(e=>e.id==='vision:ojo'));assert.equal(yo(x).ph,17);assert.equal(yo(x).accion_usada,true);
 x=c.actuar(x,'a','hab:h:ojo','a',()=>10);
 assert.ok(!yo(x).estados.some(e=>e.id==='vision:ojo'),'se cierra');assert.equal(yo(x).ph,17);
 assert.equal(ui.esAccionPropia('hab:h:ojo',habilidad(ojoBase()).efectos[0]),true);
});
test('un ojo sin acción no gasta el turno: se puede atacar después',()=>{
 let x=c.actuar(campo(ojoBase({sin_accion:true})),'a','hab:h:ojo','a',()=>10);
 assert.equal(yo(x).accion_usada,false);
 x=c.actuar(conPos(x,'a',{x:4,y:2}),'a','ataque','b',()=>18);assert.equal(yo(x).accion_usada,true);
});
test('mantenimiento: cobra PH cada turno propio y cierra el ojo cuando no alcanza',()=>{
 let x=c.actuar(campo(ojoBase({duracion:0,mantenimiento_ph:8})),'a','hab:h:ojo','a',()=>10);// 20-3=17
 const vuelta=y=>c.siguiente(c.siguiente(c.siguiente(y,()=>10),()=>10),()=>10);
 x=vuelta(x);assert.equal(yo(x).ph,9);assert.ok(yo(x).estados.some(e=>e.vision));
 x=vuelta(x);assert.equal(yo(x).ph,1);
 x=vuelta(x);assert.ok(!yo(x).estados.some(e=>e.vision),'sin PH se cierra');
});
test('duración: el ojo dura los turnos indicados',()=>{
 let x=c.actuar(campo(ojoBase({duracion:1})),'a','hab:h:ojo','a',()=>10);
 const vuelta=y=>c.siguiente(c.siguiente(c.siguiente(y,()=>10),()=>10),()=>10);
 x=vuelta(x);assert.ok(yo(x).estados.some(e=>e.vision),'sigue abierto el turno siguiente');
 x=vuelta(x);assert.ok(!yo(x).estados.some(e=>e.vision),'se cierra al terminar');
});
test('atacar desde el punto débil aplica la recompensa; desde otro lado no',()=>{
 let x=c.actuar(campo(null,{a:{habilidades:[habilidad(ojoBase({sin_accion:true})),tecnica]}}),'a','hab:h:ojo','a',()=>10);
 const vista=c.vistaOcular(x,'a'),dir=vista.objetivos.b.puntos[0],vec=v.VECTOR_DIRECCION[dir];
 assert.equal(vista.objetivos.b.recompensa,'+50 de daño');
 const debil=conPos(x,'a',{x:5+vec.x,y:2+vec.y});
 const con=c.actuar(debil,'a','hab:largo:golpe','b',()=>15);
 const otraDir=v.DIRECCIONES_OCULARES.find(d=>d!==dir),o=v.VECTOR_DIRECCION[otraDir];
 const sin=c.actuar(conPos(x,'a',{x:5+o.x,y:2+o.y}),'a','hab:largo:golpe','b',()=>15);
 assert.equal((100-el(sin).vida)+50,100-el(con).vida);
 assert.ok(con.registro.some(l=>l.includes('punto débil')));
});
test('ventaja y crítico seguro del punto débil',()=>{
 const preparar=recompensa=>{const ojo=habilidad(ojoBase({sin_accion:true,puntos_debiles:{cantidad:1,cambia:'combate',recompensa}}));const x=c.actuar(campo(null,{a:{habilidades:[ojo,tecnica]}}),'a','hab:h:ojo','a',()=>10);const d=v.VECTOR_DIRECCION[c.vistaOcular(x,'a').objetivos.b.puntos[0]];return conPos(x,'a',{x:5+d.x,y:2+d.y});};
 const tiradas=lista=>{let i=0;return ()=>lista[i++]??3;};
 assert.equal(c.actuar(preparar({ventaja:true}),'a','hab:largo:golpe','b',tiradas([2,19])).resultado,'Impacto');
 assert.equal(c.actuar(preparar({}),'a','hab:largo:golpe','b',tiradas([2,19])).resultado,'Fallo');
 assert.equal(c.actuar(preparar({critico:true}),'a','hab:largo:golpe','b',tiradas([5])).resultado,'Critico');
});
test('anticipación: el ojo del defensor suma armadura contra quien ve',()=>{
 const permanente=ojoBase({modo:'permanente',puntos_debiles:undefined,anticipar:{armadura:10}});
 const x=campo(null,{enemigo:{habilidades:[habilidad(permanente)]}});
 assert.ok(el(x).estados.some(e=>e.vision),'el ojo permanente se abre al empezar');
 assert.equal(c.actuar(conPos(x,'a',{x:4,y:2}),'a','ataque','b',()=>15).resultado,'Fallo');// 15 < 12+10
 assert.equal(c.actuar(conPos(campo(null),'a',{x:4,y:2}),'a','ataque','b',()=>15).resultado,'Impacto');
});
test('la vista ocular solo muestra enemigos dentro del alcance y sin muros',()=>{
 let x=c.actuar(campo(ojoBase({alcance:5})),'a','hab:h:ojo','a',()=>10);
 let vista=c.vistaOcular(x,'a');
 assert.deepEqual(Object.keys(vista.objetivos),['b'],'z queda fuera y los aliados no se analizan');
 assert.equal(vista.objetivos.b.detalle.vida.actual,100);assert.ok(vista.objetivos.b.detalle.acciones.length>0);
 assert.equal(vista.visiones[0].nombre,'Ojo despierto');
 const muro={...x,mapa:{id:'m',version:1,nombre:'M',columnas:12,filas:8,celdas:{'3,2':'muro','4,2':'muro'}}};
 assert.equal(c.vistaOcular(muro,'a').objetivos.b,undefined);
 x=c.actuar(campo(ojoBase({alcance:5,atraviesa_muros:true})),'a','hab:h:ojo','a',()=>10);
 assert.ok(c.vistaOcular({...x,mapa:muro.mapa},'a').objetivos.b);
 assert.equal(c.vistaOcular(campo(null),'a'),null,'sin ojo no hay vista');
});
test('lo oculto bajo tierra solo se ve con «revelar ocultos»',()=>{
 const enterrar=x=>({...x,miembros:x.miembros.map(m=>m.id==='b'?{...m,estados:[...m.estados,{id:'bajo',tipo:'bajo',nombre:'Bajo tierra',restantes:0,creado:0,bonos:{}}]}:m)});
 let x=enterrar(c.actuar(campo(ojoBase()),'a','hab:h:ojo','a',()=>10));
 assert.equal(c.vistaOcular(x,'a').objetivos.b,undefined);
 x=enterrar(c.actuar(campo(ojoBase({revelar:{ocultos:true}})),'a','hab:h:ojo','a',()=>10));
 assert.equal(c.vistaOcular(x,'a').objetivos.b.revela_oculto,true);
});
test('bonos mientras está abierto y amenazas de movimiento',()=>{
 const x=c.actuar(campo(ojoBase({bonos:{salvacion:3},amenazas:true})),'a','hab:h:ojo','a',()=>10);
 assert.equal(c.estadisticas(yo(x)).salvacion,3);
 const amenaza=new Set(c.vistaOcular(x,'a').amenaza);
 assert.ok(amenaza.has('4,2')&&amenaza.has('6,2'),'casillas junto al enemigo');assert.ok(!amenaza.has('11,0'));
});
test('con_accion: el ojo se abre al usar la acción además de su efecto',()=>{
 const vision=ojoBase({modo:'con_accion'});
 const x0=campo(null,{a:{habilidades:[{id:'h',nombre:'Mirada',stats:{},efectos:[{id:'golpe',nombre:'Mirada cortante',efecto:'dano',cantidad:1,caras:4,modificador:0,tipo_dano:'',estado:'',duracion:0,coste_ph:0,vision}]}]}});
 const x=c.actuar(conPos(x0,'a',{x:4,y:2}),'a','hab:h:golpe','b',()=>15);
 assert.ok(yo(x).estados.some(e=>e.id==='vision:golpe'));assert.ok(el(x).vida<100);
});
test('un ojo permanente sin dados no ocupa la barra de acciones',()=>{
 const x=campo(ojoBase({modo:'permanente'}));
 assert.ok(!c.acciones(yo(x)).some(a=>a.id==='hab:h:ojo'));assert.ok(c.vistaOcular(x,'a'));
});
test('plantillas oculares del Yunque son válidas',()=>{
 const cr=cargarDependencia('./creacion'),pl=cargarDependencia('./yunque-plantillas');
 const ojos=pl.PLANTILLAS.filter(p=>p.fragmentos.some(f=>f.datos.vision));
 assert.ok(ojos.length>=3);
 for(const p of ojos)assert.equal(cr.validarEfectos(p.fragmentos.map(f=>f.datos)),null,p.nombre);
});

test('la Forja serializa la apertura y la imitación con el nombre exigido para guardar el efecto',()=>{
 const cr=cargarDependencia('./creacion'),pl=cargarDependencia('./yunque-plantillas');
 const acciones=pl.plantillaPorId('ojo-lectura').fragmentos.map(f=>f.datos);
 const preparadas=acciones.map(cr.efectoParaForja);
 assert.equal(cr.validarEfectos(preparadas),null);
 assert.deepEqual(Array.from(preparadas,a=>a.estado),Array.from(acciones,a=>a.nombre));
 assert.equal(preparadas[1].aprendizaje.requiere_ojo,true);
 assert.equal(acciones[1].estado,'');
});
test('ojo por fases: cada etapa trae su ojo y el poder personal exige la fase 2',()=>{
 const pl=cargarDependencia('./yunque-plantillas'),cr=cargarDependencia('./creacion');
 const p=pl.PLANTILLAS.find(x=>x.id==='ojo-clan-fases'),[despertar,poder]=p.fragmentos.map(f=>f.datos);
 assert.equal(cr.validarEfectos([despertar,poder]),null);
 let x=campo(null,{a:{habilidades:[{id:'h',nombre:'Ojo del clan',stats:{},efectos:[despertar,poder]}]}});
 assert.equal(c.vistaOcular(x,'a'),null,'cerrado antes de despertar');
 assert.ok(!c.acciones(yo(x)).some(a=>a.efecto.id===poder.id),'el poder pleno no está en fase 0');
 x=c.actuar(x,'a','hab:h:'+despertar.id,'a',()=>10);
 assert.equal(c.vistaOcular(x,'a').visiones[0].nombre,'Ojo despierto');
 assert.ok(!c.acciones(yo(x)).some(a=>a.efecto.id===poder.id),'fase 1 aún no da el poder propio');
 x=c.siguiente(c.siguiente(c.siguiente(x,()=>10),()=>10),()=>10);
 const avanzar=c.acciones(yo(x)).find(a=>a.efecto.id===despertar.id);
 x=c.actuar(x,'a',avanzar.id,'a',()=>10);
 const vista=c.vistaOcular(x,'a');
 assert.equal(vista.visiones[0].nombre,'Ojo pleno');assert.equal(vista.visiones.length,1,'el ojo de la fase 1 se cierra');
 assert.equal(vista.objetivos.b.puntos.length,2);
 assert.ok(c.acciones(yo(x)).some(a=>a.efecto.id===poder.id),'la fase 2 desbloquea el poder propio');
 assert.ok(!yo(x).estados.some(e=>e.id.startsWith('vision:fase:')),'el ojo de fase no deja estados sueltos');
});

test('mantenimiento con Fatiga no toca los PH ni se recupera en ese turno; cierra si no alcanza la capacidad',()=>{
 const vision=ojoBase({duracion:0,mantenimiento_ph:undefined,mantenimiento_fatiga:2});
 assert.equal(v.validarVision(vision),null);
 assert.match(v.describirVision(vision).detalles.join(' '),/2 de Fatiga al inicio/);
 assert.match(v.validarVision({...vision,mantenimiento_ph:3}),/no ambos/);
 assert.match(v.validarVision({...vision,mantenimiento_fatiga:101}),/0 a 100 de Fatiga/);
 let x=c.actuar(campo(vision),'a','hab:h:ojo','a',()=>10);
 const vuelta=y=>c.siguiente(c.siguiente(c.siguiente(y,()=>10),()=>10),()=>10);
 assert.equal(yo(x).fatiga,0);
 x=vuelta(x);
 assert.equal(yo(x).fatiga,2);
 assert.equal(yo(x).ph,17);
 assert.equal(yo(x).uso_fatiga,true);
 assert.ok(yo(x).estados.some(e=>e.id==='vision:ojo'));
 const trasAtaque=c.actuar(conPos(x,'a',{x:4,y:2}),'a','ataque','b',()=>1);
 assert.equal(yo(trasAtaque).uso_fatiga,true,'una acción gratis posterior no borra el gasto del turno');
 x=vuelta(x);
 assert.equal(yo(x).fatiga,4);
 assert.equal(!!yo(x).agotado,false);
 assert.ok(yo(x).estados.some(e=>e.id==='vision:ojo'));
 x=vuelta(x);
 assert.equal(yo(x).fatiga,4);
 assert.equal(yo(x).ph,17);
 assert.ok(!yo(x).estados.some(e=>e.id==='vision:ojo'));
});

test('si la Fatiga del ojo supera el máximo, se cierra sin cobrar parcialmente ni recurrir a PH',()=>{
 const vision=ojoBase({duracion:0,mantenimiento_ph:0,mantenimiento_fatiga:11});
 let x=c.actuar(campo(vision),'a','hab:h:ojo','a',()=>10);
 x=c.siguiente(c.siguiente(c.siguiente(x,()=>10),()=>10),()=>10);
 assert.equal(yo(x).ph,17);
 assert.equal(yo(x).fatiga,0);
 assert.ok(!yo(x).estados.some(e=>e.id==='vision:ojo'));
});

test('el motor compartido de Edge puede pagar exactamente el máximo de Fatiga y se marca agotado',async()=>{
 const edge=await import('../supabase/functions/equipo-combate/motor.js');
 const vision=ojoBase({duracion:0,mantenimiento_ph:0,mantenimiento_fatiga:5});
 let x=edge.actuar(campo(vision),'a','hab:h:ojo','a',()=>10);
 x=edge.siguiente(edge.siguiente(edge.siguiente(x,()=>10),()=>10),()=>10);
 assert.equal(yo(x).fatiga,5);
 assert.equal(yo(x).agotado,true);
 assert.ok(yo(x).estados.some(e=>e.id==='vision:ojo'));
});

test('dos copias del mismo efecto pueden abrirse por separado y cerrar con la acción y el enfriamiento ocupados',()=>{
 const primera=habilidad(ojoBase({nombre:'Pupila ámbar',sin_accion:true,bonos:{armadura:2}}));
 const segunda={...habilidad(ojoBase({nombre:'Pupila violeta',sin_accion:true,bonos:{armadura:4}}),{usos_encuentro:1}),id:'h2',stats:{enfriamiento:2}};
 let x=campo(null,{a:{habilidades:[primera,segunda]}});
 x=c.actuar(x,'a','hab:h:ojo','a',()=>10);
 x=c.actuar(x,'a','hab:h2:ojo','a',()=>10);
 assert.equal(new Set(c.vistaOcular(x,'a').visiones.map(v=>v.clave)).size,2);
 assert.equal(c.estadisticas(yo(x)).armadura,18);
 x=c.actuar(conPos(x,'a',{x:4,y:2}),'a','ataque','b',()=>10);
 const cerrar=c.acciones(yo(x)).find(a=>a.id==='hab:h2:ojo');
 assert.equal(cerrar.ocular,'cerrar');assert.equal(cerrar.enfriamiento,0);assert.equal(cerrar.efecto.coste_ph,0);
 x=c.actuar(x,'a',cerrar.id,'a',()=>10);
 assert.equal(yo(x).accion_usada,true);
 assert.deepEqual(Array.from(c.vistaOcular(x,'a').visiones,v=>v.nombre),['Pupila ámbar']);
 assert.equal(c.estadisticas(yo(x)).armadura,14);
 assert.equal(yo(x).usos_accion['hab:h2:ojo'],1);
 assert.match(c.acciones(yo(x)).find(a=>a.id==='hab:h2:ojo').bloqueada,/Sin usos/);
});

test('una ficha puede asignar un poder distinto a cada ojo y el segundo despertar dibuja ambos',()=>{
 const izquierda={...habilidad(ojoBase({nombre:'Ámbar',sin_accion:true})),forja_id:'poder-ambicioso'};
 const derecha={...habilidad(ojoBase({nombre:'Violeta',sin_accion:true})),id:'h2'};
 let x=campo(null,{a:{habilidades:[izquierda,derecha],lados_oculares:{'poder-ambicioso':'izquierdo',h2:'derecho'}}});
 x=c.actuar(x,'a','hab:h:ojo','a',()=>10);
 assert.equal(x.evento_visual.aperturas_oculares[0].ojos.izquierdo.nombre,'Ámbar');
 assert.equal(x.evento_visual.aperturas_oculares[0].ojos.derecho,undefined);
 x=c.actuar(x,'a','hab:h2:ojo','a',()=>10);
 const par=x.evento_visual.aperturas_oculares[0].ojos;
 assert.equal(par.izquierdo.nombre,'Ámbar');
 assert.equal(par.derecho.nombre,'Violeta');
 assert.deepEqual(Array.from(c.vistaOcular(x,'a').visiones,o=>o.lado),['izquierdo','derecho']);
 x=c.actuar(x,'a','hab:h2:ojo','a',()=>10);
 assert.equal(x.evento_visual.aperturas_oculares,undefined);
 assert.equal(c.vistaOcular(x,'a').visiones.length,1);
});

test('la ficha conserva el lado ocular al guardarse y la variante puede cambiarlo sin alterar la especie',()=>{
 const {vacio,serializarVinculoNaturaleza}=cargarDependencia('./yunque-borrador');
 const {prepararVariante}=cargarDependencia('./monstruos');
 const b=vacio();b.tipo='personaje';b.naturalezaVinculo.lados_oculares={h:'izquierdo',otro:'ambos'};
 const guardado=serializarVinculoNaturaleza(b);
 const especie=personaje('a',{x:2,y:2},{habilidades:[habilidad(ojoBase({modo:'permanente'}))],lados_oculares:guardado.lados_oculares});
 const variante=prepararVariante(especie,{id:'eco',nombre:'Eco',peso:1,bonos:{},equipamiento:{},habilidades:[],pasivas:[],lados_oculares:{h:'derecho'}},[]);
 assert.equal(especie.configuracion.lados_oculares.h,'izquierdo');
 assert.equal(variante.configuracion.lados_oculares.h,'derecho');
 assert.equal(variante.configuracion.lados_oculares.otro,'ambos');
});

test('las ventajas tácticas operan con el ojo abierto y respetan su campo y la desventaja enemiga',()=>{
 const lector=ojoBase({modo:'permanente',campo:'frontal',puntos_debiles:undefined,enfoque:{ventaja:true}});
 const reflejos=ojoBase({modo:'permanente',puntos_debiles:undefined,enfoque:{desventaja_rival:true}});
 const preparar=(ojo,enemigo={})=>conPos(campo(ojo,{enemigo}),'a',{x:4,y:2});
 const ataque=(x,...rolls)=>{let i=0;return c.actuar(x,'a','ataque','b',()=>rolls[i++]??3);};
 assert.equal(ataque(preparar(lector),2,17).resultado,'Impacto');
 assert.equal(ataque(c.girarMirada(preparar(lector),'a','o'),2,17).resultado,'Fallo');
 assert.equal(ataque(preparar(null,{habilidades:[habilidad(reflejos)]}),17,2).resultado,'Fallo');
 assert.equal(ataque(preparar(lector,{habilidades:[habilidad(reflejos)]}),2,17).resultado,'Fallo');
 const cobertura={id:'m',nombre:'M',version:1,columnas:12,filas:8,celdas:{'5,2':'cobertura'}};
 const disparar=vision=>{
  const x=campo(null,{a:{habilidades:[tecnica,...(vision?[habilidad(vision)]:[])]}});
  return c.actuar({...conPos(x,'a',{x:3,y:2}),mapa:cobertura},'a','hab:largo:golpe','b',()=>12).resultado;
 };
 assert.equal(disparar(null),'Fallo');
 assert.equal(disparar({...lector,enfoque:{ignora_cobertura:true}}),'Impacto');
});

test('el ataque básico abre el ojo de su arma y el bono desaparece al desequiparla',()=>{
 const ojo=ojoBase({modo:'con_accion',bonos:{armadura:4}});
 const espada={id:'espada',nombre:'Espada del vigía',stats:{},tipo_creacion:'objeto',slot_tipo:'mano',
  efectos:[{...tecnica.efectos[0],vision:ojo}]};
 let x=campo(null,{a:{equipamiento:{mano_der:espada},reserva:[espada]}});
 x=c.actuar(conPos(x,'a',{x:4,y:2}),'a','ataque','b',()=>10);
 assert.equal(c.vistaOcular(x,'a').visiones[0].origen,espada.nombre);
 assert.equal(c.estadisticas(yo(x)).armadura,16);
 for(let i=0;i<3;i++)x=c.siguiente(x,()=>10);
 x=c.cambiarEquipo(x,'a',{});
 assert.equal(c.vistaOcular(x,'a'),null);
 assert.equal(c.estadisticas(yo(x)).armadura,12);
});

test('un ojo circular puede sumar al cono y revelar PH por separado sin cambiar ojos antiguos',()=>{
 const vision=ojoBase({modo:'permanente',campo:'circular',atraviesa_muros:true,revelar:{ph:true}});
 const oculto=x=>({...conPos(x,'b',{x:0,y:2}),politica:{niebla:'individual'},mapa:{id:'m',version:1,nombre:'M',columnas:12,filas:8,celdas:{'1,2':'muro'}}});
 const x=oculto(campo(vision));
 assert.ok(c.campoVisualDe(x,'a').fichas.includes('b'));
 assert.deepEqual(structuredClone(c.vistaOcular(x,'a').objetivos.b.detalle),{ph:{actual:20,max:20}});
 assert.ok(!c.campoVisualDe(oculto(campo({...vision,campo:'frontal'})),'a').fichas.includes('b'));
 assert.equal(v.revelaPH({vida:true}),true);
 assert.equal(v.revelaPH({vida:true,ph:false}),false);
});

test('la mirada enlazada aplica el ojo desde una invocación activa del portador',()=>{
 const vision=ojoBase({modo:'permanente',campo:'circular',alcance:4,atraviesa_muros:true,mirada_enlazada:true});
 const preparar=v=>{
  const x=conPos(campo(v,{aliado:personaje('eco',{x:8,y:2})}),'b',{x:10,y:2});
  x.miembros.find(m=>m.id==='eco').invocacion={invocador:'a',habilidad:'llamar',restantes:2};
  x.mapa={id:'m',version:1,nombre:'M',columnas:12,filas:8,celdas:{'9,2':'muro'}};
  x.politica.niebla='individual';
  return x;
 };
 let x=preparar({...vision,mirada_enlazada:undefined});
 assert.ok(!c.campoVisualDe(x,'a').fichas.includes('b'));
 assert.equal(c.vistaOcular(x,'a').objetivos.b,undefined);
 x=preparar(vision);
 assert.ok(c.campoVisualDe(x,'a').fichas.includes('b'));
 assert.equal(c.vistaOcular(x,'a').objetivos.b.detalle.vida.actual,100);
 x.miembros.find(m=>m.id==='eco').vida=0;
 assert.equal(c.vistaOcular(x,'a').objetivos.b,undefined);
});

test('imitar una técnica física requiere haberla visto con un ojo lector abierto',()=>{
 const cr=cargarDependencia('./creacion');
 const estudio={...cr.nuevaImitacionOcular(),id:'estudio'};
 const vision=ojoBase({sin_accion:true,observar:'tecnicas',campo:'frontal'});
 const h={...habilidad(vision),efectos:[...habilidad(vision).efectos,estudio]};
 const corte={id:'corte',nombre:'Corte resonante',forja_id:'corte',stats:{},efectos:[{...cr.nuevoEfecto(),id:'golpe',nombre:'Corte',naturaleza:'fisica',tablero:{alcance:4,forma:'individual',tamano:0,afecta:'enemigos'}}]};
 const preparar=()=>campo(null,{a:{habilidades:[h]},enemigo:{habilidades:[corte]}});
 const cortar=x=>{
  x.actual='b';
  const y=c.actuar(x,'b','hab:corte:golpe','a',()=>3);
  y.actual='a';
  return y;
 };
 const ver=x=>c.actuar(x,'a','hab:h:ojo','a',()=>10);
 const imitar=x=>c.actuar(x,'a','hab:h:estudio','b',()=>20);
 assert.throws(()=>imitar(ver(cortar(preparar()))),/rival que ejecutó/);
 const x=cortar(ver(preparar()));
 assert.equal(c.vistaOcular(x,'a').objetivos.b.detalle.tecnica_observada,'Corte resonante');
 assert.throws(()=>imitar(ver(x)),/Abre un ojo capaz/);
 assert.deepEqual([...yo(imitar(x)).hechizos_aprendidos],['corte']);
});

test('recompensas por dirección conservan los tipos de dados y el centro de las huellas',()=>{
 const sumada=v.sumarRecompensas([{dados:1,caras:4},{dados:2,caras:8}]);
 assert.deepEqual(structuredClone(v.dadosOculares(sumada)),[{dados:1,caras:4},{dados:2,caras:8}]);
 assert.equal(v.direccionAtaque({x:3.5,y:3.5},{x:5,y:4}),'e');
 const mezcla=[4,8].map(caras=>({...habilidad(ojoBase({modo:'permanente',puntos_debiles:{cantidad:4,cambia:'combate',recompensa:{dados:1,caras}}})),id:'ojo'+caras}));
 const x=campo(null,{a:{habilidades:mezcla}});
 const vista=c.vistaOcular(x,'a').objetivos.b;
 const esperado=new Map();
 for(const caras of [4,8])for(const dir of v.puntosDebiles(`hab:ojo${caras}:ojo:a:b:combate`,4)){
  esperado.set(dir,[...(esperado.get(dir)||[]),`1d${caras}`]);
 }
 assert.deepEqual(new Set(vista.puntos),new Set(esperado.keys()));
 for(const [dir,dados] of esperado)for(const dado of dados)assert.ok(vista.premios[dir].includes(dado));
});
