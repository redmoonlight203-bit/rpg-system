import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cargarDependencia as cargar} from './helpers/cargar-ts.mjs';
import {matriarca,criatura,tsukikage,florNegra,bioelectricidad} from './helpers/matriarca.mjs';
const c=cargar('combate'),cr=cargar('creacion'),mf=cargar('manifestacion');
const de=(x,id)=>x.miembros.find(m=>m.id===id);
const manif=x=>x.miembros.find(m=>m.manifestacion&&!m.manifestacion.unida);
const d=v=>Object.assign(()=>v,{});
const conReacciones=(v,si=true)=>Object.assign(()=>v,{consultarReaccion:()=>si});

/** Tablero 16×10 con la matriarca en (2,2) y quien se pida; empieza en su turno. */
function campo(otros=[['e',{x:8,y:2}]],extra={}){
 let x=c.agregar(c.nuevoCombate(),matriarca(extra),'jugador',()=>20);
 for(const [id,p,bando='enemigo',stats={}] of otros){x=c.agregar(x,criatura(id,stats),bando,()=>1);x.miembros.find(m=>m.id===id).posicion=p;}
 x.mapa={id:'m',version:1,nombre:'m',columnas:16,filas:10,celdas:{}};
 x.miembros.find(m=>m.id==='kuro').posicion={x:2,y:2};
 return c.iniciar(x,()=>10);
}
const separar=(x,centro={x:5,y:2})=>c.actuar(x,'kuro','equipo:mano_der:separar','',d(10),false,centro);
/** Pasa turnos hasta que le toque a `id`. */
function hasta(x,id,rng=d(10)){for(let i=0;i<20&&x.actual!==id;i++)x=c.siguiente(x,rng);assert.equal(x.actual,id);return x;}

test('validación: los datos de la ficha son válidos y los errores se explican',()=>{
 assert.equal(cr.validarEfectos(tsukikage.efectos),null);
 assert.equal(cr.validarEfectos(florNegra.efectos),null);
 assert.equal(cr.validarEfectos(bioelectricidad.efectos),null);
 assert.match(mf.validarManifestacion({...tsukikage.efectos[0].manifestacion,movimiento:99}),/0 a 30/);
 assert.match(mf.validarAccionRemota({reunir:'antes',intercambiar:true}),/a la vez/);
 assert.match(mf.validarCadena({alcance_rebote:4,max_por_objetivo:9,afecta:'enemigos'}),/1 a 5/);
 assert.match(cr.validarEfectos([{...bioelectricidad.efectos[3],rafaga:true,cantidad:3}]),/cadena/);
 assert.ok(mf.describirManifestacion(tsukikage.efectos[0].manifestacion).includes('conserva'));
});

test('T01/T02 separar: una sola manifestación con iniciativa propia; el portador conserva los bonos y paga sus técnicas',()=>{
 const x0=campo();
 const armadura=c.estadisticas(de(x0,'kuro')).armadura;
 assert.ok(c.acciones(de(x0,'kuro')).some(a=>a.id==='equipo:mano_der:proyeccion'),'unido: Proyección lunar disponible');
 const x=separar(x0);
 const m=manif(x);
 assert.ok(m,'aparece la manifestación');
 assert.equal(x.miembros.filter(v=>v.manifestacion).length,1);
 assert.deepEqual({...m.posicion},{x:5,y:2});
 assert.equal(de(x,'kuro').separado.manifestacion,m.id);
 assert.equal(c.estadisticas(de(x,'kuro')).armadura,armadura,'los bonos del arma se conservan');
 const acc=c.acciones(de(x,'kuro'));
 assert.ok(!acc.some(a=>a.id==='equipo:mano_der:proyeccion'),'separado: sin Proyección lunar');
 assert.equal(acc.find(a=>a.id==='ataque')?.nombre,'Palma de Seda','separado: el desarmado vuelve a estar disponible');
 assert.ok(!acc.some(a=>a.id==='equipo:mano_der:separar'),'no puede separarse dos veces');
 assert.ok(acc.some(a=>a.id==='equipo:mano_der:reencuentro'),'reunir solo existe separado');
 assert.deepEqual([...c.acciones(m).map(a=>a.id)].sort(),['hab:tsukikage:lluvia'],'la manifestación solo tiene sus técnicas');
 assert.equal(c.reaccionesDe(x,m).map(r=>r.nombre).join(),'Refugio de seda');
 // Lluvia de pétalos en el turno de la manifestación: paga la matriarca.
 let y=c.siguiente(x,d(10));
 y=hasta(y,m.id);
 const antes=de(y,'kuro').ph,phPropios=manif(y).ph;
 y.miembros.find(v=>v.id==='e').posicion={x:6,y:3};
 y=c.actuar(y,m.id,'hab:tsukikage:lluvia','',d(10),false,manif(y).posicion);
 assert.equal(de(y,'kuro').ph,antes-2,'PH de la matriarca');
 assert.equal(manif(y).ph,phPropios,'el PH propio no paga');
 assert.ok(de(y,'e').vida<40);
});

test('T03/T04/T06 Danza: atraviesa y daña una vez por objetivo y turno; al cruzar a la matriarca se une y se detiene',()=>{
 let x=separar(campo([['e',{x:7,y:2}],['f',{x:9,y:5}]]));
 const id=manif(x).id;
 x=hasta(x,id);
 const v0=de(x,'e').vida;
 x=c.desplazar(x,id,{x:9,y:2},d(5));
 assert.equal(de(x,'e').vida,v0-5,'1d20 al atravesar');
 x=c.desplazar(x,id,{x:5,y:2},d(5));
 assert.equal(de(x,'e').vida,v0-5,'mismo turno: no repite');
 // Termina en una casilla ocupada: avanza a la siguiente libre en la dirección del avance.
 x=c.desplazar(x,id,{x:7,y:2},d(5));
 assert.deepEqual({...manif(x).posicion},{x:8,y:2});
 x=hasta(c.siguiente(x,d(10)),id);
 x=c.desplazar(x,id,{x:6,y:2},d(5));
 assert.equal(de(x,'e').vida,v0-10,'turno siguiente: vuelve a dañar');
 // Cruza a la matriarca: se une y no sigue.
 x=c.desplazar(x,id,{x:1,y:2},d(5));
 assert.equal(manif(x),undefined,'se une');
 assert.equal(de(x,'kuro').separado,undefined);
 assert.deepEqual({...de(x,'kuro').posicion},{x:2,y:2},'la matriarca conserva su casilla');
 assert.ok(de(x,'kuro').estados.some(s=>s.tipo==='abrazo_lunar'),'Abrazo lunar');
 assert.ok(de(x,'kuro').vida===60,'nunca se daña a la portadora');
});

test('T07/T08/T09 Abrazo lunar: una carga por unión, se gasta con el siguiente ataque y no se recarga sola',()=>{
 let x=separar(campo([['e',{x:3,y:2}]]));
 x=hasta(c.siguiente(x,d(10)),'kuro');
 x=c.desplazar(x,'kuro',manif(x).posicion,d(10));
 assert.equal(manif(x),undefined,'entrar en su casilla los une');
 assert.equal(de(x,'kuro').estados.filter(s=>s.tipo==='abrazo_lunar').length,1);
 x=hasta(c.siguiente(x,d(10)),'e');
 const v=de(x,'kuro').vida;
 de(x,'e').posicion={x:4,y:2};
 x=c.actuar(x,'e','ataque','kuro',d(20));
 assert.equal(de(x,'kuro').vida,v,'el ataque se anula');
 assert.ok(!de(x,'kuro').estados.some(s=>s.tipo==='abrazo_lunar'),'la carga se consume');
 x=hasta(c.siguiente(x,d(10)),'e');
 x=c.actuar(x,'e','ataque','kuro',d(20));
 assert.ok(de(x,'kuro').vida<v,'sin nueva unión no hay protección');
});

test('T10 retorno: atacar a la manifestación la devuelve, el ataque se pierde y se activa Abrazo lunar',()=>{
 let x=separar(campo([['e',{x:6,y:2}]]));
 x=hasta(x,'e');
 const m=manif(x);
 x=c.actuar(x,'e','ataque',m.id,d(20));
 assert.equal(manif(x),undefined);
 assert.equal(x.miembros.some(v=>v.id===m.id),false,'la ficha deja el tablero');
 assert.ok(de(x,'kuro').estados.some(s=>s.tipo==='abrazo_lunar'));
});

test('T11 Reencuentro: teletransporte, daño alrededor, pierde el turno quien falla y una sola unión',()=>{
 let x=separar(campo([['e',{x:6,y:3}],['f',{x:12,y:8}]]),{x:6,y:2});
 x=hasta(c.siguiente(x,d(10)),'kuro');
 const ph=de(x,'kuro').ph;
 x=c.actuar(x,'kuro','equipo:mano_der:reencuentro','',d(5));
 assert.deepEqual({...de(x,'kuro').posicion},{x:6,y:2},'ocupa la casilla del paraguas');
 assert.equal(manif(x),undefined);
 assert.equal(de(x,'kuro').ph,ph-1);
 assert.equal(de(x,'e').vida,40-10,'2d12 a quien está alrededor');
 assert.equal(de(x,'f').vida,40,'lejos no le afecta');
 assert.ok(de(x,'e').estados.some(s=>s.tipo==='aturdido'),'falla la salvación: pierde su turno');
 assert.equal(x.registro.filter(l=>/· Abrazo lunar/.test(l)).length,1,'una sola unión');
});

test('T13 Reflejo lunar: intercambia posiciones sin unir; el ataque redirigido devuelve el paraguas',()=>{
 let x=separar(campo([['e',{x:3,y:2}]]),{x:6,y:4});
 x=hasta(x,'e');
 x=c.actuar(x,'e','ataque','kuro',conReacciones(20));
 assert.deepEqual({...de(x,'kuro').posicion},{x:6,y:4},'la matriarca pasa a la casilla del paraguas');
 assert.equal(de(x,'kuro').vida,60,'el ataque se redirige');
 assert.equal(manif(x),undefined,'el paraguas atacado vuelve');
 assert.ok(de(x,'kuro').estados.some(s=>s.tipo==='abrazo_lunar'),'la unión resultante sí activa Abrazo lunar');
});

test('T14 Eclipse: corredor entre ambos, mitad con salvación, un uso por combate y una sola unión al final',()=>{
 let x=separar(campo([['e',{x:4,y:3}],['f',{x:4,y:8}]]),{x:7,y:2});
 x=hasta(c.siguiente(x,d(10)),'kuro');
 x=c.actuar(x,'kuro','equipo:mano_der:eclipse','',d(12));
 assert.equal(de(x,'e').vida,40-30,'5d20 a la mitad tras superar la salvación');
 assert.ok(!de(x,'e').estados.some(s=>s.tipo==='aturdido'),'superar la salvación evita perder el turno');
 assert.equal(de(x,'f').vida,40,'fuera del corredor');
 assert.deepEqual({...de(x,'kuro').posicion},{x:7,y:2},'termina junto al paraguas');
 assert.equal(manif(x),undefined);
 assert.equal(x.registro.filter(l=>/· Abrazo lunar/.test(l)).length,1);
 x=hasta(c.siguiente(x,d(10)),'kuro');
 x=separar(x,{x:9,y:2});
 x=hasta(c.siguiente(x,d(10)),'kuro');
 assert.equal(c.acciones(de(x,'kuro')).find(a=>a.id==='equipo:mano_der:eclipse').bloqueada,'Sin usos en este encuentro.');
 assert.throws(()=>c.actuar(x,'kuro','equipo:mano_der:eclipse','',d(12)),/Sin usos/);
});

test('Refugio de seda: la manifestación intercepta el ataque a un aliado cercano y vuelve',()=>{
 let x=separar(campo([['e',{x:9,y:3}],['a',{x:9,y:2},'jugador']]),{x:7,y:2});
 x=hasta(x,'e');
 const ph=de(x,'kuro').ph;
 x=c.actuar(x,'e','ataque','a',conReacciones(20));
 assert.equal(de(x,'a').vida,40,'el aliado no recibe el golpe');
 assert.equal(manif(x),undefined,'el paraguas vuelve');
 assert.equal(de(x,'kuro').ph,ph-2,'2 PH de la matriarca');
});

test('equipamiento: no se puede cambiar la pieza separada',()=>{
 const x=hasta(c.siguiente(separar(campo()),d(10)),'kuro');
 assert.throws(()=>c.cambiarEquipo(x,'kuro',{pechera:'flor_negra'}),/separado/);
});

test('el combate termina sin manifestaciones ni cables',()=>{
 const x=c.finalizar(separar(campo()));
 assert.equal(x.miembros.some(m=>m.manifestacion),false);
 assert.equal(de(x,'kuro').separado,undefined);
});

test('lanzamiento al separarse: daña en línea recta con salvación a la mitad, aparece al final y no cuenta como atravesado',()=>{
 const lanzar={cantidad:2,caras:8,tipo_dano:'cortante',afecta:'enemigos',salvacion:{cd:12,atributo:'salvacion'}};
 assert.equal(mf.validarManifestacion({...tsukikage.efectos[0].manifestacion,lanzamiento:lanzar}),null);
 assert.match(mf.describirManifestacion({...tsukikage.efectos[0].manifestacion,lanzamiento:lanzar}),/sale disparado/);
 assert.match(mf.validarManifestacion({...tsukikage.efectos[0].manifestacion,lanzamiento:{...lanzar,afecta:'nadie'}}),/Lanzamiento/);
 const conLanzamiento=x=>{const k=x.miembros.find(m=>m.id==='kuro');const t=k.configuracion.equipamiento.mano_der;
  t.efectos=t.efectos.map(e=>e.id==='separar'?{...e,manifestacion:{...e.manifestacion,lanzamiento:lanzar}}:e);return x;};
 // Dos enemigos en la línea y un aliado: falla la salvación (dados en 5) → daño completo; el aliado no recibe nada.
 let x=conLanzamiento(campo([['e',{x:4,y:2}],['f',{x:6,y:2}],['a',{x:5,y:2},'jugador'],['lejos',{x:4,y:6}]]));
 x=c.actuar(x,'kuro','equipo:mano_der:separar','',d(5),false,{x:7,y:2});
 assert.deepEqual({...manif(x).posicion},{x:7,y:2},'aparece al final');
 assert.equal(de(x,'e').vida,30,'2d8 completo');
 assert.equal(de(x,'f').vida,30);
 assert.equal(de(x,'a').vida,40,'solo enemigos');
 assert.equal(de(x,'lejos').vida,40,'fuera de la línea');
 // Salvación superada (dados en 15): la mitad.
 let y=conLanzamiento(campo([['e',{x:4,y:2}]]));
 y=c.actuar(y,'kuro','equipo:mano_der:separar','',d(15),false,{x:6,y:2});
 assert.equal(de(y,'e').vida,40-15,'mitad de 2d8 (30 → 15)');
 // Destino ocupado: sigue hasta la siguiente libre.
 let z=conLanzamiento(campo([['e',{x:5,y:2}]]));
 z=c.actuar(z,'kuro','equipo:mano_der:separar','',d(5),false,{x:5,y:2});
 assert.deepEqual({...manif(z).posicion},{x:6,y:2});
 assert.equal(de(z,'e').vida,30);
 // No cuenta como atravesado: en su primer turno la Danza vuelve a dañarlo.
 const id=manif(z).id;
 z=hasta(z,id);
 z=c.desplazar(z,id,{x:4,y:2},d(5));
 assert.equal(de(z,'e').vida,25,'1d20 de la Danza además del lanzamiento');
});

test('la animación de la acción de separar recorre la trayectoria e impacta en cada golpeado',()=>{
 const {planificarVFX}=cargar('vfx');
 const paso=(id,disparador)=>({id,recurso:disparador==='trayecto'?'foundry-divine-beam':'foundry-hit-spark',disparador,inicio:0,duracion:800,escala:1,giro:0});
 const conAnimacion=(x,vfx)=>{const t=x.miembros.find(m=>m.id==='kuro').configuracion.equipamiento.mano_der;
  t.efectos=t.efectos.map(e=>e.id==='separar'?{...e,vfx,manifestacion:{...e.manifestacion,lanzamiento:{cantidad:1,caras:6,afecta:'enemigos'}}}:e);return x;};
 // Secuencia del editor de animación: trayecto + un impacto por objetivo.
 let x=conAnimacion(campo([['e',{x:4,y:2}],['f',{x:6,y:2}]]),{secuencia:{version:1,clips:[paso('vuelo','trayecto'),paso('golpe','impacto')]}});
 x=c.actuar(x,'kuro','equipo:mano_der:separar','',d(5),false,{x:8,y:2});
 const ev=x.evento_visual;
 assert.ok(ev.vfx?.secuencia,'la animación de la acción viaja en el evento');
 assert.equal(ev.geometria_vfx.impactos.length,2,'un impacto por enemigo golpeado');
 assert.deepEqual({...ev.hasta},{x:8,y:2});
 const clips=planificarVFX(JSON.parse(JSON.stringify(ev)));
 assert.equal(clips.filter(c=>c.id.startsWith('golpe')).length,2);
 assert.equal(clips.filter(c=>c.id.startsWith('vuelo')).length,1);
 assert.ok(ev.movimientos.some(m=>m.id===manif(x).id&&m.tipo==='dash'&&m.desde.x===2&&m.hasta.x===8),'el paraguas sale volando desde la matriarca');
 // Animación clásica (lanzamiento, recorrido, impacto) sin secuencia: también se reproduce.
 let y=conAnimacion(campo([['e',{x:4,y:2}]]),{recorrido:'foundry-divine-beam',impacto:'foundry-hit-spark'});
 y=c.actuar(y,'kuro','equipo:mano_der:separar','',d(5),false,{x:6,y:2});
 assert.ok(planificarVFX(JSON.parse(JSON.stringify(y.evento_visual))).length>=2);
});
