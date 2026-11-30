import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../supabase/functions/equipo-combate/motor.js';

const golpe=(tablero)=>({id:'golpe',nombre:'golpe',efecto:'dano',cantidad:0,caras:6,modificador:5,tipo_dano:'fisico',estado:'',duracion:0,coste_ph:0,coste_fatiga:0,tablero});
function escena(tablero,enemigos){
 let b=c.nuevoCombate();
 b=c.agregar(b,{id:'a',nombre:'Orin',forja_id:null,posicion:{x:1,y:3},stats:{vida:30,ph:10,fatiga:10,armadura:0,movimiento:6},configuracion:{tipo_creacion:'personaje',habilidades:[{id:'h',nombre:'Prueba',stats:{},efectos:[golpe(tablero)]}]}},'jugador',()=>20);
 for(const [id,x,y] of enemigos)b=c.agregar(b,{id,nombre:id,forja_id:null,posicion:{x,y},stats:{vida:30,ph:0,fatiga:3,armadura:0},configuracion:{tipo_creacion:'personaje'}},'enemigo',()=>1);
 b.regla='directo';
 return c.iniciar(b,()=>1);
}
const vida=(b,id)=>b.miembros.find(m=>m.id===id).vida;
const linea=[1,2,3,4].map(x=>({x,y:0}));
const cruz=[{x:0,y:0},{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}];

test('un dibujo lanzado a distancia se centra en la casilla apuntada',()=>{
 const t={alcance:5,forma:'personalizada',tamano:0,afecta:'enemigos',origen_area:'objetivo',patron:{orientacion:'fija',casillas:cruz}};
 let b=escena(t,[['e1',5,3],['e2',5,4],['lejos',1,5]]);
 b=c.actuar(b,'a','hab:h:golpe','e1',()=>20,false,{x:5,y:3});
 assert.equal(vida(b,'e1'),25);assert.equal(vida(b,'e2'),25);assert.equal(vida(b,'lejos'),30);
 assert.deepEqual(c.posicionesTablero(b).a,{x:1,y:3});
});
test('un dibujo a distancia respeta el alcance de lanzamiento',()=>{
 const t={alcance:2,forma:'personalizada',tamano:0,afecta:'enemigos',origen_area:'objetivo',patron:{orientacion:'fija',casillas:cruz}};
 const b=escena(t,[['e1',7,3]]);
 assert.throws(()=>c.actuar(b,'a','hab:h:golpe','e1',()=>20,false,{x:7,y:3}),/alcance/i);
});
test('dash a lo largo de una línea dibujada golpea a su paso',()=>{
 const t={alcance:6,forma:'linea',tamano:4,afecta:'enemigos',origen_area:'recorrido',afecta_lanzador:false,movimiento_lanzador:{tipo:'dash',casillas:4,alcance_golpe:0,ancho:0}};
 let b=escena(t,[['e1',2,3],['e2',4,3]]);
 b=c.actuar(b,'a','hab:h:golpe','e2',()=>20,false,{x:5,y:3});
 assert.equal(vida(b,'e1'),25);assert.equal(vida(b,'e2'),25);
 assert.deepEqual(c.posicionesTablero(b).a,{x:5,y:3});
});
test('dash con golpe final dibujado al llegar al final del recorrido',()=>{
 const t={alcance:6,forma:'personalizada',tamano:0,afecta:'enemigos',origen_area:'recorrido',afecta_lanzador:false,movimiento_lanzador:{tipo:'dash',casillas:3,alcance_golpe:0,ancho:0},patron:{orientacion:'apuntar',casillas:[{x:1,y:-1},{x:1,y:1}]}};
 let b=escena(t,[['e1',5,2],['e2',5,4],['fuera',5,6]]);
 b=c.actuar(b,'a','hab:h:golpe','a',()=>20,false,{x:4,y:3});
 assert.deepEqual(c.posicionesTablero(b).a,{x:4,y:3});
 assert.equal(vida(b,'e1'),25);assert.equal(vida(b,'e2'),25);assert.equal(vida(b,'fuera'),30);
});
test('salto con dibujo al aterrizar orientado según el salto',()=>{
 const t={alcance:6,forma:'personalizada',tamano:0,afecta:'enemigos',origen_area:'aterrizaje',afecta_lanzador:false,movimiento_lanzador:{tipo:'salto',casillas:6,alcance_golpe:1},patron:{orientacion:'apuntar',casillas:linea.slice(0,2)}};
 let b=escena(t,[['e1',5,3],['e2',6,3],['lado',4,5]]);
 b=c.actuar(b,'a','hab:h:golpe','e1',()=>20,false,{x:4,y:3});
 assert.deepEqual(c.posicionesTablero(b).a,{x:4,y:3});
 assert.equal(vida(b,'e1'),25);assert.equal(vida(b,'e2'),25);assert.equal(vida(b,'lado'),30);
});
test('validación: el dibujo del lanzador sigue sin moverlo y el de distancia necesita alcance',()=>{
 const base={alcance:0,forma:'personalizada',tamano:0,afecta:'enemigos',patron:{orientacion:'fija',casillas:cruz}};
 assert.equal(c.validarTactica(golpe({...base,origen_area:'lanzador'})),null);
 assert.equal(c.validarTactica(golpe(base)),null,'datos antiguos sin origen siguen valiendo');
 assert.match(c.validarTactica(golpe({...base,origen_area:'objetivo'})),/alcance/);
 assert.match(c.validarTactica(golpe({...base,origen_area:'lanzador',movimiento_lanzador:{tipo:'dash',casillas:3,alcance_golpe:1}})),/mueve/);
 assert.equal(c.validarTactica(golpe({...base,alcance:4,origen_area:'objetivo'})),null);
 assert.equal(c.validarTactica(golpe({alcance:6,forma:'linea',tamano:4,afecta:'enemigos',origen_area:'recorrido',movimiento_lanzador:{tipo:'dash',casillas:4,alcance_golpe:0}})),null);
});
