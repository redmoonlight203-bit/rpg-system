import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cargarDependencia as cargar} from './helpers/cargar-ts.mjs';
import {matriarca,criatura} from './helpers/matriarca.mjs';
const c=cargar('combate'),mf=cargar('manifestacion');
const de=(x,id)=>x.miembros.find(m=>m.id===id);
const manif=x=>x.miembros.find(m=>m.manifestacion&&!m.manifestacion.unida);
const d=v=>()=>v;
/** Dados en secuencia (luego `resto`); `si` responde a las reacciones. */
const seq=(lista,resto=10,si)=>{let i=0;const f=()=>i<lista.length?lista[i++]:resto;return si===undefined?f:Object.assign(f,{consultarReaccion:typeof si==='function'?si:()=>si});};
// Cada impacto eléctrico con dados fijos en 10: 1d12 (10) + 1d4 elemental de la electricidad (10) = 20.
const GOLPE=20;
function campo(otros,extra={}){
 let x=c.agregar(c.nuevoCombate(),matriarca(extra),'jugador',()=>20);
 for(const [id,p,bando='enemigo',stats={}] of otros){x=c.agregar(x,criatura(id,stats),bando,()=>1);x.miembros.find(m=>m.id===id).posicion=p;}
 x.mapa={id:'m',version:1,nombre:'m',columnas:16,filas:10,celdas:{}};
 x.miembros.find(m=>m.id==='kuro').posicion={x:2,y:2};
 return c.iniciar(x,()=>10);
}
const separar=(x,centro)=>c.actuar(x,'kuro','equipo:mano_der:separar','',d(10),false,centro);
function hasta(x,id){for(let i=0;i<20&&x.actual!==id;i++)x=c.siguiente(x,d(10));assert.equal(x.actual,id);return x;}
const vida=(x,id)=>de(x,id).vida;

test('geometría pura: segmento, corredor, paridad y siguiente salto',()=>{
 assert.deepEqual([...mf.casillasSegmento({x:0,y:0},{x:4,y:0}).map(mf.claveCasilla)],['1,0','2,0','3,0']);
 assert.equal(mf.casillasCorredor({x:2,y:2},{x:6,y:2},1,{columnas:10,filas:10}).length,7*3);
 const celdas=[{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1}];
 assert.deepEqual([...mf.filtrarParidad(celdas,'blancas','tablero',{x:9,y:9}).map(mf.claveCasilla)],['0,0','1,1']);
 assert.deepEqual([...mf.filtrarParidad(celdas,'blancas','emisor',{x:1,y:0}).map(mf.claveCasilla)],['1,0','0,1']);
 assert.equal(mf.siguienteSalto({x:0,y:0},[{id:'a',pos:{x:1,y:0}},{id:'b',pos:{x:2,y:0}}],4,'a',{a:1},2),'b','nunca repite el último');
 assert.equal(mf.siguienteSalto({x:0,y:0},[{id:'a',pos:{x:1,y:0}}],4,'b',{a:2},2),undefined,'agotó sus impactos');
});

test('B06/B07 Relámpago errante: un solo enemigo recibe un impacto; dos se alternan hasta dos impactos cada uno',()=>{
 const V={vida:100};
 let x=c.actuar(campo([['a',{x:5,y:2},'enemigo',V]]),'kuro','hab:bio:relampago','a',d(10));
 assert.equal(vida(x,'a'),100-GOLPE,'un impacto y termina sin auto-rebote');
 x=c.actuar(campo([['a',{x:5,y:2},'enemigo',V],['b',{x:7,y:2},'enemigo',V]]),'kuro','hab:bio:relampago','a',d(10));
 assert.equal(vida(x,'a'),100-2*GOLPE);assert.equal(vida(x,'b'),100-2*GOLPE,'A → B → A → B');
 x=c.actuar(campo([['a',{x:5,y:2},'enemigo',V],['b',{x:7,y:2},'enemigo',V],['z',{x:6,y:4},'enemigo',V]]),'kuro','hab:bio:relampago','a',d(10));
 assert.deepEqual(['a','b','z'].map(id=>vida(x,id)),[60,60,60],'tres enemigos: seis impactos');
 x=c.actuar(campo([['a',{x:5,y:2},'enemigo',V],['lejos',{x:14,y:8},'enemigo',V]]),'kuro','hab:bio:relampago','a',d(10));
 assert.equal(vida(x,'lejos'),100,'fuera del alcance de rebote');
});

test('B08 Relámpago errante con el paraguas como conductor: no lo daña y no crea ciclos',()=>{
 let x=separar(campo([['a',{x:5,y:2}]]),{x:6,y:4});
 x=hasta(c.siguiente(x,d(10)),'kuro');
 x=c.actuar(x,'kuro','hab:bio:relampago','a',d(10));
 assert.equal(vida(x,'a'),40-GOLPE,'no vuelve al último objetivo a través del conductor');
 assert.ok(manif(x),'el conductor no es atacado (sigue separado)');
 assert.ok(x.registro.some(l=>/rebota en Tsukikage/.test(l)));
});

test('B01 Línea eléctrica conecta; la descarga adicional exige la conexión y permite romperla',()=>{
 let x=campo([['e',{x:6,y:2},'enemigo',{vida:100}],['f',{x:6,y:6}]]);
 x=c.actuar(x,'kuro','hab:bio:linea','e',d(10));
 assert.equal(vida(x,'e'),100-GOLPE);
 assert.equal(c.conexionesDe(x,'e').length,1,'falla la salvación: queda conectado');
 assert.throws(()=>c.actuar(x,'kuro','hab:bio:descarga','f',d(10)),/conectado/);
 let y=c.actuar(x,'kuro','hab:bio:descarga','e',d(10));
 assert.equal(vida(y,'e'),100-2*GOLPE,'otro 1d12 con la acción adicional');
 assert.equal(c.conexionesDe(y,'e').length,1,'sigue conectado si falla');
 y=c.actuar(x,'kuro','hab:bio:descarga','e',seq([10,10],15));
 assert.equal(c.conexionesDe(y,'e').length,0,'supera la salvación: se desconecta');
});

test('B02/B03/B04 cable: el barrido daña a quien queda inmóvil, una vez por turno; mantenimiento 4 PH; se corta al unirse',()=>{
 let x=separar(campo([['e',{x:5,y:3}],['g',{x:12,y:7}]]),{x:8,y:2});
 x=hasta(c.siguiente(x,d(10)),'kuro');
 const id=manif(x).id;
 const ph=de(x,'kuro').ph;
 x=c.actuar(x,'kuro','hab:bio:linea',id,d(5));
 assert.equal(de(x,'kuro').ph,ph-2);
 assert.equal(x.conexiones.filter(k=>k.tipo==='cable').length,1);
 assert.equal(vida(x,'e'),40,'sin daño al tenderlo');
 assert.ok(c.dimensionesTablero(x).zonas.some(z=>z.nombre==='Línea eléctrica'&&z.celdas.includes('5,2')),'el tablero pinta el cable');
 x=hasta(c.siguiente(x,d(10)),id);
 assert.equal(de(x,'kuro').ph,ph-2,'el turno en que se tiende no paga mantenimiento');
 x=c.desplazar(x,id,{x:8,y:6},d(5));
 assert.equal(vida(x,'e'),35,'el cable barre (5,3) aunque no se mueva');
 x=c.desplazar(x,id,{x:8,y:2},d(5));
 assert.equal(vida(x,'e'),35,'una vez por turno');
 // Una criatura que cruza el cable.
 x=hasta(c.siguiente(x,d(10)),'g');
 de(x,'g').posicion={x:5,y:1};
 x=c.desplazar(x,'g',{x:5,y:4},d(5));
 assert.equal(vida(x,'g'),35,'cruzar el cable daña');
 x=hasta(c.siguiente(x,d(10)),'kuro');
 const antes=de(x,'kuro').ph;
 x=c.siguiente(x,d(10));
 assert.equal(de(x,'kuro').ph,antes-4,'mantenimiento: 4 PH al terminar su turno');
 x=hasta(x,'kuro');
 x=c.desplazar(x,'kuro',manif(x).posicion,d(5));
 assert.equal(x.conexiones,undefined,'unirse corta el cable');
});

test('B05 Chispazo: el portador afecta las casillas blancas y el paraguas las negras; unido solo emite la matriarca',()=>{
 const enemigos=[['blanca',{x:3,y:3}],['negra',{x:6,y:3}],['fuera',{x:6,y:4}]];
 let x=separar(campo(enemigos),{x:5,y:3});
 x=hasta(c.siguiente(x,d(10)),'kuro');
 x=c.actuar(x,'kuro','hab:bio:chispazo','',d(10));
 assert.deepEqual(['blanca','negra','fuera'].map(id=>vida(x,id)),[20,20,40]);
 const y=c.actuar(campo(enemigos),'kuro','hab:bio:chispazo','',d(10));
 assert.deepEqual(['blanca','negra','fuera'].map(id=>vida(y,id)),[20,40,40]);
});

test('B09 Velo de tormenta remoto: supera anula y repele, empata reduce a la mitad, falla recibe el daño completo',()=>{
 const preparar=()=>{let x=separar(campo([['e',{x:7,y:2}],['a',{x:6,y:2},'jugador']]),{x:5,y:2});return hasta(x,'e');};
 let x=preparar();const ph=de(x,'kuro').ph;
 const velo=o=>o.reaccion==='Velo de tormenta';
 x=c.actuar(x,'e','ataque','a',seq([10,15,7],10,velo));
 assert.equal(vida(x,'a'),40,'anula');
 assert.equal(vida(x,'e'),33,'contraataque 1d12');
 assert.deepEqual({...de(x,'e').posicion},{x:9,y:2},'repelido 2 casillas desde el paraguas');
 assert.equal(de(x,'kuro').ph,ph-2,'paga la matriarca');
 x=c.actuar(preparar(),'e','ataque','a',seq([10,10,4],10,velo));
 assert.equal(vida(x,'a'),38,'empate: mitad');
 x=c.actuar(preparar(),'e','ataque','a',seq([10,5,4],10,velo));
 assert.equal(vida(x,'a'),36,'falla: completo');
});

test('F02/F03 Castigo del amo: sacrifica vida del objeto y restaura 4 PH; sin vida suficiente no se completa',()=>{
 let x=campo([['e',{x:9,y:9}]]);
 de(x,'kuro').ph=20;
 assert.deepEqual(c.vidasObjetos(de(x,'kuro')).map(v=>[v.nombre,v.actual,v.maxima]),[['Ate',30,30]]);
 const y=c.actuar(x,'kuro','equipo:pechera:castigo','kuro',d(5));
 assert.equal(de(y,'kuro').ph,24);
 assert.equal(c.vidasObjetos(de(y,'kuro'))[0].actual,20,'2d12 de la vida del Ate');
 assert.ok(c.recursosVisibles(de(y,'kuro')).some(r=>r.nombre==='Vida de Ate'&&r.saldo===20&&r.tope===30),'la ficha muestra su barra');
 assert.equal(de(y,'kuro').vida,60,'la portadora no pierde vida');
 de(x,'kuro').vida_objetos={flor_negra:5};
 assert.throws(()=>c.actuar(x,'kuro','equipo:pechera:castigo','kuro',d(5)),/no se completa/);
 assert.equal(de(x,'kuro').ph,20,'nada se cobra a medias');
});

test('F04 Aliento instintivo: un ataque adyacente quema a aliados y enemigos alrededor que fallen',()=>{
 let x=campo([['e',{x:3,y:2}],['a',{x:2,y:3},'jugador'],['lejos',{x:9,y:9}]]);
 x=hasta(x,'e');
 x=c.actuar(x,'e','ataque','kuro',seq([10,5],10,false));
 assert.ok(de(x,'e').estados.some(s=>s.tipo==='quemadura'),'enemigo');
 assert.ok(de(x,'a').estados.some(s=>s.tipo==='quemadura'),'aliado: el fuego es indiscriminado');
 assert.ok(!de(x,'lejos').estados.some(s=>s.tipo==='quemadura'));
 assert.ok(!de(x,'kuro').estados.some(s=>s.tipo==='quemadura'),'nunca a la portadora');
});

test('F05/F01 Hambre insaciable: una muerte adyacente ajena cura 1d12 y 1 PH una vez; la vida del objeto no se cura',()=>{
 let x=campo([['f',{x:3,y:2},'enemigo',{vida:1}],['a',{x:4,y:2},'jugador',{iniciativa:40}]]);
 x=hasta(x,'a');
 de(x,'kuro').vida=30;de(x,'kuro').ph=10;de(x,'kuro').vida_objetos={flor_negra:12};
 x=c.actuar(x,'a','ataque','f',d(6));
 assert.equal(vida(x,'f'),0);
 assert.equal(de(x,'kuro').vida,36);
 assert.equal(de(x,'kuro').ph,11);
 assert.equal(c.vidasObjetos(de(x,'kuro'))[0].actual,12,'el Ate no se cura con su portadora');
 assert.equal(x.registro.filter(l=>/· Hambre insaciable/.test(l)).length,1,'una sola vez por muerte');
});
