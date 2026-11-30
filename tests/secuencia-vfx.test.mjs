import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as motor from '../supabase/functions/equipo-combate/motor.js';
import {cargarDependencia} from './helpers/cargar-ts.mjs';

const {planificarVFX,validarVFX}=cargarDependencia('vfx');
const clonar=valor=>JSON.parse(JSON.stringify(valor));
const paso=(id,disparador,ajustes={})=>({
 id,recurso:disparador==='haz'?'foundry-divine-beam':'foundry-hit-spark',
 disparador,inicio:0,duracion:1000,escala:1,giro:0,...ajustes,
});
const vfx={secuencia:{version:1,clips:[paso('haz','haz'),paso('chispa','impacto'),paso('eco','casilla',{casilla:{x:3,y:-3},inicio:1800})]}};
const casillas=[1,2,3,4].flatMap(x=>[{x,y:0},{x,y:-x},{x,y:x}]);
const origen={x:3,y:4};
const area=casillas.map(p=>({x:origen.x+p.x,y:origen.y+p.y}));
const impactos=[[{x:6,y:4}],[{x:4,y:4},{x:5,y:4}],[{x:5,y:3},{x:5,y:4}]];
const geometria={origen,objetivo:{x:7,y:4},area,patron:true,girar:true,impactos,tablero:{columnas:12,filas:10}};
const evento={id:'a',nombre:'Rayo',dados:[],desde:origen,vfx,geometria_vfx:geometria};

test('tres haces y un impacto por objetivo, con tiempos calculados a lo largo del haz',()=>{
 const clips=clonar(planificarVFX(evento));
 const haces=clips.filter(c=>c.haz),golpes=clips.filter(c=>c.id.startsWith('chispa'));
 assert.equal(haces.length,3);
 assert.deepEqual(haces.map(c=>c.hasta),[{x:7,y:4},{x:7,y:8},{x:7,y:0}]);
 assert.ok(haces.every(c=>c.inicio===0&&c.duracion===1000));
 assert.deepEqual(golpes.sort((a,b)=>a.inicio-b.inicio).map(c=>[c.desde.x,c.inicio]),[[4,110],[5,220],[6,330]]);
 assert.equal(clips.find(c=>c.id==='eco-casilla').inicio,1800);
 assert.deepEqual(clips.find(c=>c.id==='eco-casilla').desde,{x:6,y:1});
});

test('secuencia válida y validación de referencias, límites y duplicados',()=>{
 assert.equal(validarVFX(vfx),null);
 assert.ok(validarVFX({secuencia:{version:1,clips:[paso('x','haz'),paso('x','haz')]}}));
 assert.ok(validarVFX({secuencia:{version:1,clips:[paso('x','casilla')]}}));
 assert.ok(validarVFX({secuencia:{version:1,clips:[paso('x','haz',{inicio:10001})]}}));
});

test('el combate emite impactos confirmados y preserva los destinos al reflejar el tablero',()=>{
 const ataque={id:'sagrado',nombre:'Aliento Sagrado',efecto:'dano',cantidad:0,caras:8,modificador:1,
  tipo_dano:'',estado:'',duracion:0,coste_ph:0,vfx,
  tablero:{forma:'personalizada',afecta:'enemigos',origen_area:'lanzador',alcance:0,tamano:0,patron:{orientacion:'apuntar',casillas}}};
 const fuente=(id,px,py,efectos=[])=>({id,forja_id:null,nombre:id,posicion:{x:px,y:py},
  stats:{vida:50,ph:50,fatiga:10},configuracion:{tipo_creacion:'personaje',habilidades:[{id:'h',nombre:'H',stats:{},efectos}]}});
 let c=motor.agregar(motor.nuevoCombate(),fuente('sky',3,4,[ataque]),'jugador',()=>20);
 for(let i=1;i<=3;i++)c=motor.agregar(c,fuente('enemigo-'+i,3+i,4),'enemigo',()=>1);
 c=motor.iniciar(c,()=>10);
 c.regla='directo';
 const completado=motor.actuar(c,'sky','hab:h:sagrado','enemigo-1',()=>10,false,{x:7,y:4});
 const e=completado.evento_visual;
 assert.deepEqual(e.geometria_vfx.impactos,[[{x:4,y:4}],[{x:5,y:4}],[{x:6,y:4}]]);
 const tablero=motor.dimensionesTablero(completado);
 const vista=motor.proyectarVista({tablero,evento_visual:e},'sky',{espejar:true,intercambiar:false,ocultar:false});
 assert.deepEqual(vista.evento_visual.geometria_vfx.impactos.flat().map(p=>p.x),[4,5,6].map(x=>tablero.columnas-1-x));
 const n=motor.actuar({...c,regla:'impacto'},'sky','hab:h:sagrado','enemigo-1',()=>1,false,{x:7,y:4});
 assert.deepEqual(n.evento_visual.geometria_vfx.impactos,[]);
 assert.equal(planificarVFX(n.evento_visual).filter(clip=>clip.id.startsWith('chispa')).length,0);
});

// Alcances del tablero dibujable: la animación sigue al dash, va al área lanzada y golpea donde se aterriza.
const vfxAlcance={secuencia:{version:1,clips:[paso('rayo','trayecto',{recurso:'foundry-hit-spark'}),paso('golpe','impacto')]}};
function combateAlcance(tablero,enemigos){
 const ataque={id:'g',nombre:'Golpe',efecto:'dano',cantidad:0,caras:8,modificador:1,tipo_dano:'',estado:'',duracion:0,coste_ph:0,vfx:vfxAlcance,tablero};
 const fuente=(id,px,py,efectos=[])=>({id,forja_id:null,nombre:id,posicion:{x:px,y:py},stats:{vida:50,ph:50,fatiga:10,movimiento:6},configuracion:{tipo_creacion:'personaje',habilidades:[{id:'h',nombre:'H',stats:{},efectos}]}});
 let c=motor.agregar(motor.nuevoCombate(),fuente('sky',1,4,[ataque]),'jugador',()=>20);
 for(const [id,x,y] of enemigos)c=motor.agregar(c,fuente(id,x,y),'enemigo',()=>1);
 c=motor.iniciar(c,()=>10);c.regla='directo';return c;
}
test('dash que golpea a su paso: la rama sigue el trayecto y hay un golpe por víctima',()=>{
 const c=combateAlcance({alcance:5,forma:'linea',tamano:5,afecta:'enemigos',origen_area:'recorrido',afecta_lanzador:false,movimiento_lanzador:{tipo:'dash',casillas:5,alcance_golpe:0,ancho:0}},[['e1',3,4],['e2',5,4]]);
 const e=motor.actuar(c,'sky','hab:h:g','e2',()=>20,false,{x:6,y:4}).evento_visual;
 assert.equal(e.geometria_vfx.patron,true);
 assert.deepEqual(clonar(e.geometria_vfx.impactos).flat().map(p=>p.x).sort(),[3,5]);
 const clips=clonar(planificarVFX(e));
 assert.ok(clips.some(k=>k.id.startsWith('rayo')&&k.hasta.x===6),'el proyectil recorre el trayecto hasta el final');
 assert.equal(clips.filter(k=>k.id.startsWith('golpe')).length,2);
 assert.equal(e.movimientos.find(m=>m.id==='sky').tipo,'dash');
});
test('área dibujada lanzada a distancia: el proyectil viaja hasta la casilla apuntada',()=>{
 const c=combateAlcance({alcance:6,forma:'personalizada',tamano:0,afecta:'enemigos',origen_area:'objetivo',patron:{orientacion:'fija',casillas:[{x:0,y:0},{x:0,y:1}]}},[['e1',6,4],['e2',6,5]]);
 const e=motor.actuar(c,'sky','hab:h:g','e1',()=>20,false,{x:6,y:4}).evento_visual;
 assert.equal(e.geometria_vfx.patron,false);
 const clips=clonar(planificarVFX(e));
 assert.ok(clips.some(k=>k.id.startsWith('rayo')&&k.hasta.x===6&&k.hasta.y===4));
 assert.equal(clips.filter(k=>k.id.startsWith('golpe')).length,2);
});
test('salto con dibujo al aterrizar: los golpes caen alrededor del aterrizaje',()=>{
 const c=combateAlcance({alcance:7,forma:'personalizada',tamano:0,afecta:'enemigos',origen_area:'aterrizaje',afecta_lanzador:false,movimiento_lanzador:{tipo:'salto',casillas:6,alcance_golpe:1},patron:{orientacion:'apuntar',casillas:[{x:1,y:0},{x:0,y:1}]}},[['e1',6,4],['e2',5,5]]);
 const e=motor.actuar(c,'sky','hab:h:g','e1',()=>20,false,{x:5,y:4}).evento_visual;
 assert.deepEqual(clonar(e.geometria_vfx.impactos).flat().map(p=>p.x+','+p.y).sort(),['5,5','6,4']);
 assert.equal(e.movimientos.find(m=>m.id==='sky').tipo,'salto');
 assert.equal(clonar(planificarVFX(e)).filter(k=>k.id.startsWith('golpe')).length,2);
});
