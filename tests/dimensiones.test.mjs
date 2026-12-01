import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../supabase/functions/equipo-combate/motor.js';
import {cargarDependencia} from './helpers/cargar-ts.mjs';
const dim=cargarDependencia('./dimensiones');

const accion=(id,modo,extra={})=>({id,nombre:id,efecto:'estado',cantidad:0,caras:6,modificador:0,tipo_dano:'',estado:'',duracion:0,coste_ph:1,coste_fatiga:0,dimension:{modo},...extra});
const MAPA={id:'kamui',version:1,nombre:'Kamui',columnas:8,filas:8,celdas:{}};
const definicion=(reglas={})=>({id:'kamui',nombre:'Kamui',mapa:MAPA,reglas:{...dim.REGLAS_BASE,entrada:{quien:'cualquiera',arrastrar:true,capacidad:4},...reglas}});
const monstruo={id:'zetsu',forja_id:null,nombre:'Zetsu',stats:{vida:5,armadura:0},configuracion:{tipo_creacion:'personaje'}};
function escena(reglas,{enemigos=[['e',3,1],['lejos',6,6]],contenido}={}){
 let b=c.nuevoCombate();
 b=c.agregar(b,{id:'o',nombre:'Obito',forja_id:null,posicion:{x:1,y:1},stats:{vida:30,ph:20,fatiga:10,armadura:0,movimiento:6,iniciativa:50},configuracion:{tipo_creacion:'personaje',habilidades:[{id:'k',nombre:'Kamui',stats:{},efectos:[
  accion('absorber','absorber',{tablero:{alcance:4,forma:'individual',tamano:0,afecta:'todos'}}),accion('entrar','entrar'),accion('salir','salir'),accion('expulsar','expulsar')]}]}},'jugador',()=>20);
 b=c.agregar(b,{id:'aliado',nombre:'Rin',forja_id:null,personaje_id:'pj-rin',posicion:{x:1,y:2},stats:{vida:30,ph:0,fatiga:3,armadura:0,iniciativa:20},configuracion:{tipo_creacion:'personaje'}},'jugador',()=>10);
 for(const [id,x,y] of enemigos)b=c.agregar(b,{id,nombre:id,forja_id:null,posicion:{x,y},stats:{vida:30,ph:0,fatiga:3,armadura:0,salvacion:0},configuracion:{tipo_creacion:'personaje'}},'enemigo',()=>1);
 b.regla='directo';
 b=c.prepararDimension(b,definicion(reglas),{id:'o',bando:'jugador'},contenido);
 return c.iniciar(b,()=>1);
}
const m=(b,id)=>b.miembros.find(x=>x.id===id);
const turnoDe=(b,id)=>{let x=b;for(let i=0;i<12&&x.actual!==id;i++)x=c.siguiente(x,()=>1);return x;};

test('dimensiones: absorber lleva al objetivo a otro tablero, fuera de alcance de los de fuera',()=>{
 let b=escena();
 assert.equal(b.actual,'o');
 b=c.actuar(b,'o','hab:k:absorber','e',()=>1);
 assert.equal(m(b,'e').en_dimension,'kamui');
 assert.ok(c.posicionesTablero(b).e,'tiene posición dentro');
 assert.ok(c.posicionesTablero(b).e.x<8);
 // Rin, fuera, no puede alcanzarle.
 b=turnoDe(b,'aliado');
 assert.throws(()=>c.actuar(b,'aliado','ataque','e',()=>20),/otra dimensión/);
});

test('dimensiones: «solo aliados» y salvación para resistirse',()=>{
 let b=escena({entrada:{quien:'dueno_y_aliados',arrastrar:true,capacidad:4}});
 assert.throws(()=>c.actuar(b,'o','hab:k:absorber','e',()=>1),/solo admite aliados/);
 b=c.actuar(b,'o','hab:k:absorber','aliado',()=>1);
 assert.equal(m(b,'aliado').en_dimension,'kamui');
 let s=escena({entrada:{quien:'cualquiera',arrastrar:true,capacidad:4,salvacion:{cd:10,atributo:'salvacion'}}});
 s=c.actuar(s,'o','hab:k:absorber','e',()=>20);
 assert.equal(m(s,'e').en_dimension,undefined,'supera la salvación');
 assert.equal(m(s,'o').accion_usada,true,'el intento gasta la acción');
});

test('dimensiones: el dueño entra, sale y vuelve a su casilla; expulsar devuelve a todos',()=>{
 let b=escena();
 b=c.actuar(b,'o','hab:k:absorber','e',()=>1);
 b=turnoDe(c.siguiente(b,()=>1),'o');
 b=c.actuar(b,'o','hab:k:entrar','o',()=>1);
 assert.equal(m(b,'o').en_dimension,'kamui');
 b=turnoDe(c.siguiente(b,()=>1),'o');
 b=c.actuar(b,'o','hab:k:expulsar','o',()=>1);
 assert.equal(m(b,'e').en_dimension,undefined);
 assert.deepEqual(c.posicionesTablero(b).e,{x:3,y:1},'vuelve a donde estaba');
 b=turnoDe(c.siguiente(b,()=>1),'o');
 b=c.actuar(b,'o','hab:k:salir','o',()=>1);
 assert.equal(m(b,'o').en_dimension,undefined);
 assert.deepEqual(c.posicionesTablero(b).o,{x:1,y:1});
});

test('dimensiones: oxígeno y curación al final del turno de quien está dentro',()=>{
 let b=escena({oxigeno:{turnos:1,dano:4,afecta:'no_dueno'},curacion:{cantidad:3,a:'dueno'}});
 b=c.actuar(b,'o','hab:k:absorber','e',()=>1);
 b=turnoDe(c.siguiente(b,()=>1),'e');
 b=c.siguiente(b,()=>1);// fin del turno de e: le queda 0
 assert.equal(m(b,'e').vida,30);
 b=turnoDe(b,'e');b=c.siguiente(b,()=>1);
 assert.equal(m(b,'e').vida,26,'sin oxígeno recibe daño');
 // El dueño dentro y herido se cura.
 let x=escena({curacion:{cantidad:3,a:'dueno'}});
 m(x,'o').vida=20;
 x=c.actuar(x,'o','hab:k:entrar','o',()=>1);
 x=c.siguiente(x,()=>1);
 assert.equal(m(x,'o').vida,23);
});

test('dimensiones: por tiempo expulsa a todos al acabar los turnos del dueño',()=>{
 let b=escena({salida:{tipo:'tiempo',turnos:1}});
 b=c.actuar(b,'o','hab:k:absorber','e',()=>1);
 assert.equal(b.dimensiones[0].turnos_restantes,1);
 b=c.siguiente(b,()=>1);
 assert.equal(m(b,'e').en_dimension,undefined);
});

test('dimensiones: la esfera queda fuera y al destruirla todos vuelven',()=>{
 let b=escena({salida:{tipo:'esfera',vida_esfera:5,armadura_esfera:0}});
 b=c.actuar(b,'o','hab:k:absorber','e',()=>1);
 const esfera=b.miembros.find(x=>x.esfera_de==='kamui');
 assert.ok(esfera,'hay esfera');assert.ok(c.posicionesTablero(b)[esfera.id]);
 m(b,esfera.id).vida=0;
 b=turnoDe(c.siguiente(b,()=>1),'aliado');
 assert.equal(m(b,'e').en_dimension,undefined,'la esfera rota libera');
 assert.equal(b.miembros.some(x=>x.esfera_de),false);
});

test('dimensiones: si el dueño cae, todos vuelven',()=>{
 let b=escena();
 b=c.actuar(b,'o','hab:k:absorber','e',()=>1);
 m(b,'o').vida=0;
 b=c.siguiente(b,()=>1);
 assert.equal(m(b,'e').en_dimension,undefined);
});

test('dimensiones: con cautivos y sin enemigos fuera, el combate termina y el cautivo se conserva',()=>{
 let b=escena(undefined,{enemigos:[['e',3,1]]});
 b=c.actuar(b,'o','hab:k:absorber','e',()=>1);
 assert.equal(b.fase,'finalizado');
 assert.equal(b.cierre.ganador,'jugador');
 const contenido=c.contenidoDimension(b,'kamui');
 assert.equal(contenido.prisioneros.length,1);assert.equal(contenido.prisioneros[0].nombre,'e');
 // Siguiente combate: el cautivo sigue dentro.
 const otra=escena(undefined,{enemigos:[['f',4,4]],contenido});
 assert.equal(m(otra,'e').en_dimension,'kamui');
 assert.ok(c.posicionesTablero(otra).e);
});

test('dimensiones: con oxígeno no se conserva a nadie y el combate sigue mientras haya enemigos dentro',()=>{
 let b=escena({oxigeno:{turnos:3,dano:5,afecta:'no_dueno'}},{enemigos:[['e',3,1]]});
 b=c.actuar(b,'o','hab:k:absorber','e',()=>1);
 assert.equal(b.fase,'en_curso');
});

test('dimensiones: generan monstruos cada N rondas y desaparecen al vaciarse',()=>{
 let b=escena({monstruos:{fichas:[monstruo],cada_rondas:1,maximo:2,desaparecen:true}},{enemigos:[['e',3,1],['f',5,5]]});
 b=c.actuar(b,'o','hab:k:absorber','e',()=>1);
 for(let i=0;i<8;i++)b=c.siguiente(b,()=>1);
 const generados=b.miembros.filter(x=>x.generado_dimension==='kamui');
 assert.ok(generados.length>=1&&generados.length<=2,String(generados.length));
 assert.ok(generados.every(g=>g.en_dimension==='kamui'));
 b=turnoDe(b,'o');b=c.actuar(b,'o','hab:k:expulsar','o',()=>1);
 assert.equal(b.miembros.some(x=>x.generado_dimension),false);
});

test('dimensiones: validaciones de reglas y cambios del jugador',()=>{
 assert.match(dim.validarReglasDimension({...dim.REGLAS_BASE,salida:{tipo:'tiempo'}}),/duración/);
 assert.equal(dim.validarReglasDimension(dim.REGLAS_BASE),undefined);
 const antes={mapa:MAPA,reglas:{...dim.REGLAS_BASE,curacion:{cantidad:5,a:'aliados'}}};
 assert.match(dim.validarCambioJugador(antes,{...antes,mapa:{...MAPA,celdas:{'1,1':'muro'}}},{mapa:false,reglas:false}),/mapa/);
 assert.equal(dim.validarCambioJugador(antes,{...antes,mapa:{...MAPA,celdas:{'1,1':'muro'}}},{mapa:true,reglas:false}),undefined);
 assert.match(dim.validarCambioJugador(antes,{...antes,reglas:{...antes.reglas,curacion:{cantidad:9,a:'aliados'}}},{mapa:true,reglas:true,limites:{curacion_max:6}}),/superar 6/);
 assert.equal(dim.validarCambioJugador(antes,{...antes,reglas:{...antes.reglas,curacion:{cantidad:6,a:'aliados'}}},{mapa:true,reglas:true,limites:{curacion_max:6}}),undefined);
 assert.match(dim.validarCambioJugador(antes,{...antes,reglas:{...antes.reglas,entrada:{...antes.reglas.entrada,capacidad:40}}},{mapa:true,reglas:true}),/GM/);
 assert.equal(dim.esPersistente(dim.REGLAS_BASE),true);
 assert.equal(dim.esPersistente({...dim.REGLAS_BASE,oxigeno:{turnos:2,dano:1,afecta:'todos'}}),false);
});
