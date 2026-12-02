import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cargarDependencia as cargar} from './helpers/cargar-ts.mjs';

const {ocultarFasesBloqueadas}=cargar('fases-ocultas');
const {PLANTILLAS_REI_GAN}=cargar('yunque-plantillas-rei-gan');
const [rei,clon,cerbero]=PLANTILLAS_REI_GAN;
const copia=(plantilla,id)=>({id,configuracion:{efectos:plantilla.fragmentos.filter(f=>f.tipo==='accion').map(f=>f.datos),
  configuracion_invocacion:plantilla.fragmentos.find(f=>f.tipo==='invocacion')?.datos}});
const ficha=[copia(rei,'ojo'),copia(clon,'espejo'),copia(cerbero,'cerbero'),{id:'otra',configuracion:{efectos:[{id:'x',nombre:'Golpe'}]}}];
const ver=nivel=>{
  const r=ocultarFasesBloqueadas(ficha,{ojo:nivel});
  const ojo=r.find(p=>p.id==='ojo');
  return JSON.parse(JSON.stringify({poderes:r.map(p=>p.id),fases:ojo?.configuracion.efectos.find(e=>e.transformacion)?.transformacion.etapas.map(e=>e.id),
    tecnicas:ojo?.configuracion.efectos.map(e=>e.id)}));
};

test('Ficha · en nivel 5 solo existe el despertar y sus técnicas',()=>{
  const v=ver(5);
  assert.deepEqual(v.fases,['despertado']);
  assert.deepEqual(v.poderes,['ojo','otra']);
  assert.ok(v.tecnicas.includes('ilusion-ocular'));
  assert.ok(!v.tecnicas.includes('dominacion-ocular')&&!v.tecnicas.includes('sueno-eterno'));
  const t=ocultarFasesBloqueadas(ficha,{ojo:5})[0].configuracion.efectos[0].transformacion;
  assert.ok(t.transiciones.every(x=>['_realidad','despertado'].includes(x.desde)&&['_realidad','despertado'].includes(x.hasta)));
});

test('Ficha · la cristalización revela su poder personal; la marchitación, el resto',()=>{
  const v8=ver(8);
  assert.deepEqual(v8.fases,['despertado','cristalizado']);
  assert.deepEqual(v8.poderes,['ojo','espejo','otra']);
  assert.ok(v8.tecnicas.includes('dominacion-ocular')&&!v8.tecnicas.includes('sueno-eterno'));
  const v10=ver(10);
  assert.deepEqual(v10.fases,['despertado','cristalizado','marchitado']);
  assert.deepEqual(v10.poderes,['ojo','espejo','cerbero','otra']);
});

test('Ficha · sin nivel conocido no se oculta nada',()=>{
  assert.equal(ocultarFasesBloqueadas(ficha,{}).length,4);
  assert.deepEqual(ver(undefined).fases,['despertado','cristalizado','marchitado']);
});
