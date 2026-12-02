import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../supabase/functions/equipo-combate/motor.js';

const golpe=(id,tablero)=>({id,nombre:id,efecto:'dano',cantidad:0,caras:6,modificador:5,tipo_dano:'fisico',estado:'',duracion:0,coste_ph:0,coste_fatiga:0,...(tablero?{tablero}:{})});
const DISTANCIA={alcance:6,forma:'individual',tamano:0,afecta:'enemigos'};
const AREA={alcance:6,forma:'circulo',tamano:1,afecta:'enemigos'};
// 10x10, con un piso de aire con una nube en (8,8), subsuelo de roca con un túnel en la fila 5 y agua solo en (1,1)-(2,1).
function mapa(pisos=true){
 const roca={};for(let y=0;y<10;y++)for(let x=0;x<10;x++)if(y!==5)roca[`${x},${y}`]='muro';
 const agua={};for(let y=0;y<10;y++)for(let x=0;x<10;x++)if(!(y===1&&(x===1||x===2)))agua[`${x},${y}`]='muro';
 return {id:'m',version:1,nombre:'Prueba',columnas:10,filas:10,celdas:{'4,0':'muro'},...(pisos?{pisos:{aire:{celdas:{},ciegas:{'8,8':true}},subsuelo:{celdas:roca},agua:{celdas:agua}}}:{})};
}
function escena(enemigos,{pisos=true}={}){
 let b=c.nuevoCombate();
 b=c.agregar(b,{id:'a',nombre:'Arquera',forja_id:null,posicion:{x:1,y:3},stats:{vida:30,ph:10,fatiga:10,armadura:0,movimiento:6},configuracion:{tipo_creacion:'personaje',habilidades:[{id:'h',nombre:'Tiro',stats:{},efectos:[golpe('tiro',DISTANCIA),golpe('lluvia',AREA),golpe('tajo',{alcance:1,forma:'individual',tamano:0,afecta:'enemigos'})]}]}},'jugador',()=>20);
 for(const [id,x,y] of enemigos)b=c.agregar(b,{id,nombre:id,forja_id:null,posicion:{x,y},stats:{vida:30,ph:0,fatiga:3,armadura:0},configuracion:{tipo_creacion:'personaje'}},'enemigo',()=>1);
 b.regla='directo';
 b=c.configurarMapa(b,mapa(pisos));
 return c.iniciar(b,()=>1);
}
const m=(b,id)=>b.miembros.find(x=>x.id===id);
const volar=(b,id)=>{m(b,id).estados.push({id:'vuelo',tipo:'vuelo',nombre:'En vuelo',restantes:3,bonos:{}});return b;};
const capa=(b,id,piso)=>{m(b,id).estados.push({id:'capa-'+piso,tipo:'capa-'+piso,nombre:piso==='subsuelo'?'Bajo tierra':'Sumergido',restantes:3,bonos:{},def:{id:'capa-'+piso,nombre:'x',categoria:'fisico',duracion:{tipo:'turnos',turnos:3},efectos:[{tipo:'capa',capa:piso}]}});return b;};
const vida=(b,id)=>m(b,id).vida;

test('pisos: quien vuela puede estar sobre la casilla de alguien en el suelo',()=>{
 let b=volar(escena([['e',2,3]]),'a');
 m(b,'a').posicion={x:2,y:3};
 assert.deepEqual(c.posicionesTablero(b).a,{x:2,y:3},'el volador ocupa la casilla de arriba');
 assert.deepEqual(c.posicionesTablero(b).e,{x:2,y:3});
 // Sin pisos, el tablero es único y no se apila.
 let s=volar(escena([['e',2,3]],{pisos:false}),'a');m(s,'a').posicion={x:2,y:3};
 const ps=c.posicionesTablero(s);assert.notDeepEqual(ps.a,ps.e);
});

test('pisos: el cuerpo a cuerpo no alcanza al aire; a distancia sí',()=>{
 let b=volar(escena([['e',2,3]]),'e');
 assert.throws(()=>c.actuar(b,'a','hab:h:tajo','e',()=>20),/mismo piso/);
 assert.throws(()=>c.actuar(b,'a','ataque','e',()=>20),/mismo piso/);
 b=c.actuar(b,'a','hab:h:tiro','e',()=>20);
 assert.ok(vida(b,'e')<30);
});

test('pisos: un área en el suelo no toca al que vuela; apuntada al cielo, sí',()=>{
 let b=volar(escena([['tierra',4,3],['aire',5,3]]),'aire');
 let r=c.actuar(b,'a','hab:h:lluvia','tierra',()=>20,false,{x:4,y:3});
 assert.ok(vida(r,'tierra')<30);assert.equal(vida(r,'aire'),30);
 r=c.actuar(b,'a','hab:h:lluvia','aire',()=>20,false,{x:5,y:3,capa:'aire'});
 assert.ok(vida(r,'aire')<30);assert.equal(vida(r,'tierra'),30);
});

test('pisos: las nubes ocultan al volador a quien mira desde otro piso',()=>{
 let b=volar(escena([['e',8,8]]),'e');
 m(b,'a').posicion={x:5,y:8};
 assert.throws(()=>c.actuar(b,'a','hab:h:tiro','e',()=>20),/nubes/);
});

test('pisos: bajo tierra solo se avanza por los túneles; en el agua, solo por el agua',()=>{
 let b=capa(escena([['e',8,8]]),'a','subsuelo');
 m(b,'a').posicion={x:1,y:5};
 const bajo=c.casillasAlcanzables(b,'a');
 assert.ok(bajo['3,5']);assert.equal(bajo['1,4'],undefined);assert.equal(bajo['1,6'],undefined);
 b=capa(escena([['e',8,8]]),'a','agua');
 m(b,'a').posicion={x:1,y:1};
 assert.deepEqual(Object.keys(c.casillasAlcanzables(b,'a')),['2,1']);
});

test('pisos: el cielo no tiene muros del suelo y el terreno peligroso solo daña en el suelo',()=>{
 let b=volar(escena([['e',8,8]]),'a');m(b,'a').posicion={x:3,y:0};
 assert.ok(c.casillasAlcanzables(b,'a')['4,0'],'vuela por encima del muro');
});

test('pisos: al aterrizar sobre alguien, baja a la casilla libre más cercana',()=>{
 let b=volar(escena([['e',2,3]]),'a');m(b,'a').posicion={x:2,y:3};
 m(b,'a').estados=m(b,'a').estados.filter(e=>e.tipo!=='vuelo');
 const p=c.posicionesTablero(b);
 assert.notDeepEqual(p.a,p.e,'no comparten casilla en el suelo');
 assert.equal(Math.abs(p.a.x-p.e.x)+Math.abs(p.a.y-p.e.y),1,'quien no cabe queda al lado, no en otra punta');
});

test('pisos: el mapa rechaza pisos con terrenos inválidos',()=>{
 const malo={...mapa(),pisos:{aire:{celdas:{'99,1':'muro'}}}};
 assert.throws(()=>c.configurarMapa(c.nuevoCombate(),malo),/piso/i);
});

test('el picado alcanza desde el aire, suma 2 al daño y termina el vuelo',()=>{
 for(const pisos of [true,false]){
  const b=volar(escena([['e',2,3]],{pisos}),'a');
  const n=c.actuar(b,'a','hab:h:tajo','e',()=>10);
  assert.equal(vida(n,'e'),23);
  assert.equal(c.capaCombatiente(m(n,'a')),'suelo');
  assert.equal(c.capaCombatiente(m(b,'a')),'aire');
 }
});
test('un picado que falla también aterriza y no comparte la casilla con el rival',()=>{
 const b=volar(escena([['e',2,3]]),'a');
 m(b,'a').posicion={x:2,y:3};b.regla='impacto';
 const n=c.actuar(b,'a','hab:h:tajo','e',()=>1);
 assert.equal(vida(n,'e'),30);
 assert.equal(c.capaCombatiente(m(n,'a')),'suelo');
 assert.notDeepEqual(c.posicionesTablero(n).a,c.posicionesTablero(n).e);
});
test('un disparo desde el aire tira con ventaja incluso a una casilla y conserva el vuelo',()=>{
 const b=volar(escena([['e',2,3]]),'a');b.regla='impacto';
 const motivos=[];
 const n=c.actuar(b,'a','hab:h:tiro','e',(caras,motivo)=>{motivos.push(motivo);return motivo==='Ataque'?1:10;});
 assert.deepEqual(motivos,['Ataque','Ventaja desde el aire']);
 assert.equal(vida(n,'e'),25);
 assert.equal(c.capaCombatiente(m(n,'a')),'aire');
});
test('un mapa con niebla conserva sus pisos y solo revela las casillas visibles',()=>{
 const visible=c.mapaVisible(mapa(),new Set(['1,1','8,8']));
 assert.deepEqual(Object.keys(visible.pisos.subsuelo.celdas).sort(),['1,1','8,8']);
 assert.equal(visible.pisos.aire.ciegas['8,8'],true);
 assert.equal(visible.pisos.agua.celdas['2,1'],undefined);
});
