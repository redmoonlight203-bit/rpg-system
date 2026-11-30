import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarDependencia} from './helpers/cargar-ts.mjs';
const T=cargarDependencia('tablero-alcance');
const j=x=>JSON.parse(JSON.stringify(x));
const c=await import('../supabase/functions/equipo-combate/motor.js');
const golpe=tablero=>({id:'g',nombre:'g',efecto:'dano',cantidad:1,caras:6,tipo_dano:'fisico',tablero});
const valido=t=>assert.equal(c.validarTactica(golpe(t)),null,JSON.stringify(t));
const linea=[1,2,3,4].map(x=>({x,y:0}));

test('una línea dibujada y el lanzador arrastrado por ella es un dash que golpea a su paso',()=>{
 let v=T.vistaDesdeAlcance({alcance:1,forma:'individual',tamano:0,afecta:'enemigos'});
 v={...v,pintadas:linea};
 v=T.soltarLanzador(v,{x:4,y:0});
 assert.equal(v.modo,'paso');assert.equal(v.tipo,'dash');
 const t=T.alcanceDesdeVista(v,undefined);
 assert.equal(t.origen_area,'recorrido');assert.equal(t.movimiento_lanzador.tipo,'dash');assert.equal(t.movimiento_lanzador.casillas,4);assert.equal(t.forma,'linea');
 valido(t);
});
test('arrastrar en otra dirección orienta el dibujo hacia el frente',()=>{
 const v=T.soltarLanzador({...T.vistaDesdeAlcance(undefined),pintadas:[1,2,3].map(y=>({x:0,y:-y}))},{x:0,y:-3});
 assert.deepEqual(j(v.destino),{x:3,y:0});assert.equal(v.modo,'paso');
 assert.deepEqual(j(v.pintadas.map(T.clave).sort()),['1,0','2,0','3,0']);
});
test('un círculo junto al lanzador viaja con él: golpe al llegar',()=>{
 const cruz=[{x:0,y:1},{x:0,y:-1},{x:1,y:0},{x:-1,y:0}];
 const v=T.soltarLanzador({...T.vistaDesdeAlcance(undefined),pintadas:cruz},{x:4,y:0});
 assert.equal(v.modo,'llegada');
 const t=T.alcanceDesdeVista({...v,tipo:'salto'},undefined);
 assert.equal(t.origen_area,'aterrizaje');assert.equal(t.forma,'personalizada');
 assert.deepEqual(j(t.patron.casillas.map(T.clave).sort()),cruz.map(T.clave).sort());
 valido(t);
});
test('dash sin dibujo es una embestida contra un objetivo',()=>{
 const t=T.alcanceDesdeVista(T.soltarLanzador(T.vistaDesdeAlcance(undefined),{x:3,y:0}),undefined);
 assert.equal(t.forma,'individual');assert.equal(t.movimiento_lanzador.casillas,3);valido(t);
});
test('alejar el dibujo lo convierte en un área lanzada; devolverlo la pega al lanzador',()=>{
 let v={...T.vistaDesdeAlcance(undefined),pintadas:[{x:0,y:0},{x:1,y:0}],alcance:0};
 v=T.moverDibujo(v,{x:3,y:1});
 let t=T.alcanceDesdeVista(v,undefined);
 assert.equal(t.origen_area,'objetivo');assert.equal(t.alcance,4);valido(t);
 v=T.moverDibujo(v,{x:-3,y:-1});
 t=T.alcanceDesdeVista(v,undefined);
 assert.equal(t.origen_area,'lanzador');assert.equal(t.alcance,0);valido(t);
});
test('las plantillas clásicas se ven y vuelven a guardarse válidas',()=>{
 const P=[
  {alcance:5,forma:'individual',tamano:0,afecta:'enemigos',movimiento_lanzador:{tipo:'dash',casillas:4,alcance_golpe:1}},
  {alcance:6,forma:'circulo',tamano:1,afecta:'enemigos',origen_area:'aterrizaje',movimiento_lanzador:{tipo:'salto',casillas:6,alcance_golpe:1}},
  {alcance:6,forma:'linea',tamano:6,afecta:'enemigos',origen_area:'recorrido',movimiento_lanzador:{tipo:'carrera',casillas:6,alcance_golpe:0,ancho:0}},
  {alcance:0,forma:'circulo',tamano:2,afecta:'enemigos',origen_area:'lanzador'},
  {alcance:8,forma:'circulo',tamano:2,afecta:'enemigos'},
  {alcance:6,forma:'cono',tamano:3,afecta:'enemigos'},
 ];
 for(const p of P){const v=T.vistaDesdeAlcance(p);assert.ok(v.pintadas.length||v.destino||p.forma==='individual');valido(T.alcanceDesdeVista(v,p));}
 const carrera=T.alcanceDesdeVista(T.vistaDesdeAlcance(P[2]),P[2]);
 assert.equal(carrera.movimiento_lanzador.tipo,'carrera');assert.equal(carrera.movimiento_lanzador.casillas,6);
 const lejos=T.alcanceDesdeVista(T.vistaDesdeAlcance(P[4]),P[4]);
 assert.equal(lejos.alcance,8,'el alcance mayor que el tablero se conserva');
});
test('un dibujo guardado vuelve idéntico tras pasar por el tablero',()=>{
 const t={alcance:3,forma:'personalizada',tamano:0,afecta:'todos',origen_area:'objetivo',patron:{orientacion:'fija',casillas:[{x:0,y:0},{x:1,y:1}]}};
 assert.deepEqual(j(T.alcanceDesdeVista(T.vistaDesdeAlcance(t),t).patron),t.patron);
});
test('el dash puro solo mide casillas',()=>{
 const t=T.alcanceDesdeVista(T.soltarLanzador(T.vistaDesdeAlcance({alcance:3,forma:'individual',tamano:0,afecta:'todos'},true),{x:5,y:0}),undefined,true);
 assert.equal(t.alcance,5);assert.equal(t.forma,'individual');
});
