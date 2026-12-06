import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as motor from '../supabase/functions/equipo-combate/motor.js';

const p=(x,y)=>({x,y});
const mapa=(celdas={})=>({id:'prueba',nombre:'Torre',version:1,columnas:12,filas:8,celdas});
const ficha=(id,posicion,huella={ancho:1,alto:1})=>({
 id,nombre:id,posicion,stats:{vida:20,ph:8,movimiento:4},
 configuracion:{tipo_creacion:'personaje',huella},
});
function encuentro({a=ficha('a',p(1,3)),b=ficha('b',p(9,3)),celdas={},modo='individual',aliado}={}){
 let c=motor.nuevoCombate();
 c.politica.niebla=modo;
 c=motor.agregar(c,a,'jugador',()=>15);
 if(aliado)c=motor.agregar(c,aliado,'jugador',()=>8);
 c=motor.agregar(c,b,'enemigo',()=>3);
 return motor.iniciar(motor.configurarMapa(c,mapa(celdas)),()=>10);
}

test('el cono de una ficha grande parte de toda su huella y alcanza más lejos',()=>{
 const pequena=motor.campoVisualDe(encuentro(),'a');
 assert.ok(pequena.casillas.includes('7,3'));
 assert.ok(!pequena.casillas.includes('8,3'));
 assert.ok(!pequena.casillas.includes('0,3'));
 const grande=motor.campoVisualDe(encuentro({a:ficha('a',p(1,3),{ancho:2,alto:2})}),'a');
 assert.ok(grande.casillas.includes('9,3'));
 assert.ok(grande.casillas.includes('2,4'));
 assert.ok(grande.fichas.includes('b'));
});

test('reorientar cambia el cono durante el turno sin gastar acción ni movimiento',()=>{
 const c=encuentro();
 const nueva=motor.girarMirada(c,'a','o');
 assert.ok(motor.campoVisualDe(nueva,'a').casillas.includes('0,3'));
 assert.ok(!motor.campoVisualDe(nueva,'a').casillas.includes('7,3'));
 assert.equal(nueva.miembros[0].accion_usada,c.miembros[0].accion_usada);
 assert.equal(motor.movimientoRestante(nueva.miembros[0]),motor.movimientoRestante(c.miembros[0]));
 assert.throws(()=>motor.girarMirada(c,'b','n'),/durante su turno/);
 assert.throws(()=>motor.girarMirada(c,'a','x'),/orientación válida/);
 assert.equal(motor.rumboDe(motor.desplazar(c,'a',p(2,2)).miembros[0]),'ne');
});

test('el muro visible bloquea el resto del cono y dos paredes cierran la esquina',()=>{
 const c=encuentro({a:ficha('a',p(1,1)),b:ficha('b',p(4,1)),celdas:{'2,1':'muro','1,2':'muro','6,2':'peligro'}});
 const vista=motor.campoVisualDe(c,'a');
 assert.ok(vista.casillas.includes('2,1'));
 assert.ok(!vista.casillas.includes('3,1'));
 assert.ok(!vista.casillas.includes('2,2'));
 assert.ok(!vista.fichas.includes('b'));
 const real={...c.mapa,procedural:{semilla:'referencia privada'}};
 assert.deepEqual(motor.mapaVisible(real,new Set(vista.casillas)).celdas,{'2,1':'muro'});
 assert.equal(motor.mapaVisible(real,new Set(vista.casillas)).procedural,undefined);
});

test('la visión compartida incorpora el cono de aliados y preserva la orientación individual',()=>{
 const aliado=ficha('vigia',p(8,3));
 assert.ok(!motor.campoVisualDe(encuentro({aliado}),'a').fichas.includes('b'));
 assert.ok(motor.campoVisualDe(encuentro({aliado,modo:'bando'}),'a').fichas.includes('b'));
});

test('el ojo conserva su revelación y el alcance a través de los muros dentro del cono',()=>{
 const a=ficha('a',p(1,3));
 a.configuracion.efectos=[{id:'ojo',efecto:'estado',vision:{nombre:'Ojo',alcance:7,modo:'permanente',atraviesa_muros:true,revelar:{ocultos:true}}}];
 let c=encuentro({a,b:ficha('b',p(6,3)),celdas:{'3,3':'muro'}});
 const b=c.miembros.find(m=>m.id==='b');
 b.estados.push({id:'bajo',tipo:'bajo',nombre:'Bajo tierra',restantes:0,creado:0,bonos:{}});
 assert.deepEqual(motor.campoVisualDe(c,'a').subsuelo,['b']);
 assert.ok(motor.vistaOcular(c,'a').objetivos.b);
 c=motor.girarMirada(c,'a','o');
 assert.deepEqual(motor.campoVisualDe(c,'a').subsuelo,[]);
 assert.equal(motor.vistaOcular(c,'a').objetivos.b,undefined);
});

test('una animación fuera de vista conserva los dados propios y oculta los datos del blanco',()=>{
 const evento={id:'x',nombre:'Golpe',emisor:'a',desde:p(1,3),hasta:p(4,3),dados:[{caras:20,valor:12},{caras:6,valor:5}],cambios_vida:[{id:'oculto',delta:-5}]};
 const celdas=new Set(['1,3']),visibles=new Set(['a']);
 assert.deepEqual(motor.eventoConNiebla(evento,celdas,visibles,visibles),{id:'x',nombre:'Tu tirada',dados:evento.dados,resultado:undefined});
 assert.equal(motor.eventoConNiebla({...evento,emisor:'oculto'},celdas,visibles,visibles),undefined);
});

test('la niebla conserva la aplicación visible de un estado y oculta los demás objetivos',()=>{
 const visible={id:'0',objetivo:'a',animacion:'rei-gan-trance-ocular',estado:'asustado',posicion:p(1,3)};
 const oculto={...visible,id:'1',objetivo:'sombra',posicion:p(4,3)};
 const evento={id:'mirada',nombre:'Nombre del lanzador',emisor:'b',desde:p(2,3),creado_en:123,
  dados:[{caras:20,valor:4}],activaciones:[visible]};
 const casillas=new Set(['1,3','2,3']),fichas=new Set(['a','b']),propias=new Set(['a']);
 assert.equal(motor.eventoConNiebla(evento,casillas,fichas,propias),evento);
 const soloLocal=motor.eventoConNiebla({...evento,emisor:'sombra',activaciones:[visible,oculto]},casillas,fichas,propias);
 assert.deepEqual(soloLocal.activaciones,[visible]);
 assert.deepEqual(soloLocal.dados,[]);
 assert.equal(soloLocal.emisor,undefined);
 assert.equal(soloLocal.desde,undefined);
 assert.equal(soloLocal.creado_en,123);
 assert.equal(motor.eventoConNiebla({...evento,emisor:undefined,desde:undefined,activaciones:[{...visible,objetivo:'sombra'}]},casillas,fichas,propias),undefined);
});

test('la respuesta Edge omite de la vista de combate al enemigo detrás de un muro',async()=>{
 const c=encuentro({a:ficha('a',p(1,3)),b:ficha('b',p(4,3)),celdas:{'2,3':'muro','5,3':'peligro'}});
 c.actual='b';
 c.registro=['El rival prepara la emboscada'];
 c.zonas=[{uid:'b:nube',creador:'b',bando:'enemigo',restantes:2,turno_creacion:0,celdas:['1,3','5,3'],
  def:{id:'nube',nombre:'Nube',color:'gris',duracion:2}}];
 const datos=await leerVistaJugador(c);
 assert.deepEqual(datos.objetivos.map(t=>t.id),['a']);
 assert.deepEqual(datos.mapa.celdas,{'2,3':'muro'});
 assert.equal(datos.actual_id,null);
 assert.deepEqual(datos.registro,[]);
 assert.deepEqual(datos.tablero.zonas.map(z=>({uid:z.uid,celdas:z.celdas})),[{uid:'zona-0',celdas:['1,3']}]);
});

async function leerVistaJugador(c){
 const src=readFileSync(new URL('../supabase/functions/combate-jugador/index.ts',import.meta.url),'utf8');
 const codigo=src.replace(/^import (\{[^}]+\}) from '\.\.\/equipo-combate\/motor\.js';/m,'const $1=motor;');
 let responder;
 const id='10000000-0000-0000-0000-000000000000';
 const fetch=async url=>url.endsWith('/auth/v1/user')?Response.json({id:'usuario-prueba'}):
  Response.json({id,nombre:'Prueba',version:1,combate:c,actor:c.miembros[0]});
 new Function('Deno','fetch','Response','motor',codigo)({env:{get:()=>''},serve:f=>responder=f},fetch,Response,motor);
 const response=await responder(new Request('http://localhost',{method:'POST',headers:{Authorization:'Bearer prueba'},body:JSON.stringify({combate_id:id,actor_id:'a'})}));
 const datos=await response.json();
 assert.equal(response.status,200,datos.error);
 return datos;
}

test('la vista del jugador revela vida ajena solo con el permiso ocular correspondiente',async()=>{
 const a=ficha('a',p(1,3)),b=ficha('b',p(4,3));
 const crear=(revelar={})=>{
  a.configuracion.efectos=[{id:'ojo',efecto:'estado',vision:{nombre:'Ojo',alcance:7,modo:'permanente',revelar}}];
  const c=encuentro({a,b,aliado:ficha('vigia',p(3,4)),modo:''});
  c.miembros.find(t=>t.id==='b').vida=13;
  c.registro=['b recibe 7 daño; vida 13.','b: veneno, vida 13.','b sacrifica 2 de su vida (13/20).','Santuario cura a b: 8 → 13.','b → enemigo. Iniciativa 3 + 0 = 3. Vida 20, ARM 0.'];
  return c;
 };
 const oculto=await leerVistaJugador(crear({atributos:true}));
 assert.equal(oculto.objetivos.find(t=>t.id==='a').vida,20);
 for(const t of oculto.objetivos.filter(t=>t.id!=='a')){
  assert.equal(t.vida,undefined);
  assert.equal(t.max_vida,undefined);
  assert.equal(t.caido,false);
 }
 assert.equal(oculto.ocular.objetivos.b.detalle.atributos.vida,undefined);
 assert.deepEqual(oculto.registro,['b recibe 7 daño.','b: veneno.','b sacrifica 2 de su vida.','Santuario cura a b.','b → enemigo. Iniciativa 3 + 0 = 3. ARM 0.']);
 const revelado=await leerVistaJugador(crear({vida:true}));
 assert.equal(revelado.objetivos.find(t=>t.id==='b').vida,undefined);
 assert.deepEqual(revelado.ocular.objetivos.b.detalle.vida,{actual:13,max:20});
 assert.equal(revelado.objetivos.find(t=>t.id==='vigia').vida,undefined);
});

test('el motor describe el propósito de las tiradas de ataque y daño',()=>{
 const c=encuentro({a:ficha('a',p(1,3)),b:ficha('b',p(2,3)),modo:''});
 const tiradas=[];
 const siguiente=motor.actuarConReacciones(c,'a','ataque','b',(caras,motivo)=>{
  tiradas.push({caras,motivo});
  return caras===20?15:2;
 });
 assert.equal(siguiente.resultado,'Impacto');
 assert.deepEqual(tiradas.map(d=>d.motivo),['Ataque','Daño base']);
 assert.equal(tiradas[0].caras,20);
});
