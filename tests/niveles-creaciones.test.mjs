import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cargarDependencia as cargar} from './helpers/cargar-ts.mjs';
import {acciones, actuar, actuarConReacciones, elegirEvolucionCreacion, estadisticas, progresoCreaciones, responderReaccion} from '../supabase/functions/equipo-combate/motor.js';
import {dados, de, m as motor, turnoDe, ef} from './helpers/campo-reacciones.mjs';

const fuente=(id,tipo_creacion,efectos=[],niveles_creacion)=>({id,nombre:id,tipo_creacion,stats:{},efectos,niveles_creacion});
const pista=(evento,...niveles)=>({evento,niveles:[{nivel:1,meta:0},...niveles]});
const progreso=(c,id)=>progresoCreaciones(de(c,id));
const m=(id,bando,configuracion={})=>({id,bando,nombre:id,stats:{vida:50,ph:20},configuracion:{tipo_creacion:'personaje',...configuracion}});
function campo(miembros){
 let c=motor.nuevoCombate();
 for(const [i,p] of miembros.entries())c=motor.agregar(c,{...p,posicion:{x:i+1,y:2}},p.bando,()=>1);
 return {...motor.iniciar(c,()=>1),regla:'directo'};
}
const tiene=(c,id,accion)=>acciones(de(c,id)).some(a=>a.id===accion);

test('desplegar niveles distintos acumula habilidades y acciones sin mutar la especie',()=>{
 const {sortearNivel}=cargar('niveles-creaciones');
 const {prepararNivelMonstruo}=cargar('monstruos');
 const movimientos=[ef('Puñalada'),ef('Emboscada')];
 const config={niveles:[{nivel:1},{nivel:3,habilidades:['paso']},{nivel:5,acciones:['Emboscada']}]};
 const plantilla={stats:{vida:20},configuracion:{acciones_personaje:movimientos,stats_base:{vida:20}}};
 const resultado=[0,.45,.999].map(azar=>{
  const n=sortearNivel(2,5,()=>azar);
  return prepararNivelMonstruo(plantilla,config,n,[fuente('paso','habilidad')]);
 });
 assert.deepEqual(resultado.map(f=>f.configuracion.habilidades.length),[0,1,1]);
 assert.deepEqual(resultado.map(f=>f.configuracion.acciones_personaje.length),[1,1,2]);
 assert.equal(plantilla.configuracion.acciones_personaje.length,2);
});

test('cada copia aprendida suma por uso y elige una evolución con acciones distintas',()=>{
 const base=[ef('chispa'),ef('estallido'),ef('guardián')];
 const habilidad=fuente('fuego','habilidad',base,pista('uso',{nivel:2,meta:1,evoluciones:[
  {id:'impacto',nombre:'Impacto',acciones:['estallido']},
  {id:'proteccion',nombre:'Protección',acciones:['guardián']},
 ]}));
 const actor=(id,copia)=>m(id,'jugador',{habilidades:[{...habilidad,id:copia}],progresion:{copias:{[copia]:'fuego'},catalogo:{fuego:habilidad}}});
 let c=turnoDe(campo([actor('a','a1'),m('x','enemigo'),actor('b','b1')]),'a');
 assert.equal(tiene(c,'a','hab:a1:estallido'),false);
 c=actuar(c,'a','hab:a1:chispa','x',dados([3]));
 assert.equal(progreso(c,'a')[0].puntos,1);
 assert.equal(progreso(c,'b')[0].puntos,0);
 assert.deepEqual(progreso(c,'a')[0].pendiente.map(r=>r.id),['impacto','proteccion']);
 c=elegirEvolucionCreacion(c,'a','a1','impacto');
 assert.equal(tiene(c,'a','hab:a1:estallido'),true);
 assert.equal(tiene(c,'a','hab:a1:guardián'),false);
 assert.throws(()=>elegirEvolucionCreacion(c,'a','a1','proteccion'),/ya no está disponible/);
 c=turnoDe(c,'b');
 c=actuar(c,'b','hab:b1:chispa','x',dados([3]));
 c=elegirEvolucionCreacion(c,'b','b1','proteccion');
 assert.equal(tiene(c,'b','hab:b1:guardián'),true);
 assert.equal(tiene(c,'a','hab:a1:guardián'),false);
});

test('una pasiva progresa al reducir daño y una reacción pendiente conserva el avance previo',()=>{
 const bloqueo=ef('bloquear',{reaccion:{disparador:'despues_ser_atacado',principal:{reducir:{modo:'todo'}}}});
 const tecnica=ef('repeler');
 const pasiva=fuente('guardia','pasiva',[bloqueo,tecnica],pista('proteger',{nivel:2,meta:1,acciones:['repeler']}));
 const defender=m('t','jugador',{pasivas:[{id:'t1',nombre:'Guardia',reglas:[]}],
  progresion:{copias:{t1:'guardia'},catalogo:{guardia:pasiva}}});
 const base=turnoDe(campo([defender,m('a','enemigo')]),'a');
 const pendiente=actuarConReacciones(base,'a','ataque','t',dados([6]));
 assert.ok(pendiente.reaccion_pendiente);
 assert.equal(progreso(pendiente,'t')[0].puntos,0);
 const aceptado=responderReaccion(pendiente,'t',true,dados([6]));
 assert.equal(progreso(aceptado,'t')[0].puntos,1);
 assert.equal(tiene(aceptado,'t','hab:t1:repeler'),true);
 const rechazado=responderReaccion(pendiente,'t',false,dados([6]));
 assert.equal(progreso(rechazado,'t')[0].puntos,0);
});

test('solo la copia de la espada usada mejora daño, estadísticas y poderes',()=>{
 const espada=fuente('espada','objeto',[ef('cortar')],pista('uso',{nivel:2,meta:1,stats:{dano:2,armadura:3},habilidades:['corte']}));
 const copia=id=>({...espada,id,slot_tipo:'mano'});
 const a=m('a','jugador',{equipamiento:{mano_der:copia('una')},reserva:[copia('una'),copia('otra')],
  progresion:{copias:{una:'espada',otra:'espada'},catalogo:{espada,corte:fuente('corte','habilidad',[ef('lunar')])}}});
 let c=turnoDe(campo([a,m('b','enemigo')]),'a');
 const armadura=estadisticas(de(c,'a')).armadura||0;
 c=actuar(c,'a','ataque','b',dados([3]));
 assert.deepEqual(progreso(c,'a').map(p=>p.puntos),[1,0]);
 assert.equal(acciones(de(c,'a')).find(a=>a.id==='ataque').efecto.modificador,2);
 assert.equal(estadisticas(de(c,'a')).armadura,armadura+3);
 assert.equal(tiene(c,'a','hab:corte:lunar'),true);
});
