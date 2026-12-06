import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cargarDependencia as cargar} from './helpers/cargar-ts.mjs';
import * as edge from '../supabase/functions/equipo-combate/motor.js';

const ts=cargar('combate');
const {PLANTILLAS_REI_GAN}=cargar('yunque-plantillas-rei-gan');
const {desplegar}=cargar('yunque-plantillas');
const [rei,clon,cerbero,clavos]=PLANTILLAS_REI_GAN;
const fuente=(plantilla,id)=>({id,forja_id:id,nombre:plantilla.nombre,stats:{},
 efectos:plantilla.fragmentos.filter(f=>f.tipo==='accion').map(f=>f.datos),
 configuracion_invocacion:plantilla.fragmentos.find(f=>f.tipo==='invocacion')?.datos});
const fuentes=[fuente(rei,'rei'),fuente(clon,'clon'),fuente(cerbero,'cerbero')];
const arma={...fuente(clavos,'clavos'),tipo_creacion:'objeto',slot_tipo:'mano',efectos:desplegar(clavos).map(f=>f.datos)};
// Forma de la entrada existente de la Forja. El objeto y la invocación no contienen este rasgo.
const corriente={id:'corriente',nombre:'Corriente',solo_pasivo:true,rasgo:{id:'bioelectricidad',nombre:'Bioelectricidad',origen:'linaje',
 recursos:[{id:'cargas_cb',nombre:'Cargas (CB)',inicial:0,tope:{tipo:'fijo',valor:5},generacion:[{evento:'inicio_turno',cantidad:1},{evento:'causar_dano',cantidad:1}],recuperacion:'inicial'}],
 potenciadores:[{id:'estatica',nombre:'Estatica',acepta:['ataque'],coste:{recurso:{id:'cargas_cb',min:1,max:3}},
  componentes_anadidos:[{elemento:'electricidad',cantidad:1,caras:6,por_unidad:true}],limite_por_uso:1}]}};
const bioId='cbdc9356-cf83-4d4f-8f6d-8e9007a6f67c';
const bio={id:'copia-bio',forja_id:bioId,nombre:'Bioelectricidad Kuro',stats:{},efectos:[corriente],requisitos_uso:{razas:['kuro'],herencia:true}};
const de=(c,id)=>c.miembros.find(m=>m.id===id);
const dado=caras=>Math.min(5,caras);
const campos=(m,x=40000,vida=100)=>{
 const progresion={copias:{rei:'rei'},catalogo:{rei:{...fuentes[0],tipo_creacion:'habilidad',niveles_creacion:rei.niveles}},avance:{rei:{puntos:x}}};
 const mapa={id:'m',version:1,nombre:'Laboratorio',columnas:24,filas:24,celdas:{}};
 let c={...m.nuevoCombate(),mapa};
 const ficha=(id,posicion,config={},stats={})=>({id,forja_id:null,nombre:id,posicion,stats:{vida:100,armadura:12,ph:30,fatiga:50,movimiento:6,...stats},
  configuracion:{tipo_creacion:'personaje',...config}});
 c=m.agregar(c,{...ficha('cuatro',{x:9,y:9},{habilidades:[...fuentes,bio],equipamiento:{mano_der:arma},raza:'kuro',progresion,imagen_url:'/cuatro.png'},{iniciativa:20}),vida_actual:vida},'jugador',dado);
 c=m.agregar(c,ficha('aliado',{x:10,y:10}),'jugador',dado);
 c=m.agregar(c,ficha('rival',{x:12,y:9},{},{salvacion:30,bono_impacto:20,dano:40}),'enemigo',dado);
 c=m.agregar(c,ficha('victima',{x:10,y:8}),'enemigo',dado);
 return m.iniciar(c,dado);
};
function turno(m,c,id,rng=dado){
 for(let i=0;i<10&&c.actual!==id;i++)c=m.siguiente(c,rng);
 assert.equal(c.actual,id);
 return c;
}
const pasarCuatro=(m,c)=>turno(m,m.siguiente(c,dado),'cuatro');
function fase(m,c,id,rng=dado){
 const a=m.acciones(de(c,'cuatro')).find(a=>a.forma_destino===id);
 assert.ok(a,id);
 return m.actuar(c,'cuatro',a.id,'cuatro',rng);
}
function llegar(m,c,id){
 for(const forma of ['despertado','cristalizado','marchitado']){
  c=fase(m,c,forma);
  if(forma===id)return c;
  c=pasarCuatro(m,c);
 }
 throw Error(id);
}
function invocar(m,c,habilidad){
 const config=habilidad.configuracion_invocacion;
 const plantilla=config.plantilla;
 return m.incorporarInvocacion(c,'cuatro',habilidad,{...plantilla,id:'base',forja_id:null,
  configuracion:{tipo_creacion:'personaje'}},config.duracionTurnos,config.maxActivas,dado);
}
for(const [entorno,m] of [['TypeScript',ts],['Edge',edge]]){
 test(entorno+' · Disonancia señala su aplicación y el ataque apunta a la casilla desviada',()=>{
  const alto=caras=>caras;
  let c=campos(m,1800);
  de(c,'victima').posicion={x:10,y:9};
  c=fase(m,c,'despertado',alto);
  c=fase(m,turno(m,m.siguiente(c,alto),'cuatro',alto),'cristalizado',alto);
  c=turno(m,m.siguiente(c,alto),'cuatro',alto);
  const poder=m.acciones(de(c,'cuatro')).find(a=>a.efecto.id==='falsa-percepcion');
  const resiste=m.actuar(c,'cuatro',poder.id,'victima',alto);
  assert.ok(!resiste.evento_visual.activaciones?.some(a=>a.estado==='disonancia_perceptiva'));
  c=m.actuar(c,'cuatro',poder.id,'victima',dado);
  assert.ok(m.estadosVisibles(de(c,'victima')).some(e=>e.clave==='disonancia_perceptiva'));
  assert.ok(c.evento_visual.activaciones.some(a=>a.objetivo==='victima'&&a.estado==='disonancia_perceptiva'));
  c=turno(m,c,'victima',alto);
  const original=m.posicionesTablero(c).cuatro;
  const rival=de(c,'rival'),vidaRival=rival.vida;
  rival.en_dimension='otra';
  rival.posicion={x:10,y:8};
  c=m.actuar(c,'victima','ataque','cuatro',dado);
  assert.ok(!m.estadosVisibles(de(c,'victima')).some(e=>e.clave==='disonancia_perceptiva'));
  assert.notDeepEqual({...c.evento_visual.hasta},{...original});
  assert.deepEqual({...c.evento_visual.hasta},{x:10,y:8});
  assert.deepEqual({...c.evento_visual.area[0]},{...c.evento_visual.hasta});
  assert.equal(de(c,'rival').vida,vidaRival,'El desvío no alcanza a alguien de otra dimensión');
 });
 test(entorno+' · las fases que el nivel no alcanza no se ofrecen, ni bloqueadas',()=>{
  const destinos=puntos=>m.acciones(de(campos(m,puntos),'cuatro')).filter(a=>a.forma_destino).map(a=>String(a.forma_destino)).slice();
  assert.deepEqual([...destinos(60)],['despertado']);
  assert.deepEqual([...destinos(1800)],['despertado']);
  let c=fase(m,campos(m,60),'despertado');
  assert.ok(!m.acciones(de(c,'cuatro')).some(a=>a.forma_destino==='cristalizado'),'Despertado nivel 5 no conoce la cristalización.');
  c=fase(m,campos(m,1800),'despertado');
  const siguientes=m.acciones(de(c,'cuatro')).filter(a=>a.forma_destino).map(a=>a.forma_destino);
  assert.ok(siguientes.includes('cristalizado')&&!siguientes.includes('marchitado'));
 });
 test(entorno+' · nivel latente, fase visible y caída inmediata al 20 %',()=>{
  let c=campos(m,59);
  assert.equal(m.progresoCreaciones(de(c,'cuatro')).length,0);
  assert.equal(m.progresoCreaciones(de(c,'cuatro'),true)[0].nivel,4);
  assert.ok(!m.acciones(de(c,'cuatro')).some(a=>a.forma_destino));
  c=fase(m,campos(m,60),'despertado');
  assert.equal(m.estadisticas(de(c,'cuatro')).armadura,15);
  assert.equal(de(pasarCuatro(m,c),'cuatro').ph,29);
  c=fase(m,campos(m,400),'despertado');
  assert.equal(de(pasarCuatro(m,c),'cuatro').ph,30);
  c=llegar(m,campos(m,1800,21),'cristalizado');
  assert.equal(m.estadisticas(de(c,'cuatro')).armadura,18);
  c=pasarCuatro(m,c);
  assert.equal(de(c,'cuatro').transformacion.etapa_id,'despertado');
  assert.equal(de(c,'cuatro').vida,16);
  assert.equal(de(c,'cuatro').fatiga,1);
 });
 test(entorno+' · el clon conduce electricidad, revela la llama al caer y sostiene focos independientes',()=>{
  let c=llegar(m,campos(m),'cristalizado');
  c=pasarCuatro(m,c);
  assert.throws(()=>invocar(m,c,fuentes[2]),/fase superior/);
  c=invocar(m,c,fuentes[1]);
  const id=m.invocacionesDe(c,'cuatro')[0].id, copia=()=>de(c,id);
  assert.equal(copia().configuracion.imagen_url,'/cuatro.png');
  assert.equal(copia().configuracion.equipamiento.mano_der.id,arma.id);
  assert.ok(m.acciones(copia()).find(a=>a.id==='equipo:mano_der:clavo-impulsado').potenciadores.some(p=>p.potenciador==='estatica'&&p.recurso.id==='cargas_cb'));
  assert.ok(!c.zonas?.length);
  c=turno(m,c,'rival');
  copia().posicion={x:11,y:9};
  de(c,'victima').posicion={x:11,y:8};
  de(c,'aliado').posicion={x:11,y:10};
  c=m.actuar(c,'rival','ataque',id,caras=>caras);
  assert.ok(!de(c,id));
  assert.ok(c.evento_visual.activaciones.some(a=>a.animacion==='rei-gan-derretimiento'));
  assert.equal(c.zonas.length,1);
  assert.equal(c.zonas[0].restantes,3);
  for(const id of ['aliado','rival','victima'])assert.equal(de(c,id).estados.find(e=>e.tipo==='llama_negra')?.restantes,3);
  c=turno(m,c,'cuatro');
  const saldo=de(c,'cuatro').fatiga;
  const suelo=c.zonas[0].restantes, personal=de(c,'victima').estados.find(e=>e.tipo==='llama_negra').restantes;
  c=m.actuar(c,'cuatro','sostener:llama_negra:suelo','',dado,false,{x:11,y:9});
  assert.equal(c.zonas[0].restantes,suelo+1);
  assert.equal(de(c,'victima').estados.find(e=>e.tipo==='llama_negra').restantes,personal);
  c=m.actuar(c,'cuatro','sostener:llama_negra:objetivo','victima',dado);
  assert.equal(de(c,'victima').estados.find(e=>e.tipo==='llama_negra').restantes,personal+1);
  assert.equal(de(c,'cuatro').fatiga,saldo+2);
  assert.equal(de(c,'cuatro').accion_usada,false);
  assert.throws(()=>m.actuar(c,'cuatro','sostener:llama_negra:objetivo','victima',dado),/una vez por turno/);
  for(let k=0;k<6;k++)c=pasarCuatro(m,c);
  assert.equal(c.zonas?.length??0,0);
  assert.ok(!de(c,'victima').estados.some(e=>e.tipo==='llama_negra'));
 });
 test(entorno+' · Marchitado crea una criatura, domina un área exacta y su desgaste no se reinicia',()=>{
  let c=llegar(m,campos(m),'marchitado');
  assert.equal(m.estadisticas(de(c,'cuatro')).armadura,27);
  assert.equal(m.dimensionesTablero(c).zonas.find(z=>z.uid==='dominio:cuatro').celdas.length,256);
  assert.equal(m.controlDe(de(c,'victima')).fuente,'cuatro');
  assert.equal(m.controlDe(de(c,'rival')),null,'superó CD 18');
  c=pasarCuatro(m,c);
  assert.equal(m.maxVida(de(c,'cuatro')),95);
  c=invocar(m,c,fuentes[2]);
  const bestia=m.invocacionesDe(c,'cuatro').find(a=>a.invocacion.habilidad==='cerbero');
  assert.ok(m.acciones(bestia).some(a=>a.efecto.id==='mordida-del-umbral'));
  c=m.actuar(c,'cuatro','volver_forma','cuatro',dado);
  assert.equal(m.controlDe(de(c,'victima')),null);
  assert.equal(m.maxVida(de(c,'cuatro')),95);
  c=pasarCuatro(m,c);
  c=fase(m,c,'despertado');
  c=pasarCuatro(m,c);
  c=fase(m,c,'cristalizado');
  c=pasarCuatro(m,c);
  c=fase(m,c,'marchitado');
  c=pasarCuatro(m,c);
  assert.equal(m.maxVida(de(c,'cuatro')),85);
 });
 test(entorno+' · el dominio solo alcanza rivales y no se vuelve a tirar al reabrir Marchitado',()=>{
  let c=llegar(m,campos(m),'marchitado');
  assert.equal(m.controlDe(de(c,'aliado')),null,'un aliado no queda dominado');
  assert.equal(m.controlDe(de(c,'victima')).fuente,'cuatro');
  assert.equal(m.controlDe(de(c,'rival')),null);
  c=pasarCuatro(m,c);
  c=fase(m,c,'cristalizado');
  de(c,'rival').stats.salvacion=0;
  c=fase(m,c,'marchitado');
  assert.equal(m.controlDe(de(c,'rival')),null,'el rival ya superó la salvación en este encuentro');
  assert.equal(m.controlDe(de(c,'victima')).fuente,'cuatro','quien falló vuelve a quedar dominado sin otra tirada');
 });
 test(entorno+' · la mirada y el dominio no cruzan a otra dimensión ni asustan a aliados',()=>{
  let c=campos(m);
  de(c,'victima').en_dimension='otra';
  c=llegar(m,c,'marchitado');
  assert.equal(m.controlDe(de(c,'victima')),null);
  assert.ok(!de(c,'victima').estados.some(e=>e.tipo==='asustado'));
  assert.ok(!de(c,'aliado').estados.some(e=>e.fuente==='cuatro'));
 });
}


test('los clavos conceden su técnica al equiparlos y usan la Bioelectricidad original',()=>{
 const b=cargar('yunque-borrador').vacio();
 const {aplicar}=cargar('yunque-operaciones');
 const op={op:'desplegar',plantilla:clavos.id};
 assert.throws(()=>aplicar({...b,tipo:'habilidad'},op),/borrador de objeto/);
 assert.equal(aplicar(b,op).slot,'mano');
 let c=campos(ts),cuatro=()=>de(c,'cuatro');
 const tecnica=ts.acciones(cuatro()).filter(a=>a.efecto.id==='clavo-impulsado');
 assert.equal(tecnica.length,1);
 assert.equal(tecnica[0].id,'equipo:mano_der:clavo-impulsado');
 assert.equal(tecnica[0].efecto.coste_fatiga,1);
 assert.deepEqual(Array.from(ts.recursosDe(cuatro()),r=>r.id),['cargas_cb']);
 const {potenciar}=cargar('rasgos');
 const refuerzo=potenciar(tecnica[0].efecto,ts.rasgosDe(cuatro()),[{rasgo:'bioelectricidad',potenciador:'estatica',unidades:2}]);
 assert.equal(refuerzo.coste.recursos[0].cantidad,2);
 assert.equal(refuerzo.efecto.componentes[1].cantidad,2);
 assert.equal(refuerzo.capas[0].id,'rei-gan-descarga-conductora');
 c=ts.cambiarEquipo(c,'cuatro',{},dado);
 assert.ok(!ts.acciones(cuatro()).some(a=>a.efecto.id==='clavo-impulsado'));
 assert.deepEqual(Array.from(ts.recursosDe(cuatro()),r=>r.id),['cargas_cb']);
 c=turno(ts,ts.siguiente(c,dado),'cuatro');
 c=ts.cambiarEquipo(c,'cuatro',{mano_izq:arma.id},dado);
 assert.ok(ts.acciones(cuatro()).some(a=>a.id==='equipo:mano_izq:clavo-impulsado'));
});

test('la ficha completa de Cuatro ensaya sus fases y sus dos invocaciones en la Arena',()=>{
 const A=cargar('yunque-arena'),{vacio}=cargar('yunque-borrador');
 const clonId='5e0827e2-32b0-4193-8b49-3aa77dfa74a6';
 const plantillas=fuentes.map((f,index)=>({
  id:index===1?clonId:f.id,nombre:f.nombre,tipo_creacion:'habilidad',stats:f.stats,estado:'aprobado',
  configuracion_dados:f.efectos,configuracion_invocacion:f.configuracion_invocacion,
  ...(index===0?{requisitos_uso:rei.requisitos_uso,niveles_creacion:{...rei.niveles,inicial:1,
   niveles:rei.niveles.niveles.slice(1).map((n,i)=>i?n:{...n,meta:0})}}:{}),
 }));
 plantillas[2].requisitos_uso={habilidades:[clonId]};
 plantillas.push({id:bioId,nombre:bio.nombre,tipo_creacion:'habilidad',stats:bio.stats,estado:'aprobado',configuracion_dados:bio.efectos,requisitos_uso:bio.requisitos_uso});
 const objeto={id:arma.id,nombre:arma.nombre,tipo_creacion:'objeto',slot_tipo:'mano',estado:'aprobado',configuracion_dados:arma.efectos};
 const b={...vacio(),tipo:'personaje',nombre:'Cuatro Kuro',clasificacion:'kuro',
  habilidades:plantillas.slice(1).map(p=>p.id),equipamiento:{mano_der:objeto.id},imagen:'/arte/rei-gan/iconos/clon-intacto.png',stats:{vida:40,ph:12,fatiga:14}};
 const arena=A.crearArena(b,{stats:b.stats,creaciones:[...plantillas,objeto]},undefined,undefined,undefined,dado);
 assert.ok(arena.combate,arena.error);
 let c=arena.combate;
 const doll=()=>de(c,'doll');
 assert.equal(doll().configuracion.imagen_url,b.imagen);
 assert.equal(ts.progresoCreaciones(doll())[0].nivel,10);
 assert.deepEqual([...ts.accionesInvocacion(c,doll())],[]);
 assert.deepEqual([...ts.fuentesInvocacion(doll())],[]);
 for(const etapa of ['despertado','cristalizado','marchitado']){
  if(etapa!=='despertado')c=A.turno(c,dado);
  const accion=ts.acciones(doll()).find(a=>a.forma_destino===etapa);
  assert.ok(accion,etapa);
  c=A.usar(c,accion.id,'doll',dado);
  if(etapa==='despertado')assert.deepEqual([...ts.accionesInvocacion(c,doll())],[]);
  if(etapa==='cristalizado'){
   assert.ok(ts.accionesInvocacion(c,doll()).some(a=>a.id===`invocar:${clonId}`&&!a.bloqueada));
   assert.ok(!ts.fuentesInvocacion(doll()).some(h=>h.id==='cerbero'));
  }
 }
 assert.equal(ts.accionesInvocacion(c,doll()).find(a=>a.id==='invocar:cerbero').bloqueada,undefined);
 assert.equal(doll().configuracion.progresion.avance.rei.ganados,undefined);
});

test('los Kuros heredan solo el ojo común, aunque su ficha no tenga un poder personal',()=>{
 const {aplicar}=cargar('yunque-operaciones');
 const {vacio}=cargar('yunque-borrador');
 const A=cargar('yunque-arena');
 const desplegado=aplicar({...vacio(),tipo:'habilidad'},{op:'desplegar',plantilla:rei.id});
 assert.equal(desplegado.requisitos_uso.herencia,true);
 assert.equal(desplegado.requisitos_uso.razas[0],'kuro');
 const ficha={...vacio(),tipo:'personaje',nombre:'Portador',stats:{vida:40,ph:12,fatiga:14}};
 const creaciones=[{id:'rei',nombre:'Rei-Gan',estado:'aprobado',tipo_creacion:'habilidad',requisitos_uso:desplegado.requisitos_uso,
  configuracion_dados:desplegado.efectos,niveles_creacion:rei.niveles},
  {...fuentes[1],id:'espejo',estado:'aprobado',tipo_creacion:'habilidad',personal_de:'cuatro'}];
 for(const [clasificacion,linaje,habilidades,total] of [
  ['kuro',['kuro'],[],1],['kuro',['kuro'],['rei'],1],['subraza-kuro',['kuro'],[],1],['humano',['humano'],[],0],
 ]){
  const r=A.crearArena({...ficha,clasificacion,habilidades},{linaje,stats:ficha.stats,creaciones},undefined,undefined,undefined,dado);
  assert.ok(r.combate,r.error);
  const portador=de(r.combate,'doll');
  assert.equal(portador.configuracion.habilidades.length,total);
  assert.equal(ts.acciones(portador).filter(a=>a.forma_destino).length,total);
  assert.equal(ts.accionesInvocacion(r.combate,portador).length,0);
 }
});
