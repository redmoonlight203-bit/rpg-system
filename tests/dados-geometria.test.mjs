import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cargarDependencia} from './helpers/cargar-ts.mjs';

const {geometriaDado}=cargarDependencia('geometria-dados');
for(const [cantidad,forma,vertices] of [
 [4,'tetraedro',3],[6,'cubo',4],[8,'octaedro',3],[10,'trapezoedro',4],[12,'dodecaedro',5],[20,'icosaedro',3],
]){
 test(`d${cantidad} contiene ${cantidad} caras de ${vertices} vértices y se detiene en el resultado`,()=>{
  const modelo=geometriaDado(cantidad,1);
  assert.equal(modelo.forma,forma);
  assert.equal(modelo.caras.length,cantidad);
  for(let resultado=1;resultado<=cantidad;resultado++){
   const {frente}=geometriaDado(cantidad,resultado);
   assert.equal(frente.id,resultado);
   assert.equal(frente.puntos.length,vertices);
   assert.ok(frente.puntos.flat().every(Number.isFinite));
   assert.ok(Math.abs(Math.hypot(...frente.normal)-1)<1e-6);
  }
 });
}
test('la moneda distingue sus dos posiciones y los dados libres reutilizan una ficha física',()=>{
 assert.notEqual(geometriaDado(2,1).frente.normal,geometriaDado(2,2).frente.normal);
 assert.equal(geometriaDado(100,100).forma,'ficha');
 assert.equal(geometriaDado(1000,1000).frente.id,1);
});
