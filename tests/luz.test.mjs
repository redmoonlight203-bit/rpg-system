import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as motor from '../supabase/functions/equipo-combate/motor.js';

const p=(x,y)=>({x,y});
const mapa=(extra={})=>({id:'pradera',nombre:'Pradera',version:1,columnas:16,filas:8,celdas:{},...extra});
const ficha=(id,posicion,extra={})=>({id,nombre:id,posicion,stats:{vida:30,ph:8,movimiento:6},configuracion:{tipo_creacion:'personaje',...extra}});
const conHabilidad=(f,efecto)=>{f.configuracion.habilidades=[{id:'h',nombre:efecto.nombre,stats:{},efectos:[efecto]}];return f;};
/** a (jugador) mira al este; b (enemigo) mira al oeste, hacia a. */
function encuentro({a=ficha('a',p(1,3)),b=ficha('b',p(9,3)),hora='noche_cerrada',mapaExtra,antes,aliado}={}){
 let c=motor.nuevoCombate();
 c.politica={...c.politica,niebla:'individual',luz:hora};
 c=motor.agregar(c,a,'jugador',()=>15);
 if(aliado)c=motor.agregar(c,aliado,'jugador',()=>8);
 c=motor.agregar(c,b,'enemigo',()=>3);
 c=motor.configurarMapa(c,mapa(mapaExtra));
 if(antes)c=antes(c);
 return motor.iniciar(c,()=>10);
}
const conTorcha=c=>motor.encenderAntorcha(c,'a');

test('sin iluminación el campo visual no cambia ni trae penumbra',()=>{
 let c=motor.nuevoCombate();c.politica.niebla='individual';
 c=motor.agregar(c,ficha('a',p(1,3)),'jugador',()=>15);c=motor.agregar(c,ficha('b',p(5,3)),'enemigo',()=>3);
 c=motor.iniciar(motor.configurarMapa(c,mapa()),()=>10);
 const v=motor.campoVisualDe(c,'a');
 assert.ok(v.fichas.includes('b'));
 assert.equal(v.penumbra,undefined);
 assert.equal(v.siluetas,undefined);
});

test('en noche cerrada solo se ve lo que alumbra la antorcha; el borde queda en penumbra como silueta',()=>{
 const oscuro=motor.campoVisualDe(encuentro({b:ficha('b',p(4,3))}),'a');
 assert.ok(!oscuro.fichas.includes('b'));
 assert.ok(!oscuro.casillas.includes('3,3'));
 const cerca=motor.campoVisualDe(encuentro({b:ficha('b',p(4,3)),antes:conTorcha}),'a');
 assert.ok(cerca.fichas.includes('b'),'a 3 casillas la antorcha ilumina');
 const borde=motor.campoVisualDe(encuentro({b:ficha('b',p(6,3)),antes:conTorcha}),'a');
 assert.ok(!borde.fichas.includes('b'));
 assert.deepEqual(borde.siluetas,['b']);
 assert.ok(borde.penumbra.includes('6,3'));
});

test('la antorcha delata: el arquero en la oscuridad ve al portador y este no lo ve',()=>{
 const c=encuentro({b:ficha('b',p(10,3)),antes:conTorcha});
 assert.equal(motor.percibe(c,'b','a'),2,'lo iluminado se ve desde el doble de lejos');
 assert.equal(motor.percibe(c,'a','b'),0);
});

test('la visión en la oscuridad ignora la falta de luz, pero no la oscuridad mágica',()=>{
 const vista={id:'oscuridad',efecto:'estado',vision:{nombre:'Infravisión',modo:'permanente',duracion:0,alcance:0,oscuridad:6,apariencia:{color:'#aa0000',patron:'anillos'}}};
 const b=ficha('b',p(5,3),{efectos:[vista]});b.configuracion.efectos=[vista];
 let c=encuentro({b});
 c={...c,actual:'b'};
 assert.equal(motor.percibe(c,'b','a'),2);
 c.zonas=[{uid:'z',def:{id:'osc',nombre:'Oscuridad',duracion:3,oscuridad:true},creador:'a',bando:'jugador',celdas:['1,3'],restantes:3,turno_creacion:0}];
 assert.equal(motor.percibe(c,'b','a'),0);
});

test('bajo un tejado de día hay penumbra; en una mazmorra, oscuridad',()=>{
 const escena={bioma:'pradera',suelos:{},sueloBase:'hierba',piezas:[{id:'t',pieza:'tejado',x:4,y:3,ancho:1,alto:1}]};
 const dia=encuentro({hora:'dia',b:ficha('b',p(4,3)),mapaExtra:{procedural:{schemaVersion:1,generatorVersion:'4.0.0',semilla:'s',perfil:'pueblo',densidad:0,protegidas:[],escena}}});
 assert.deepEqual(motor.campoVisualDe(dia,'a').siluetas,['b']);
 const mazmorra=encuentro({hora:'dia',b:ficha('b',p(4,3)),mapaExtra:{procedural:{schemaVersion:1,generatorVersion:'4.0.0',semilla:'s',perfil:'mazmorra',densidad:0,protegidas:[],escena:{...escena,bioma:'mazmorra',piezas:[]}}}});
 assert.equal(motor.percibe(mazmorra,'a','b'),0);
 const farol=encuentro({hora:'noche_cerrada',b:ficha('b',p(4,3)),mapaExtra:{procedural:{schemaVersion:1,generatorVersion:'4.0.0',semilla:'s',perfil:'pueblo',densidad:0,protegidas:[],escena:{...escena,piezas:[{id:'f',pieza:'farol',x:5,y:4,ancho:1,alto:1}]}}}});
 assert.equal(motor.percibe(farol,'a','b'),2,'las antorchas y faroles del mapa alumbran solos');
});

test('emboscada: el primer golpe contra quien no te ve es crítico; luego solo ventaja',()=>{
 // b, a oscuras y detrás de a (a mira al este), nunca fue detectado.
 let c=encuentro({a:ficha('a',p(5,3)),b:ficha('b',p(4,3)),antes:c=>{c.miembros.find(m=>m.id==='b').rumbo='e';return c;}});
 assert.equal(c.miembros.find(m=>m.id==='b').emboscada,true);
 assert.equal(c.miembros.find(m=>m.id==='a').emboscada,undefined,'b lo ve: está a su lado');
 c={...c,actual:'b'};
 const n=motor.actuar(c,'b','ataque','a',()=>5);
 assert.equal(n.resultado,'Critico');
 assert.ok(n.registro.some(l=>l.includes('Emboscada')));
 assert.equal(n.miembros.find(m=>m.id==='b').emboscada,undefined);
});

test('atacar sin ser visto da ventaja; atacar a quien no distingues, desventaja; ambas se anulan',()=>{
 const tiradas=[];
 // a lleva antorcha y mira al este; b, detrás, lo ve iluminado y a no puede verlo.
 let c=encuentro({a:ficha('a',p(5,3)),b:ficha('b',p(4,3)),antes:c=>{c=conTorcha(c);c.miembros.find(m=>m.id==='b').rumbo='e';return c;}});
 c.miembros.find(m=>m.id==='b').emboscada=false;
 c={...c,actual:'b'};
 let n=motor.actuar(c,'b','ataque','a',caras=>{tiradas.push(caras);return 10;});
 assert.ok(n.registro.some(l=>l.includes('sin ser visto: ventaja')));
 assert.deepEqual(tiradas.slice(0,2),[20,20]);
 // Cara a cara a oscuras: cada uno es una silueta para el otro.
 n=motor.actuar(encuentro({a:ficha('a',p(4,3)),b:ficha('b',p(5,3))}),'a','ataque','b',()=>10);
 assert.ok(n.registro.some(l=>l.includes('desventaja')));
 // De día y cara a cara no hay modificadores.
 n=motor.actuar(encuentro({hora:'dia',a:ficha('a',p(4,3)),b:ficha('b',p(5,3))}),'a','ataque','b',()=>10);
 assert.ok(!n.registro.some(l=>l.includes('ventaja')));
});

test('moverse o atacar a oscuras deja una onda que contiene al autor y se borra en su siguiente turno',()=>{
 let c=encuentro();
 c=motor.desplazar(c,'a',p(2,3));
 const onda=c.ondas.find(o=>o.autor==='a');
 assert.equal(onda.tamano,'pequena');
 assert.equal(onda.celdas.length,9);
 assert.ok(onda.celdas.includes('2,3'));
 c=motor.siguiente(c);
 assert.ok(c.ondas.some(o=>o.autor==='a'),'sigue durante el turno rival');
 c=motor.siguiente(c);
 assert.ok(!c.ondas.some(o=>o.autor==='a'));
 const iluminado=motor.desplazar(encuentro({antes:conTorcha}),'a',p(2,3));
 assert.ok(!iluminado.ondas?.length,'con luz no hay ruido a ciegas: se le ve');
});

test('la magia delata con un destello hasta el siguiente turno del lanzador',()=>{
 const bola={id:'bola',nombre:'Chispa',efecto:'dano',cantidad:1,caras:4,modificador:0,tipo_dano:'fuego',coste_ph:1,duracion:0,estado:'',naturaleza:'magica',tablero:{alcance:12,forma:'individual',tamano:0,afecta:'enemigos'}};
 const b=ficha('b',p(9,3));b.stats.vida=500;
 let c=encuentro({a:conHabilidad(ficha('a',p(1,3)),bola),b});
 const id='hab:h:bola';
 assert.equal(motor.percibe(c,'b','a'),0);
 c=motor.actuar(c,'a',id,'b',()=>10);
 assert.equal(c.miembros[0].destello,true);
 assert.equal(motor.percibe(c,'b','a'),2);
 c=motor.siguiente(motor.siguiente(c));
 assert.equal(c.miembros[0].destello,undefined);
});

test('antorchas: encender junto al fuego, soltar, recoger, caer al morir y consumirse',()=>{
 let c=encuentro({aliado:ficha('v',p(1,4)),antes:c=>motor.encenderAntorcha(c,'v')});
 assert.equal(c.miembros.find(m=>m.id==='v').antorcha.nombre,'Antorcha improvisada');
 assert.throws(()=>motor.encenderAntorcha(c,'v'),/durante tu turno/);
 const lejos=encuentro();
 assert.throws(()=>motor.encenderAntorcha(lejos,'a'),/fuego al lado/);
 c=motor.encenderAntorcha(c,'a');
 assert.equal(motor.movimientoRestante(c.miembros.find(m=>m.id==='a')),4,'cuesta 2 de movimiento');
 assert.equal(motor.manosLibres(c.miembros.find(m=>m.id==='a')),1,'ocupa una mano');
 c=motor.soltarAntorcha(c,'a');
 assert.equal(c.antorchas.length,1);
 assert.equal(c.miembros.find(m=>m.id==='a').antorcha,undefined);
 c=motor.recogerAntorcha(c,'a');
 assert.equal(c.antorchas.length,0);
 assert.ok(c.miembros.find(m=>m.id==='a').antorcha);
 // Cae al quedar a 0 de vida.
 const caido=structuredClone(c);caido.miembros.find(m=>m.id==='a').vida=0;
 const tras=motor.siguiente({...caido,historial:[]});
 assert.equal(tras.antorchas.length,1);
 // Se consume a las 10 rondas.
 let r=c;for(let i=0;i<30&&r.ronda<12;i++)r=motor.siguiente(r);
 assert.equal(r.miembros.find(m=>m.id==='a').antorcha,undefined);
});

test('atacar una casilla a ciegas: con ocupante golpea con desventaja; vacía, pierde la acción',()=>{
 let c=encuentro({a:ficha('a',p(4,3)),b:ficha('b',p(5,3))});
 c.miembros.find(m=>m.id==='a').emboscada=false;
 const vacio=motor.atacarCasilla(c,'a','ataque',p(4,4));
 assert.equal(vacio.miembros[0].accion_usada,true);
 assert.ok(vacio.registro[0].includes('golpe al vacío'));
 const golpe=motor.atacarCasilla(c,'a','ataque',p(5,3),()=>10);
 assert.ok(golpe.registro.some(l=>l.includes('desventaja')));
 assert.throws(()=>motor.atacarCasilla(c,'a','ataque',p(8,3)),/fuera del alcance/);
});

test('golpear con un arma a dos manos a oscuras hace una onda grande de 5×5',()=>{
 const arma={id:'maza',nombre:'Maza',slot_tipo:'dos_manos',stats:{},efectos:[{id:'g',nombre:'Golpe',efecto:'dano',cantidad:1,caras:8,modificador:0,tipo_dano:'físico',coste_ph:0,duracion:0,estado:''}]};
 const a=ficha('a',p(4,3),{equipamiento:{mano_der:arma}});
 let c=encuentro({a,b:ficha('b',p(5,3))});
 c=motor.actuar(c,'a','ataque','b',()=>10);
 const onda=c.ondas.find(o=>o.autor==='a');
 assert.equal(onda.tamano,'grande');
 assert.equal(onda.celdas.length,25);
 assert.ok(onda.celdas.includes('4,3'));
});

test('el abismo impide el paso pero no la vista; la roca maciza sí la tapa',()=>{
 const escena={bioma:'vacio',sueloBase:'abismo',suelos:{'1,3':'bloque','4,3':'bloque','5,3':'bloque'},piezas:[]};
 const procedural={schemaVersion:1,generatorVersion:'4.0.0',semilla:'secreta',perfil:'mazmorra',densidad:0,protegidas:[],escena};
 const celdas={};for(let y=0;y<8;y++)for(let x=0;x<16;x++)if(!escena.suelos[`${x},${y}`])celdas[`${x},${y}`]='muro';
 // Fichas sobre bloques separados por abismo, a plena luz.
 const c=encuentro({hora:'dia',a:ficha('a',p(1,3)),b:ficha('b',p(5,3)),mapaExtra:{celdas,procedural:{...procedural,escena:{...escena,bioma:'pradera'}}}});
 assert.equal(motor.percibe(c,'a','b'),2,'se ve por encima del abismo');
 const roca=encuentro({hora:'dia',a:ficha('a',p(1,3)),b:ficha('b',p(5,3)),mapaExtra:{celdas,procedural:{...procedural,escena:{...escena,bioma:'pradera',sueloBase:'roca'}}}});
 assert.equal(motor.percibe(roca,'a','b'),0,'la roca maciza tapa la vista');
});

test('con niebla el jugador recibe el dibujo solo de lo que ve, sin la semilla',()=>{
 const escena={bioma:'pradera',sueloBase:'hierba',suelos:{'1,1':'losa','9,9':'agua'},piezas:[{id:'v',pieza:'arbol',x:2,y:1,ancho:1,alto:1},{id:'o',pieza:'cofre',x:9,y:9,ancho:1,alto:1}]};
 const mapa={id:'m',nombre:'M',version:1,columnas:12,filas:12,celdas:{},procedural:{schemaVersion:1,generatorVersion:'4.0.0',semilla:'secreta',perfil:'bosque',densidad:.5,protegidas:['1,1'],escena}};
 const v=motor.mapaVisible(mapa,new Set(['1,1','2,1']));
 assert.equal(v.procedural.semilla,'');
 assert.deepEqual(v.procedural.protegidas,[]);
 assert.deepEqual(v.procedural.escena.suelos,{'1,1':'losa'});
 assert.deepEqual(v.procedural.escena.piezas.map(x=>x.id),['v']);
 assert.equal(motor.mapaVisible({...mapa,procedural:{...mapa.procedural,escena:undefined}},new Set()).procedural,undefined);
});

test('de día al aire libre se ve a cualquier distancia dentro del cono; al atardecer, la lejanía es penumbra',()=>{
 const dia=encuentro({hora:'dia',b:ficha('b',p(14,3))});
 assert.equal(motor.percibe(dia,'a','b'),2,'a 13 casillas, de día, se ve');
 assert.equal(motor.percibe(encuentro({hora:'atardecer',b:ficha('b',p(14,3))}),'a','b'),0,'al atardecer, tan lejos no');
 assert.equal(motor.percibe(encuentro({hora:'atardecer',b:ficha('b',p(6,3))}),'a','b'),1,'al atardecer, a media distancia es silueta');
});
