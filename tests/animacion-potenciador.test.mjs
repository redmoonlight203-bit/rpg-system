import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarDependencia} from './helpers/cargar-ts.mjs';
import {m,dados,turnoDe,campoE} from './helpers/campo-estados.mjs';
import {BIO,rasgoEf,bola} from './helpers/kuro.mjs';
const {validarRasgo,potenciar,escalaCapa}=cargarDependencia('./rasgos');
const {planificarVFX}=cargarDependencia('vfx');
const chispas='yugen-onda-carmesi',descarga='combat-red_claw';
const BIO_VISIBLE={...BIO,potenciadores:[{...BIO.potenciadores[0],animacion:{lanzar:{id:chispas},impacto:{id:descarga,escala:2}}}]};
const kuro=()=>campoE([{id:'k',bando:'jugador',x:1,efectos:[{...bola,vfx:{impacto:'foundry-fire-nova',recorrido:'foundry-blink-dash'}},rasgoEf(BIO_VISIBLE)]},{id:'o',bando:'enemigo',x:3}]);
const lanzar=unidades=>m.actuar(turnoDe(kuro(),'k'),'k','hab:hk:bola','o',dados([18,4,4,4,4,4,4,4]),false,undefined,[{rasgo:'bioelectricidad',potenciador:'carga',unidades}]);

test('la animación del potenciador se valida por momento y tamaño',()=>{
 assert.equal(validarRasgo(BIO_VISIBLE),null);
 const con=animacion=>validarRasgo({...BIO,potenciadores:[{...BIO.potenciadores[0],animacion}]});
 assert.match(con({aura:{id:chispas}}),/inválida/);
 assert.match(con({lanzar:{id:chispas,escala:5}}),/inválida/);
 assert.match(con({impacto:{id:'Con espacios'}}),/inválida/);
});

test('la capa crece con lo que se gasta: mínimo = su tamaño, máximo = +60 % (tope 4)',()=>{
 const k={min:1,max:3};
 assert.equal(escalaCapa(undefined,1,k),1.5);assert.equal(escalaCapa(undefined,2,k),1.95);assert.equal(escalaCapa(undefined,3,k),2.4);
 assert.equal(escalaCapa(3,3,k),4,'nunca supera 4 casillas');
 assert.equal(escalaCapa(2,1,undefined),2,'sin recurso no crece');
 const capas=u=>potenciar(bola,[BIO_VISIBLE],[{rasgo:'bioelectricidad',potenciador:'carga',unidades:u}]).capas;
 assert.deepEqual(JSON.parse(JSON.stringify(capas(1))),[{id:chispas,escala:1.5,momento:'lanzar'},{id:descarga,escala:2,momento:'impacto'}]);
 assert.deepEqual(JSON.parse(JSON.stringify(capas(3).map(c=>c.escala))),[2.4,3.2]);
 assert.equal(potenciar(bola,[BIO],[{rasgo:'bioelectricidad',potenciador:'carga',unidades:2}]).capas.length,0,'sin animación no hay capas');
});

test('en combate la capa se suma encima: chispas sobre Kuro y descarga al llegar la bola',()=>{
 const n=lanzar(3);
 const capas=JSON.parse(JSON.stringify(n.evento_visual.activaciones||[]));
 const lanzarCapa=capas.find(a=>a.animacion===chispas),golpe=capas.find(a=>a.animacion===descarga);
 assert.ok(lanzarCapa,'capa al lanzar');assert.equal(lanzarCapa.escala,2.4);assert.equal(lanzarCapa.golpe,undefined);
 assert.ok(golpe,'capa en el golpe');assert.equal(golpe.escala,3.2);assert.equal(golpe.golpe,true);
 assert.deepEqual(n.evento_visual.vfx,{impacto:'foundry-fire-nova',recorrido:'foundry-blink-dash'},'la animación de la técnica no cambia');
 const clips=planificarVFX(n.evento_visual);
 const impacto=clips.find(c=>c.id==='impacto'),capaGolpe=clips.find(c=>c.animacion===descarga),capaLanzar=clips.find(c=>c.animacion===chispas);
 assert.ok(impacto&&capaGolpe&&capaLanzar);
 assert.equal(capaLanzar.inicio,0);
 assert.equal(capaGolpe.inicio,impacto.inicio,'la descarga espera a que llegue la bola');
 assert.ok(capaGolpe.inicio>0);
});
