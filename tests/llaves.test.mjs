import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarDependencia} from './helpers/cargar-ts.mjs';
const L=cargarDependencia('llaves');
const j=x=>JSON.parse(JSON.stringify(x));
test('detecta claves huérfanas, sin uso y derivadas',()=>{
 const filas=j(L.auditarLlaves([{clave:'vida',etiqueta:'Vida'},{clave:'pulso',etiqueta:'Pulso lunar'}],[
  {id:1,nombre:'Espada',tipo:'creacion',stats:{vida:2,fuerza:3,nivel:4},json:[[{efectos:[{tipo:'atributo',atributo:'magico'}]}]]},
  {id:2,nombre:'Orin',tipo:'personaje',stats:{fuerza:1,vida_actual:3}},
 ]));
 const por=Object.fromEntries(filas.map(f=>[f.clave,f]));
 assert.equal(por.fuerza.estado,'huerfana');assert.equal(por.fuerza.usos,2);
 assert.equal(por.magico.estado,'huerfana');
 assert.equal(por.pulso.estado,'sin_uso');
 assert.equal(por.vida.estado,'ok');
 assert.equal(por.vida_actual.estado,'ok','las claves que calcula el motor no son huérfanas');
 assert.equal(por.nivel,undefined);
 assert.equal(filas[0].estado,'huerfana','las huérfanas van primero');
});
