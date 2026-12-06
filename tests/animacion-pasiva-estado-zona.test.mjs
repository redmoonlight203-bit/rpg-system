import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as Edge from '../supabase/functions/equipo-combate/motor.js';
import {cargarDependencia} from './helpers/cargar-ts.mjs';

const {validarDefinicionEstado,estadoVacio}=cargarDependencia('./estados',{});
const {validarZona}=cargarDependencia('./zonas',{});
const onda='yugen-onda-carmesi';
const dado=()=>20;
const pasiva=(evento,animacion)=>({id:'p',nombre:'Pulso',condicion:'siempre',evento,bonos:{},curacion:0,recuperar_ph:0,reducir_fatiga:0,...(animacion?{animacion}:{})});

test('estados y zonas validan la forma de su animación',()=>{
 const base=estadoVacio('aturdimiento_rojo');
 for(const animacion of [undefined,{id:onda},{id:onda,escala:2.5}])assert.equal(validarDefinicionEstado({...base,animacion}),null);
 for(const animacion of [null,{},{id:'Con Espacios'},{id:onda,escala:9}])assert.ok(validarDefinicionEstado({...base,animacion}));
 const zona={id:'niebla',nombre:'Niebla',duracion:2};
 assert.equal(validarZona({...zona,animacion:{id:onda}}),null);
 assert.ok(validarZona({...zona,animacion:{id:onda,escala:0.1}}));
});

test('una pasiva al iniciar el turno reproduce su animación sobre la criatura',()=>{
 const lobo=animacion=>({id:'a',nombre:'Lobo',posicion:{x:1,y:1},stats:{vida:40},configuracion:{tipo_creacion:'personaje',reglas_pasivas:[pasiva('inicio_turno',animacion)]}});
 const enemigo={id:'b',nombre:'Blanco',posicion:{x:7,y:7},stats:{vida:40},configuracion:{tipo_creacion:'personaje'}};
 const iniciar=animacion=>{let n=Edge.agregar(Edge.nuevoCombate(),lobo(animacion),'jugador',()=>20);n=Edge.agregar(n,enemigo,'enemigo',()=>1);return Edge.turnoConReacciones(n,'iniciar',dado);};
 const con=iniciar({id:onda,escala:3});
 assert.equal(con.actual,'a');
 assert.deepEqual(JSON.parse(JSON.stringify(con.evento_visual?.activaciones||[])).filter(a=>a.animacion===onda),[{id:'0',objetivo:'a',animacion:onda,posicion:{x:1,y:1},escala:3}]);
 assert.equal((iniciar().evento_visual?.activaciones||[]).length,0);
});

test('un estado con animación la reproduce sobre quien lo recibe',()=>{
 const estado_def={...estadoVacio('marca_carmesi'),nombre:'Marca carmesí',duracion:{tipo:'turnos',turnos:2},animacion:{id:onda}};
 const marcar={id:'marcar',nombre:'Marcar',efecto:'estado',cantidad:0,caras:4,modificador:0,tipo_dano:'',estado:'Marca carmesí',duracion:0,coste_ph:0,estado_tipo:'narrativo',estado_def,
  tablero:{alcance:10,forma:'individual',tamano:0,afecta:'enemigos'}};
 const lobo={id:'a',nombre:'Lobo',posicion:{x:1,y:1},stats:{vida:40},configuracion:{tipo_creacion:'personaje',habilidades:[{id:'sello',nombre:'Sello',stats:{},efectos:[marcar]}]}};
 const enemigo={id:'b',nombre:'Blanco',posicion:{x:4,y:1},stats:{vida:40},configuracion:{tipo_creacion:'personaje'}};
 let n=Edge.agregar(Edge.nuevoCombate(),lobo,'jugador',()=>20);
 n=Edge.agregar(n,enemigo,'enemigo',()=>1);
 n=Edge.turnoConReacciones(n,'iniciar',dado);
 n=Edge.actuarConReacciones(n,'a','hab:sello:marcar','b',dado);
 assert.ok(n.miembros.find(m=>m.id==='b').estados.some(e=>e.id==='marca_carmesi'),'el estado se aplica');
 assert.ok((n.evento_visual.activaciones||[]).some(a=>a.animacion===onda&&a.posicion.x===4&&a.posicion.y===1));
});
