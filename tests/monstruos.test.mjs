import {test} from 'node:test';import assert from 'node:assert/strict';
import {cargarDependencia as cargar} from './helpers/cargar-ts.mjs';
const m=cargar('monstruos');const v=(nombre='Asesino')=>({id:nombre,nombre,peso:1,bonos:{agilidad:2},habilidades:[],pasivas:[],equipamiento:{}});
const item=(id,slot='mano',stats={armadura:2})=>({id,nombre:id,tipo_creacion:'objeto',slot_tipo:slot,stats});
const ficha=()=>({nombre:'Goblin',stats:{vida:20,armadura:25,nivel:3},configuracion:{tipo_creacion:'personaje',raza:'monstruos',stats_base:{vida:20,armadura:5,nivel:3},bonos_equipamiento:{armadura:20},equipamiento:{pechera:item('vieja','pechera',{armadura:20})},habilidades:[],pasivas:[]}});
test('una especie permite seleccionar asesino, tanque y mago sin alterar su plantilla',()=>{const config={variantes:['Asesino','Tanque','Mago'].map(v)};const f=ficha(),antes=JSON.stringify(f);const copias=config.variantes.map(x=>m.prepararVariante(f,m.elegirVariante(config,x.id),[]));assert.equal(copias.length,3);assert.equal(copias[2].nombre,'Goblin · Mago');assert.equal(JSON.stringify(f),antes);assert.equal(copias[0].stats.armadura,5);assert.equal(copias[0].stats.agilidad,2);});
test('equipo de La Creación se sortea por individuo y sustituye bonos anteriores',()=>{const catalogo=[item('daga'),item('espada')],perfil={...v(),equipamiento:{mano_der:{modo:'catalogo',probabilidad:100,opciones:['daga','espada']}}};const a=m.prepararVariante(ficha(),perfil,catalogo,()=>0),b=m.prepararVariante(ficha(),perfil,catalogo,()=>.99);assert.equal(a.configuracion.equipamiento.mano_der.id,'daga');assert.equal(b.configuracion.equipamiento.mano_der.id,'espada');assert.equal(a.stats.armadura,7);assert.equal(catalogo.length,2);});
test('piezas generadas tienen identidad propia, rango cerrado y ataque funcional',()=>{const p={...v(),equipamiento:{mano_der:{modo:'generado',probabilidad:100,opciones:[],nombre:'Daga',rangos:{dano:{min:1,max:5}},dados:1,caras:4}}};const a=m.prepararVariante(ficha(),p,[],()=>0),b=m.prepararVariante(ficha(),p,[],()=>1);assert.notEqual(a.configuracion.equipamiento.mano_der.id,b.configuracion.equipamiento.mano_der.id);assert.equal(a.configuracion.equipamiento.mano_der.stats.dano,1);assert.equal(b.configuracion.equipamiento.mano_der.stats.dano,5);assert.equal(b.configuracion.equipamiento.mano_der.efectos[0].caras,4);assert.equal(b.configuracion.equipamiento.mano_der.efectos[0].modificador,5);const guardado=JSON.parse(JSON.stringify(b));assert.equal(guardado.configuracion.equipamiento.mano_der.stats.dano,5);});
test('dos manos impide equipo simultáneo en la otra mano',()=>{const p={...v(),equipamiento:{mano_der:{modo:'catalogo',probabilidad:100,opciones:['baston']},mano_izq:{modo:'catalogo',probabilidad:100,opciones:['daga']}}};const n=m.prepararVariante(ficha(),p,[item('baston','dos_manos'),item('daga')]);assert.equal(n.configuracion.equipamiento.mano_izq,undefined);});
test('rechaza equipo incompatible, desaparecido o con requisitos incumplidos',()=>{const p={...v(),equipamiento:{pechera:{modo:'catalogo',opciones:['daga']}}};assert.ok(m.validarMonstruo({variantes:[p]},[item('daga')]));const q={...v(),equipamiento:{mano_der:{modo:'catalogo',opciones:['daga']}}};assert.throws(()=>m.prepararVariante(ficha(),q,[{...item('daga'),requisitos_uso:{nivel_minimo:10}}],()=>0,{mano_der:'daga'}));assert.throws(()=>m.prepararVariante(ficha(),q,[]));});
test('variantes ponderadas y habilidades adicionales respetan tipos y unicidad',()=>{const config={variantes:[v('Asesino'),{...v('Mago'),peso:10}]};assert.equal(m.elegirVariante(config,'aleatorio',()=>.8).nombre,'Mago');assert.throws(()=>m.elegirVariante(config,'inexistente'));assert.ok(m.validarMonstruo({variantes:[{...v(),peso:0}]},[]));assert.ok(m.validarMonstruo({variantes:[{...v(),habilidades:['a','a']}]},[{id:'a',nombre:'a',tipo_creacion:'habilidad',stats:{}}]));});
test('la variante hereda o reemplaza la huella sin mutar el catálogo y conserva su valor al serializar',()=>{
 const f=ficha();f.configuracion.huella={ancho:3,alto:2};
 const copia=m.prepararVariante(f,v(),[]);
 assert.equal(copia.configuracion.huella.ancho,3);
 const perfil={...v(),huella:{ancho:1,alto:4}};
 const adaptada=m.prepararVariante(f,perfil,[]);
 assert.equal(JSON.parse(JSON.stringify(adaptada)).configuracion.huella.alto,4);
 assert.equal(f.configuracion.huella.ancho,3);
 assert.throws(()=>m.prepararVariante(f,{...v(),huella:{ancho:2.5,alto:1}},[]),/huella/);
 assert.throws(()=>m.prepararVariante(f,{...v(),huella:{ancho:1,alto:7}},[]),/huella/);
});
test('el retrato y la huella de la variante se guardan en el ejemplar',()=>{
 const f=ficha(),variante={...v('Vigía'),imagen_url:'/arte/vigia.webp',huella:{ancho:3,alto:2}};
 const preparada=m.prepararVariante(f,variante,[]);
 assert.equal(preparada.configuracion.imagen_url,'/arte/vigia.webp');
 assert.equal(preparada.configuracion.imagen_variante,'/arte/vigia.webp');
 assert.equal(preparada.configuracion.huella.ancho,3);
 assert.equal(f.configuracion.imagen_url,undefined);
 assert.throws(()=>m.prepararVariante(f,{...variante,imagen_url:'//dominio.invalid/imagen.png'},[]),/URL/);
});

test('la especie original sortea cada ranura y recalcula los bonos del ejemplar',()=>{
 const original=ficha();
 original.configuracion.equipamiento.mano_der=item('daga');
 original.configuracion.bonos_equipamiento.armadura=22;
 original.stats.armadura=27;
 const tiradas=[.49,.5];
 const a=m.prepararEquipoOriginal(original,{}, {},()=>tiradas.shift());
 assert.deepEqual(Object.keys(a.configuracion.equipamiento),['pechera']);
 assert.equal(a.stats.armadura,25);
 assert.equal(a.configuracion.reserva.length,1);
 const sin=m.prepararEquipoOriginal(original,{pechera:0,mano_der:100},{mano_der:m.SIN_EQUIPO},()=>.2);
 assert.equal(sin.stats.armadura,5);
 const forzada=m.prepararEquipoOriginal(original,{pechera:0,mano_der:0},{mano_der:'daga'},()=>.99);
 assert.equal(forzada.configuracion.equipamiento.mano_der.id,'daga');
 assert.equal(forzada.stats.armadura,7);
 assert.equal(original.stats.armadura,27);
});

test('una variante respeta el porcentaje y la pieza exacta pedida por el GM',()=>{
 const piezas=[item('daga'),item('espada'),item('baston','dos_manos')];
 const combate={...v(),equipamiento:{
  mano_der:{modo:'catalogo',probabilidad:100,opciones:['baston']},
  mano_izq:{modo:'catalogo',probabilidad:0,opciones:['daga','espada']},
 }};
 const normal=m.prepararVariante(ficha(),combate,piezas,()=>0);
 assert.equal(normal.configuracion.equipamiento.mano_der.id,'baston');
 assert.equal(normal.configuracion.equipamiento.mano_izq,undefined);
 const exacta=m.prepararVariante(ficha(),combate,piezas,()=>0,{mano_izq:'espada'});
 assert.equal(exacta.configuracion.equipamiento.mano_izq.id,'espada');
 assert.equal(exacta.configuracion.equipamiento.mano_der,undefined);
 assert.throws(()=>m.prepararVariante(ficha(),combate,piezas,()=>0,{mano_der:'baston',mano_izq:'espada'}),/manos/);
 assert.match(m.validarMonstruo({variantes:[],probabilidades_equipo:{casco:101}},[]),/probabilidad/);
});
