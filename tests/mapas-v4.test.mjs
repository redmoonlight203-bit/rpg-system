import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cargarDependencia} from './helpers/cargar-ts.mjs';
const v4=cargarDependencia('./mapas-v4');
const {validarMapa}=cargarDependencia('./mapas-topologia');
const {leerArchivoMapa}=cargarDependencia('./mapas-archivo');
const lados=[8,12,16,20,24];
const base=(w,h)=>({id:'mapa',version:1,nombre:'Prueba',columnas:w,filas:h,celdas:{}});
const biomas=['pradera','mazmorra','ciudad','vacio','cielo','caverna'];

test('v4: 300 semillas por bioma: deterministas, conectadas, válidas y portables',()=>{
 for(const bioma of biomas)for(let i=0;i<300;i++){
  const w=lados[i%5],h=lados[(i*3+1)%5],op={semilla:`s${i}`,bioma,densidad:(i%11)/10};
  const a=v4.generarMapaV4(base(w,h),op);
  assert.equal(JSON.stringify(a),JSON.stringify(v4.generarMapaV4(base(w,h),op)),`${bioma}:${i} determinista`);
  assert.equal(validarMapa(a).length,0,`${bioma}:${i} conectado`);
  assert.equal(v4.validarEscenaV4(a.procedural.escena,w,h),undefined,`${bioma}:${i} escena`);
  assert.doesNotThrow(()=>leerArchivoMapa(JSON.stringify(a)),`${bioma}:${i} archivo`);
  const libres=w*h-Object.values(a.celdas).filter(t=>t==='muro').length;
  assert.ok(libres>=Math.min(12,w*h/6),`${bioma}:${i} tiene espacio para combatir (${libres})`);
 }
});

test('v4: la semilla cambia la estructura del mapa',()=>{
 for(const bioma of ['pradera','mazmorra','ciudad','vacio']){
  const formas=new Set();
  for(let i=0;i<60;i++)formas.add(JSON.stringify(v4.generarMapaV4(base(16,16),{semilla:`v${i}`,bioma,densidad:.5}).celdas));
  assert.ok(formas.size>50,`${bioma}: ${formas.size} formas distintas`);
 }
});

test('v4: cada bioma usa sus propios elementos',()=>{
 const m=b=>v4.generarMapaV4(base(20,20),{semilla:'x1',bioma:b,densidad:.7}).procedural.escena;
 assert.ok(m('ciudad').piezas.some(p=>p.pieza==='tejado'),'ciudad con tejados');
 assert.ok(Object.values(m('ciudad').suelos).includes('madera')||m('ciudad').sueloBase==='adoquin');
 assert.ok(Object.values(m('mazmorra').suelos).includes('losa'));
 assert.ok(m('pradera').piezas.some(p=>p.pieza==='arbol'||p.pieza==='pino'));
 assert.ok(Object.values(m('vacio').suelos).includes('bloque'));
 assert.equal(m('cielo').piezas.length,0);
});

test('v4: regiones y ciudades nuevas son reproducibles y conservan sus rasgos al importar',()=>{
 const dimensiones=[[8,8],[8,24],[24,8],[12,20],[20,12],[24,24]];
 const rasgos={
  nieve:['hielo'],
  desierto:['agua_profunda','tierra'],
  mar:['agua','agua_profunda','muelle'],
  infierno:['lava','basalto'],
  ciudad_nevada:['nieve','adoquin','madera'],
  ciudad_desertica:['arena','arenisca','mosaico'],
  puerto:['agua','muelle','adoquin'],
  ciudad_subterranea:['roca','losa','mosaico'],
  ciudad_infernal:['lava','basalto','mosaico'],
 };
 for(const [bioma,suelos] of Object.entries(rasgos)){
  const mapas=new Set();
  for(let i=0;i<24;i++){
   const [w,h]=dimensiones[i%dimensiones.length],op={semilla:`region-${i}`,bioma,densidad:(i%5)/4};
   const m=v4.generarMapaV4(base(w,h),op),e=m.procedural.escena;
   const json=JSON.stringify(m);
   assert.equal(json,JSON.stringify(v4.generarMapaV4(base(w,h),op)));
   assert.equal(validarMapa(m).length,0,`${bioma} ${w}×${h} ${i}`);
   for(const suelo of suelos) assert.ok([e.sueloBase,...Object.values(e.suelos)].includes(suelo),`${bioma} tiene ${suelo}`);
   if(bioma.startsWith('ciudad_')||bioma==='puerto') assert.ok(e.piezas.some(p=>p.pieza==='tejado'),`${bioma} tiene edificios`);
   assert.equal(JSON.stringify(leerArchivoMapa(json)),json);
   mapas.add(JSON.stringify(e));
  }
  assert.ok(mapas.size>=21,`${bioma} cambia con la semilla (${mapas.size} diseños)`);
 }
});

test('v4: pisos y edición distinguen agua, hielo, muelles y lava',()=>{
 for(const bioma of ['mar','puerto','nieve','infierno','ciudad_infernal']){
  const m=v4.generarMapaV4(base(16,16),{semilla:'pisos-regionales',bioma,densidad:.6});
  const e=m.procedural.escena,agua=v4.celdasAgua(m);
  if(bioma==='mar'||bioma==='puerto'){
   const bote=e.piezas.find(p=>p.pieza==='bote');
   assert.ok(bote,`${bioma} tiene un bote junto al muelle`);
   for(const k of v4.huellaPieza(bote)) assert.equal(agua[k],undefined);
  }
  for(const [k,s] of Object.entries(e.suelos)){
   if(s.startsWith('agua')) assert.equal(agua[k],undefined);
   if(s==='muelle'||s==='hielo'||s==='lava') assert.equal(agua[k],'muro');
   if(s==='lava') assert.equal(m.celdas[k],'peligro');
   if(s==='hielo') assert.equal(m.celdas[k],'dificil');
  }
  const pintado=v4.editarV4(m,0,0,{tipo:'suelo',suelo:'lava'});
  assert.equal(pintado.celdas['0,0'],'peligro');
  const protegido=v4.editarV4(pintado,0,0,{tipo:'proteger'});
  const nuevo=v4.generarMapaV4(protegido,{semilla:'regeneracion',bioma:'ciudad_desertica',densidad:.7,protegidas:protegido.procedural.protegidas});
  assert.equal(nuevo.procedural.escena.suelos['0,0'],'lava');
 }
});

test('v4: castillos e interiores conservan salas, decoración y accesos en un archivo',()=>{
 const rasgos={
  castillo_japones:{piezas:['torii','muralla','torre','shoji','tejado'],suelos:['tatami','grava_zen']},
  castillo_medieval:{piezas:['porton','muralla','torre','trono','tejado'],suelos:['alfombra','sillar']},
  fortaleza_arcana:{piezas:['porton','muralla','torre','altar','vitral','tejado'],suelos:['abismo','bloque','marmol']},
  residencia_japonesa:{piezas:['shoji','lucerna','futon','mesa_baja','tejado'],suelos:['tatami','madera','grava_zen']},
  salon_medieval:{piezas:['trono','mesa_larga','estandarte','tejado'],suelos:['sillar','alfombra']},
  taberna_medieval:{piezas:['chimenea','mostrador','barril','mesa_larga','cama','tejado'],suelos:['parquet']},
  biblioteca_arcana:{piezas:['estanteria','runa','cristal','tejado'],suelos:['parquet','marmol']},
  templo_fantasia:{piezas:['vitral','altar','runa','columna','tejado'],suelos:['sillar','marmol']},
 };
 for(const [bioma,{piezas,suelos}] of Object.entries(rasgos)){
  const op={semilla:'arquitectura',bioma,densidad:.7};
  const m=v4.generarMapaV4(base(20,18),op), e=m.procedural.escena;
  for(const pieza of piezas) assert.ok(e.piezas.some(p=>p.pieza===pieza),`${bioma}: ${pieza}`);
  for(const suelo of suelos) assert.ok([e.sueloBase,...Object.values(e.suelos)].includes(suelo),`${bioma}: ${suelo}`);
  const json=JSON.stringify(m);
  assert.equal(JSON.stringify(leerArchivoMapa(json)),json);
  assert.equal(JSON.stringify(v4.generarMapaV4(base(20,18),op)),json);
  const patio=Object.entries(e.suelos).filter(([,s])=>s==='grava_zen');
  if(bioma==='residencia_japonesa'){
   const techadas=new Set(e.piezas.filter(p=>p.pieza==='tejado').flatMap(v4.huellaPieza));
   assert.ok(patio.every(([k])=>!techadas.has(k)),'el patio de la residencia queda a cielo abierto');
  }
  const entrada=e.piezas.find(p=>p.pieza==='torii'||p.pieza==='porton');
  if(entrada) for(const k of v4.huellaPieza(entrada)) assert.equal(m.celdas[k],undefined,`${bioma}: portón practicable`);
  for(const [w,h] of [[8,8],[8,24],[24,8],[12,17],[24,24]]) for(const densidad of [0,1]){
   const mapa=v4.generarMapaV4(base(w,h),{...op,semilla:`plano-${w}-${h}`,densidad});
   assert.equal(validarMapa(mapa).length,0,`${bioma}: ${w}×${h}`);
   assert.ok(w*h-Object.values(mapa.celdas).filter(t=>t==='muro').length>=12);
  }
 }
});

test('v4: celdas tácticas derivadas de suelos y piezas',()=>{
 const e={bioma:'pradera',sueloBase:'hierba',suelos:{'1,1':'agua','2,2':'abismo'},piezas:[{id:'a',pieza:'arbusto',x:3,y:3,ancho:1,alto:1},{id:'b',pieza:'penasco',x:5,y:5,ancho:2,alto:2},{id:'c',pieza:'pinchos',x:1,y:1,ancho:1,alto:1}],tactico:{'0,0':'cobertura','2,2':'suelo'}};
 const c=v4.derivarCeldas(e,8,8);
 assert.equal(c['1,1'],'peligro');assert.equal(c['2,2'],undefined);assert.equal(c['3,3'],'cobertura');
 assert.equal(c['6,6'],'muro');assert.equal(c['0,0'],'cobertura');
});

test('v4: edición, borrado, relleno y protecciones',()=>{
 let m=v4.generarMapaV4(base(12,12),{semilla:'e',bioma:'pradera',densidad:0});
 m=v4.editarV4(m,0,0,{tipo:'pieza',pieza:'penasco'});
 assert.equal(m.celdas['1,1'],'muro');
 const conRoca=m;
 m=v4.editarV4(m,1,1,{tipo:'borrar'});
 assert.equal(m.celdas['1,1'],undefined);
 m=v4.editarV4(conRoca,0,0,{tipo:'proteger'});
 assert.ok(m.procedural.protegidas.includes('1,1'),'proteger una parte protege toda la huella');
 assert.equal(v4.editarV4(m,1,1,{tipo:'borrar'}),m,'protegida no se borra');
 const regenerado=v4.generarMapaV4(m,{semilla:'otra',bioma:'pradera',densidad:.8,protegidas:m.procedural.protegidas});
 assert.ok(regenerado.procedural.escena.piezas.some(p=>p.pieza==='penasco'&&p.x===0&&p.y===0),'la pieza protegida sobrevive a regenerar');
 const r=v4.rellenarV4(v4.generarMapaV4(base(8,8),{semilla:'r',bioma:'cielo',densidad:0}),0,0,'nube');
 assert.equal(Object.values(r.procedural.escena.suelos).filter(s=>s==='nube').length,64);
});

test('v4: rechaza escenas manipuladas',()=>{
 const m=v4.generarMapaV4(base(8,8),{semilla:'z',bioma:'mazmorra',densidad:.5});
 const malo=structuredClone(m);malo.procedural.escena.piezas.push({id:'zz',pieza:'fuente',x:7,y:7,ancho:2,alto:2});
 assert.throws(()=>leerArchivoMapa(JSON.stringify(malo)));
 const malo2=structuredClone(m);malo2.procedural.escena.suelos['9,9']='hierba';
 assert.throws(()=>leerArchivoMapa(JSON.stringify(malo2)));
});

test('v4: todas las combinaciones de ancho y alto quedan conectadas',()=>{
 for(const bioma of biomas)for(const w of [8,10,12,14,16,18,20,22,24])for(const h of [8,10,12,14,16,18,20,22,24])for(let i=0;i<4;i++){
  const m=v4.generarMapaV4(base(w,h),{semilla:`c${i}`,bioma,densidad:i/3});
  assert.equal(validarMapa(m).length,0,`${bioma} ${w}x${h} ${i}`);
 }
});

test('v4: pisos de cielo, subsuelo y agua coherentes con el suelo y portables',()=>{
 for(let i=0;i<40;i++){
  const m=v4.generarMapaV4(base(16,12),{semilla:`p${i}`,bioma:'pradera',densidad:.5});
  const conPisos={...m,pisos:v4.generarPisosV4(m)};
  assert.doesNotThrow(()=>leerArchivoMapa(JSON.stringify(conPisos)));
  const e=m.procedural.escena;
  for(let y=0;y<12;y++)for(let x=0;x<16;x++){const k=`${x},${y}`,agua=(e.suelos[k]||e.sueloBase).startsWith('agua');assert.equal(conPisos.pisos.agua.celdas[k]===undefined,agua,k);}
  assert.equal(Object.keys(conPisos.pisos.aire.celdas).length,0,'el cielo no bloquea el paso');
  const sub={...m,celdas:conPisos.pisos.subsuelo.celdas};
  assert.equal(validarMapa(sub).length,0,'los túneles están conectados');
 }
});
