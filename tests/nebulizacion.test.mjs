import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cargarDependencia as cargar} from './helpers/cargar-ts.mjs';
const c=cargar('combate'),cr=cargar('creacion'),inv=cargar('invocaciones');
const datos=JSON.parse(readFileSync(new URL('../supabase/seeds/nebulizacion.json',import.meta.url),'utf8'));
const efectos=datos.formas.configuracion_dados;
const habilidad={id:datos.formas.id,forja_id:datos.formas.id,nombre:datos.formas.nombre,stats:{},efectos};
const accion=nombre=>`hab:${datos.formas.id}:${efectos.find(e=>e.nombre===nombre).id}`;
const de=(x,id)=>x.miembros.find(m=>m.id===id);

function campo(){
 const nucleo={id:'nucleo',forja_id:datos.nucleo.id,nombre:'Núcleo nublear',stats:{...datos.nucleo.stats,iniciativa:20},configuracion:{tipo_creacion:'personaje',habilidades:[habilidad]}};
 const rival={id:'rival',forja_id:null,nombre:'Rival',stats:{vida:60,ph:0,fatiga:5,armadura:8,salvacion:0,bono_impacto:3,movimiento:5,iniciativa:0},configuracion:{tipo_creacion:'personaje'}};
 let x=c.agregar(c.agregar(c.nuevoCombate(),nucleo,'jugador',()=>20),rival,'enemigo',()=>1);
 x.mapa={id:'m',version:1,nombre:'m',columnas:12,filas:8,celdas:{}};
 de(x,'nucleo').posicion={x:2,y:3};de(x,'rival').posicion={x:5,y:3};
 return c.iniciar(x,()=>10);
}
/** Termina la ronda y vuelve al turno del núcleo. */
const ronda=(x,rng=()=>10)=>{x=c.siguiente(x,rng);while(x.actual!=='nucleo')x=c.siguiente(x,rng);return x;};

test('los datos de la Nebulización pasan la validación del Yunque',()=>{
 assert.equal(cr.validarEfectos(efectos),null);
 assert.equal(inv.validarConfiguracionInvocacion?inv.validarConfiguracionInvocacion(datos.nebulizacion.configuracion_invocacion):null,null);
 assert.equal(efectos.length,17);
 for(const e of efectos.filter(e=>e.zona))assert.ok(e.tablero,`${e.nombre} tiene alcance`);
});

test('banco de nubes bajas: −2 al impacto del rival dentro y ceguera al disiparse si falla',()=>{
 let x=c.actuar(campo(),'nucleo',accion('Estratos · banco de nubes'),'',()=>10,false,{x:5,y:3});
 assert.equal(de(x,'nucleo').ph,7);
 assert.equal(c.estadisticas(de(x,'rival')).bono_impacto,1,'3 − 2');
 for(let i=0;i<3;i++)x=ronda(x,()=>4);
 x=c.siguiente(x,()=>4); // fin del turno: se acaba la duración
 assert.equal(x.zonas,undefined);
 assert.ok(de(x,'rival').estados.some(e=>e.id==='ciego'));
});

test('cumulonimbus: nace con 1 carga, se carga con la acción adicional y paga mantenimiento',()=>{
 let x=campo();
 assert.throws(()=>c.actuar(x,'nucleo',accion('Tormenta · rayo'),'rival',()=>10),/necesita una zona activa/);
 x=c.actuar(x,'nucleo',accion('Formar cumulonimbus'),'',()=>10,false,{x:5,y:3});
 assert.equal(de(x,'nucleo').ph,5);assert.equal(de(x,'nucleo').recursos_especiales.carga_tormenta,1);
 x=c.actuar(x,'nucleo',accion('Cargar tormenta'),'nucleo',()=>10);
 assert.equal(de(x,'nucleo').ph,4);assert.equal(de(x,'nucleo').recursos_especiales.carga_tormenta,2);
 x=ronda(x); // fin del turno 1 (no paga) y vuelve
 assert.equal(de(x,'nucleo').ph,4);
 assert.throws(()=>c.actuar(x,'nucleo',accion('Tormenta · rayo'),'rival',()=>10),/saldo insuficiente/,'3 cargas para el rayo');
 x=c.actuar(x,'nucleo',accion('Cargar tormenta'),'nucleo',()=>10);
 assert.equal(de(x,'nucleo').recursos_especiales.carga_tormenta,3);
 const vida=de(x,'rival').vida;
 x=c.actuar(x,'nucleo',accion('Tormenta · rayo'),'rival',()=>15);
 assert.equal(de(x,'nucleo').recursos_especiales.carga_tormenta,0);
 assert.ok(de(x,'rival').vida<vida,'el rayo impacta');
 x=c.siguiente(x,()=>10);
 assert.equal(de(x,'nucleo').ph,2,'mantener la tormenta cuesta 1 PH por turno');
 const visibles=c.recursosVisibles(de(x,'nucleo'));
 assert.equal(JSON.stringify(visibles.map(r=>[r.nombre,r.saldo,r.tope])),JSON.stringify([['Carga de tormenta',0,3]]));
});

test('las cargas no superan el tope de 3',()=>{
 let x=c.actuar(campo(),'nucleo',accion('Formar cumulonimbus'),'',()=>10,false,{x:5,y:3});
 de(x,'nucleo').recursos_especiales.carga_tormenta=3;
 x=c.actuar(x,'nucleo',accion('Cargar tormenta'),'nucleo',()=>10);
 assert.equal(de(x,'nucleo').recursos_especiales.carga_tormenta,3);
});

test('densidad: potencia un ataque de nube pagando PH extra',()=>{
 const x=campo();
 const ariete=c.acciones(de(x,'nucleo')).find(a=>a.id===accion('Cúmulos · ariete'));
 assert.ok(ariete.potenciadores?.some(p=>p.nombre==='Densidad d8'),'la barra ofrece la densidad');
 const y=c.actuar(x,'nucleo',accion('Cúmulos · ariete'),'rival',()=>15,false,undefined,[{rasgo:'densidad_nublear',potenciador:'densidad_d8'}]);
 assert.equal(de(y,'nucleo').ph,8-1-3);
 assert.match(y.registro.join('\n'),/Densidad d8|1d8/);
});

test('altoestratos: daña el área y deja nubes medias (−3) sobre el rival',()=>{
 const x=c.actuar(campo(),'nucleo',accion('Altoestratos · velo grueso'),'',()=>10,false,{x:5,y:3});
 assert.ok(de(x,'rival').vida<60);
 assert.equal(c.estadisticas(de(x,'rival')).bono_impacto,0);
 assert.equal(c.dimensionesTablero(x).zonas[0].nombre,'Nubes medias');
});

test('si el núcleo cae, sus nubes se disipan',()=>{
 let x=c.actuar(campo(),'nucleo',accion('Cirroestratos · velo helado'),'',()=>10,false,{x:5,y:3});
 assert.equal(c.estadisticas(de(x,'rival')).bono_impacto,-1);
 x=c.cambiarSituacion(x,'nucleo','muerto');
 assert.equal(x.zonas,undefined);
 assert.equal(c.estadisticas(de(x,'rival')).bono_impacto,3);
});
