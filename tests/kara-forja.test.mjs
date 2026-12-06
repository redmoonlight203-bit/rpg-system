import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as motor from '../supabase/functions/equipo-combate/motor.js';
import {cargarDependencia as cargar} from './helpers/cargar-ts.mjs';

const plantillas=cargar('yunque-plantillas-matriarca').PLANTILLAS_MATRIARCA;
const plantilla=id=>plantillas.find(p=>p.id===id);
const efectos=id=>plantilla(id).fragmentos.filter(f=>f.tipo==='accion').map(f=>f.datos);
const fuente=id=>({id,nombre:plantilla(id).nombre,tipo_creacion:plantilla(id).para,slot_tipo:plantilla(id).slot,stats:{},efectos:efectos(id),reglas:plantilla(id).fragmentos.filter(f=>f.tipo==='cuando').map(f=>f.datos)});
const miembro=(c,id)=>c.miembros.find(m=>m.id===id);
const minimo=()=>1;
function escena(conf={},stats={}){
 const ficha=(id,x,extra={},atributos={})=>({id,forja_id:null,nombre:id,posicion:{x,y:3},stats:{vida:100,ph:30,fatiga:20,armadura:0,movimiento:6,...atributos},configuracion:{tipo_creacion:'personaje',...extra}});
 let c=motor.agregar(motor.nuevoCombate(),ficha('autor',2,conf,{iniciativa:30,...stats}),'jugador',minimo);
 c=motor.agregar(c,ficha('sujeto',3,{}, {iniciativa:10}),'enemigo',minimo);
 c=motor.agregar(c,ficha('aliado-del-sujeto',4),'enemigo',minimo);
 c.regla='directo';return motor.iniciar(c,minimo);
}
const turno=(c,id)=>{for(let i=0;i<5&&c.actual!==id;i++)c=motor.siguiente(c,minimo);assert.equal(c.actual,id);return c;};

test('las plantillas editables pasan los validadores y todas sus referencias visuales existen',()=>{
 const {validarEfectos}=cargar('creacion'),{validarReglas}=cargar('reglas'),{buscarVFX}=cargar('vfx');
 for(const p of plantillas){
  assert.equal(validarEfectos(efectos(p.id)),null,p.id);
  assert.equal(validarReglas(fuente(p.id).reglas),null,p.id);
  for(const e of efectos(p.id)){
   assert.equal(motor.validarTactica(e),null,e.nombre);
   for(const id of Object.values(e.vfx||{}).filter(v=>typeof v==='string'))assert.ok(buscarVFX(id),id);
  }
 }
});
test('Tsukikage mantiene su pieza, paga Protección con el portador y es elegible para Línea eléctrica',()=>{
 let c=escena({equipamiento:{mano_der:fuente('tsukikage')},habilidades:[fuente('conduccion-violeta')],acciones_personaje:efectos('palma-de-seda')},{acciones_principal:1});
 assert.equal(motor.acciones(miembro(c,'autor')).find(a=>a.id==='ataque').efecto.nombre,'Proyección lunar');
 c=motor.actuar(c,'autor','equipo:mano_der:abrir-a-distancia','autor',minimo,false,{x:2,y:4});
 const t=motor.manifestacionDe(c,miembro(c,'autor'));
 assert.equal(t.ph,1);
 assert.equal(motor.acciones(miembro(c,'autor')).find(a=>a.id==='ataque').nombre,'Palma de Seda');
 const linea=motor.accionesEnCombate(c,miembro(c,'autor')).find(a=>a.efecto.id==='linea-electrica');
 assert.equal(motor.bloqueoObjetivoCombate(c,miembro(c,'autor'),linea,t),undefined);
 c=motor.actuar(c,'autor',linea.id,t.id,minimo);
 assert.equal(c.conexiones[0].tipo,'cable');
 c=turno(c,t.id);
 const ph=miembro(c,'autor').ph;
 const proteccion=motor.acciones(miembro(c,t.id)).find(a=>a.efecto.id==='proteccion-lunar');
 c=motor.actuar(c,t.id,proteccion.id,t.id,minimo);
 assert.equal(miembro(c,'autor').ph,ph-1);
 assert.ok(motor.estadisticas(miembro(c,'sujeto')).armadura>=5);
});
test('las técnicas de Tsukikage publican clips en las casillas del lanzamiento y del reencuentro',()=>{
 const {planificarVFX}=cargar('vfx');
 const c=escena({equipamiento:{mano_der:fuente('tsukikage')}});
 const disparo=motor.actuar(c,'autor','ataque','sujeto',minimo);
 const clips=planificarVFX(disparo.evento_visual);
 assert.ok(disparo.evento_visual.creado_en);
 assert.ok(clips.some(clip=>clip.animacion==='kara-proyeccion'&&clip.desde.x===2&&clip.hasta.x===3));

 const destino={x:2,y:4};
 let separado=motor.actuar(c,'autor','equipo:mano_der:abrir-a-distancia','autor',minimo,false,destino);
 separado=turno(motor.siguiente(separado,minimo),'autor');
 const unido=motor.actuar(separado,'autor','equipo:mano_der:reencuentro-lunar','',minimo);
 const reencuentro=planificarVFX(unido.evento_visual);
 assert.ok(reencuentro.some(clip=>clip.animacion==='kara-reencuentro'&&clip.hasta.x===destino.x&&clip.hasta.y===destino.y));
 assert.ok(reencuentro.some(clip=>clip.animacion==='kara-abrazo'&&clip.hasta.x===destino.x&&clip.hasta.y===destino.y));
 assert.equal(unido.evento_visual.movimientos.find(m=>m.id==='autor').tipo,'teletransporte');
});
test('Castigo del amo consume la vida de Flor Negra y anima la recuperación de PH de Kara',()=>{
 const {planificarVFX}=cargar('vfx');
 const c=escena({equipamiento:{pechera:fuente('flor-negra')}});
 const kara=miembro(c,'autor');
 kara.ph=10;
 const n=motor.actuar(c,'autor','equipo:pechera:castigo-del-amo','autor',minimo);
 const resultado=miembro(n,'autor');
 assert.equal(resultado.ph,14);
 assert.equal(resultado.vida,kara.vida);
 assert.equal(motor.recursosVisibles(resultado).find(r=>r.nombre==='Vida de Flor Negra').saldo,118);
 assert.ok(planificarVFX(n.evento_visual).some(clip=>clip.animacion==='kara-castigo'));
});
test('una orden afecta solo a la primera acción coincidente y redirige a un aliado alcanzable',()=>{
 let c=escena({habilidades:[fuente('orden-condicionada')]});
 c=motor.actuar(c,'autor','hab:orden-condicionada:orden-condicionada','sujeto',minimo);
 assert.equal(c.ordenes_condicionadas.length,1);
 c=turno(c,'sujeto');
 const original=miembro(c,'autor').vida,aliado=miembro(c,'aliado-del-sujeto').vida;
 c=motor.actuar(c,'sujeto','ataque','autor',minimo);
 assert.equal(miembro(c,'autor').vida,original);
 assert.ok(miembro(c,'aliado-del-sujeto').vida<aliado);
 assert.equal(c.ordenes_condicionadas.length,0);
});
test('la contención agrietada no se restaura al curar y solo produce un aviso al confirmar la muerte',()=>{
 let c=escena({habilidades:[fuente('contencion-irreversible')]});
 const a=miembro(c,'autor');a.vida=8;
 c=motor.actuar(c,'autor','guardia','autor',minimo);
 assert.equal(miembro(c,'autor').contencion.estado,'agrietada');
 miembro(c,'autor').vida=50;
 c=turno(motor.siguiente(c,minimo),'autor');
 assert.equal(miembro(c,'autor').vida,49);
 assert.equal(miembro(c,'autor').contencion.turnos,1);
 c=turno(motor.siguiente(c,minimo),'autor');
 assert.equal(miembro(c,'autor').vida,47);
 assert.throws(()=>motor.liberarContencion(c,'autor'),/intacta/);
 const d=motor.cambiarSituacion(c,'autor','muerto');
 assert.equal(miembro(d,'autor').contencion.estado,'despertar_pendiente');
 assert.equal(d.registro.filter(l=>l.includes('pendiente de preparación')).length,1);
});
