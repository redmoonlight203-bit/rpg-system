import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cargarDependencia as cargar} from './helpers/cargar-ts.mjs';
const c=cargar('combate'),z=cargar('zonas'),cr=cargar('creacion');

// Zona genérica: nada de esto es «la nube»; la Nebulización solo la configura.
const NIEBLA={id:'niebla',nombre:'Niebla',color:'gris',duracion:2,aliados:{salvacion:3},enemigos:{bono_impacto:-3},max_activas:1,solo_zona:true,
 al_disiparse:{afecta:'enemigos',estado:'ciego',salvacion:{cd:12,atributo:'salvacion'}}};
const base={cantidad:0,caras:4,modificador:0,tipo_dano:'contundente',estado:'',duracion:0,coste_ph:1};
const crear={...base,id:'niebla',nombre:'Niebla',efecto:'estado',estado_tipo:'narrativo',tablero:{alcance:12,forma:'cuadrado',tamano:3,afecta:'todos'},zona:NIEBLA};
const cara={...base,id:'cara',nombre:'Cara',efecto:'estado',estado_tipo:'narrativo',tablero:{alcance:12,forma:'individual',tamano:0,afecta:'enemigos'},zona:{...NIEBLA,id:'cara',solo_zona:false,mantenimiento_ph:2,al_disiparse:undefined}};
const rayo={...base,id:'rayo',nombre:'Rayo',efecto:'dano',cantidad:1,caras:6,requiere_zona:'niebla',tablero:{alcance:12,forma:'individual',tamano:0,afecta:'enemigos'}};
const hab={id:'h',nombre:'Nubes',stats:{},efectos:[crear,cara,rayo]};
function ficha(id,stats={}){return {id,forja_id:null,nombre:id,stats:{vida:30,ph:10,fatiga:10,armadura:10,salvacion:0,bono_impacto:0,movimiento:6,iniciativa:id==='a'?20:0,...stats},configuracion:{tipo_creacion:'personaje',habilidades:id==='a'?[hab]:[]}};}
function campo(){
 let x=c.agregar(c.agregar(c.nuevoCombate(),ficha('a'),'jugador',()=>20),ficha('b'),'enemigo',()=>1);
 x=c.agregar(x,ficha('d'),'jugador',()=>1);
 x.mapa={id:'m',version:1,nombre:'m',columnas:12,filas:8,celdas:{}};
 for(const [id,p] of [['a',{x:0,y:0}],['b',{x:5,y:5}],['d',{x:4,y:4}]])x.miembros.find(m=>m.id===id).posicion=p;
 return c.iniciar(x,()=>10);
}
const de=(x,id)=>x.miembros.find(m=>m.id===id);
const bonoZona=(m,k)=>m.estados.filter(e=>e.origen==='zona').reduce((t,e)=>t+(e.bonos[k]||0),0);

test('validación: la zona necesita clave, duración y alcance; los bonos tienen límites',()=>{
 assert.equal(z.validarZona(NIEBLA),null);
 assert.match(z.validarZona({...NIEBLA,id:'Niebla!'}),/clave/);
 assert.match(z.validarZona({...NIEBLA,duracion:0}),/1 a 20/);
 assert.match(z.validarZona({...NIEBLA,enemigos:{bono_impacto:-20}}),/−10 a \+10/);
 assert.match(z.validarZona({...NIEBLA,aliados:{vuelo:1}}),/desconocido/);
 assert.equal(cr.validarEfectos([crear]),null);
 assert.match(cr.validarEfectos([{...crear,tablero:undefined}]),/alcance en el tablero/);
 assert.match(z.describirZona(NIEBLA,()=>'Ceguera'),/Niebla.*2 turnos.*\+3 Salvación.*−3 Impacto|Niebla.*2 turnos.*\+3 Salvación.*-3 Impacto/);
});

test('crear una zona sin objetivos: se paga, queda en el tablero y da bonos según el bando',()=>{
 const x=campo();
 const y=c.actuar(x,'a','hab:h:niebla','',()=>10,false,{x:5,y:5});
 assert.equal(y.zonas.length,1);assert.equal(de(y,'a').ph,9);
 assert.deepEqual([...y.zonas[0].celdas].sort(),['4,4','4,5','4,6','5,4','5,5','5,6','6,4','6,5','6,6'].sort());
 assert.equal(bonoZona(de(y,'b'),'bono_impacto'),-3,'el enemigo dentro sufre −3 al impacto');
 assert.equal(c.estadisticas(de(y,'b')).bono_impacto,-3);
 assert.equal(bonoZona(de(y,'d'),'salvacion'),3,'el aliado dentro gana +3 salvación');
 assert.equal(bonoZona(de(y,'a'),'salvacion'),0,'fuera de la nube no hay bono');
 assert.equal(c.dimensionesTablero(y).zonas[0].nombre,'Niebla','el tablero recibe la zona');
});

test('salir de la zona quita el bono; volver a entrar lo devuelve',()=>{
 let x=c.actuar(campo(),'a','hab:h:niebla','',()=>10,false,{x:5,y:5});
 while(x.actual!=='d')x=c.siguiente(x,()=>10);
 const fuera=c.desplazar(x,'d',{x:3,y:3});
 assert.equal(bonoZona(de(fuera,'d'),'salvacion'),0);
 const dentro=c.desplazar(fuera,'d',{x:4,y:5});
 assert.equal(bonoZona(de(dentro,'d'),'salvacion'),3);
});

test('dura los turnos del creador y al disiparse ciega a los enemigos que fallan la salvación',()=>{
 let x=c.actuar(campo(),'a','hab:h:niebla','',()=>10,false,{x:5,y:5});
 const turno=()=>{for(let i=0;i<3;i++)x=c.siguiente(x,()=>5);};
 x=c.siguiente(x,()=>5);x=c.siguiente(x,()=>5);x=c.siguiente(x,()=>5); // a termina su 1.er turno (no cuenta) → ... vuelve a a
 assert.equal(x.zonas?.length,1);
 turno();
 assert.equal(x.zonas?.[0]?.restantes,1);
 turno();
 assert.equal(x.zonas,undefined,'se acabó su duración');
 assert.ok(de(x,'b').estados.some(e=>e.id==='ciego'),'el enemigo dentro queda ciego (salvación 5 < 12)');
 assert.ok(!de(x,'d').estados.some(e=>e.id==='ciego'),'el aliado no');
 assert.equal(bonoZona(de(x,'b'),'bono_impacto'),0,'sin zona ya no hay penalización');
});

test('máximo de zonas activas: la nueva sustituye a la más antigua',()=>{
 let x=c.actuar(campo(),'a','hab:h:niebla','',()=>10,false,{x:5,y:5});
 for(let i=0;i<3;i++)x=c.siguiente(x,()=>15);
 x=c.actuar(x,'a','hab:h:niebla','',()=>15,false,{x:2,y:2});
 assert.equal(x.zonas.length,1);assert.ok(x.zonas[0].celdas.includes('2,2'));
});

test('mantenimiento: si el creador no puede pagar, la zona se disipa',()=>{
 let x=c.actuar(campo(),'a','hab:h:cara','b',()=>10,false,{x:5,y:5});
 assert.equal(x.zonas.length,1);
 de(x,'a').ph=3;
 for(let i=0;i<3;i++)x=c.siguiente(x,()=>15);
 for(let i=0;i<3;i++)x=c.siguiente(x,()=>15); // fin del 2.º turno: paga 2 (queda 1)
 assert.equal(de(x,'a').ph,1);assert.equal(x.zonas.length,1);
 for(let i=0;i<3;i++)x=c.siguiente(x,()=>15); // no alcanza
 assert.equal(x.zonas,undefined);
});

test('una acción que requiere la zona solo funciona mientras el creador la mantiene',()=>{
 const x=campo();
 assert.throws(()=>c.actuar(x,'a','hab:h:rayo','b',()=>10),/necesita una zona activa/);
 let y=c.actuar(x,'a','hab:h:niebla','',()=>10,false,{x:5,y:5});
 for(let i=0;i<3;i++)y=c.siguiente(y,()=>15);
 y=c.actuar(y,'a','hab:h:rayo','b',()=>15);
 assert.ok(de(y,'b').vida<30);
});

test('si el creador cae, sus zonas se disipan; finalizar las borra',()=>{
 let x=c.actuar(campo(),'a','hab:h:niebla','',()=>10,false,{x:5,y:5});
 x=c.cambiarSituacion(x,'a','muerto');
 assert.equal(x.zonas,undefined);
 let y=c.actuar(campo(),'a','hab:h:niebla','',()=>10,false,{x:5,y:5});
 y=c.finalizar(y);
 assert.equal(y.zonas,undefined);
 assert.ok(!de(y,'b').estados.some(e=>e.origen==='zona'));
});
