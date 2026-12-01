import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cargarDependencia} from './helpers/cargar-ts.mjs';
const {PLANTILLAS,PLANTILLAS_REACCION}=cargarDependencia('yunque-plantillas');
const {aplicar}=cargarDependencia('yunque-operaciones');
const {aGrafo}=cargarDependencia('yunque-grafo');
const {vacio}=cargarDependencia('yunque-borrador');
const {validarEfectos}=cargarDependencia('creacion');
const {validarReglas}=cargarDependencia('reglas');
const {validarPasivas}=cargarDependencia('pasivas');
const {validarTactica}=cargarDependencia('combate');
const {crearArena}=cargarDependencia('yunque-arena');
const json=x=>JSON.parse(JSON.stringify(x));
const ctx={creaciones:[]};
const pegar=(b,p)=>p.fragmentos.reduce((x,fragmento)=>aplicar(x,{op:'pegar',fragmento,padre:'nucleo'}),b);
const borrador=tipo=>{const b=json(vacio());b.nombre='Prueba';b.tipo=tipo;return b;};

test('las plantillas pedidas están todas, con las cinco defensas de Kion',()=>{
 const nombres=PLANTILLAS.map(p=>p.nombre);
 for(const n of ['Golpe con quemadura','Escudo que absorbe y devuelve','Barrera contra hechizos','Curar al matar','Furia temporal','Despertar con poca vida','Teletransporte'])assert.ok(nombres.includes(n),n);
 assert.equal(new Set(PLANTILLAS.map(p=>p.id)).size,PLANTILLAS.length,'ids únicos');
 for(const k of Object.keys(PLANTILLAS_REACCION)){
  const p=PLANTILLAS.find(x=>x.id==='kion-'+k);
  assert.ok(p,k);
  assert.deepEqual(json(p.fragmentos[0].datos.reaccion),json(PLANTILLAS_REACCION[k]),k);
 }
 for(const p of PLANTILLAS)assert.ok(p.nombre&&p.descripcion&&p.fragmentos.length,p.id);
});

test('cada plantilla pasa su validador al pegarla en un borrador vacío del tipo adecuado',()=>{
 for(const p of PLANTILLAS){
  const b=pegar(borrador(p.para),p);
  assert.equal(b.efectos.length+b.reglas.length+b.reglas_pasivas.length+(b.invocacion?1:0),p.fragmentos.length,p.id);
  assert.equal(validarEfectos(b.efectos),null,p.id);
  for(const e of b.efectos)assert.equal(validarTactica(e),null,p.id);
  assert.equal(validarReglas(b.reglas),null,p.id);
  assert.equal(validarPasivas(b.reglas_pasivas)??null,null,p.id);
  const errores=aGrafo(b,ctx).nodos.filter(n=>n.error);
  assert.deepEqual(json(errores.map(n=>`${n.id}: ${n.error}`)),[],p.id);
  const arena=crearArena(b,{creaciones:[],stats:{}});
  assert.equal(arena.error,undefined,`${p.id}: ${arena.error}`);
 }
});

test('pegar una plantilla dos veces genera ids distintos',()=>{
 for(const p of PLANTILLAS){
  if(p.fragmentos.some(f=>f.tipo==='invocacion')){
   assert.throws(()=>pegar(pegar(borrador(p.para),p),p),/Ya hay una invocación/);
   continue;
  }
  const b=pegar(pegar(borrador(p.para),p),p);
  const ids=[...b.efectos.map(e=>e.id),...b.reglas.map(r=>r.id),...b.reglas_pasivas.map(x=>x.id)];
  assert.equal(ids.length,p.fragmentos.length*2,p.id);
  assert.equal(new Set(ids).size,ids.length,p.id);
  for(const f of p.fragmentos)assert.ok(!ids.includes(f.datos.id),`${p.id}: no reutiliza el id de la plantilla`);
  assert.equal(validarReglas(b.reglas),null,p.id);
  const nodos=aGrafo(b,ctx).nodos.map(n=>n.id);
  assert.equal(new Set(nodos).size,nodos.length,`${p.id}: nodos únicos`);
 }
 // Pegar no muta la plantilla.
 const antes=json(PLANTILLAS);pegar(borrador('habilidad'),PLANTILLAS[0]);
 assert.deepEqual(json(PLANTILLAS),antes);
});

test('en la arena: el golpe quema, el teletransporte golpea y el Escudo Astral guarda y devuelve',()=>{
 const {usar,golpeame}=cargarDependencia('yunque-arena');
 const arena=id=>{const p=PLANTILLAS.find(x=>x.id===id);const r=crearArena(pegar(borrador(p.para),p),{creaciones:[],stats:{}});assert.ok(r.combate,r.error);return r.combate;};
 const m=(c,id)=>c.miembros.find(x=>x.id===id);
 const {acciones}=cargarDependencia('combate');
 const primera=c=>acciones(m(c,'doll')).find(a=>a.id.startsWith('hab:')).id;
 for(const id of ['golpe-quemadura','teletransporte']){
  const c=arena(id);
  const n=usar(c,primera(c),'saco',()=>1);
  assert.ok(m(n,'saco').vida<60,`${id}: el saco pierde vida`);
 }
 const fuego=arena('golpe-quemadura'),quemado=usar(fuego,primera(fuego),'saco',()=>1);
 assert.ok(m(quemado,'saco').estados.some(e=>e.tipo==='quemadura'),'deja una quemadura');
 const escudo=golpeame(arena('escudo-astral'),{cantidad:2,caras:8,naturaleza:'magica'},()=>6);
 assert.equal(40-m(escudo,'doll').vida,6,'detiene la mitad de 12');
 assert.equal(m(escudo,'doll').recursos_especiales['Energía astral'],6,'guarda lo detenido');
 assert.equal(m(escudo,'saco').vida,60-6,'devuelve lo detenido al saco');
});

test('el motor no conoce los nombres de Kion: son solo plantillas',()=>{
 const motor=readFileSync(new URL('../lib/combate.ts',import.meta.url),'utf8');
 for(const n of ['inercia','absorcion','reflejo','reciproco','ancla'])assert.ok(!new RegExp(n,'i').test(motor),n);
 assert.equal(cargarDependencia('combate').PLANTILLAS_REACCION,undefined,'combate.ts no exporta las plantillas');
});

// ---- Versiones y despliegue enlazado ----
const {desplegar,plantillaPorId}=cargarDependencia('yunque-plantillas');
const {createHash}=await import('node:crypto');
const VERSIONES=JSON.parse(readFileSync(new URL('./fixtures/plantillas-versiones.json',import.meta.url),'utf8'));
const huella=p=>createHash('sha256').update(JSON.stringify(p.fragmentos)).digest('hex');

test('cada plantilla tiene versión entera ≥ 1',()=>{
 for(const p of PLANTILLAS)assert.ok(Number.isInteger(p.version)&&p.version>=1,p.id);
});
test('la huella de cada plantilla coincide con su versión registrada',()=>{
 for(const p of PLANTILLAS){
  const reg=VERSIONES[p.id];
  assert.ok(reg&&reg.version===p.version&&reg.huella===huella(p),`La plantilla ${p.id} cambió: sube su versión y actualiza tests/fixtures/plantillas-versiones.json`);
 }
 assert.deepEqual(Object.keys(VERSIONES).sort(),json(PLANTILLAS.map(p=>p.id).sort()));
});
test('desplegar marca cada fragmento con su origen',()=>{
 const p=plantillaPorId('furia-temporal'),antes=json(p);
 const fs=desplegar(p);
 assert.equal(fs.length,2);
 assert.deepEqual(json(fs[0].datos.origen),{plantilla:'furia-temporal',fragmento:'plantilla-miasma',version:1,editados:[]});
 assert.equal(fs[1].datos.origen.fragmento,'plantilla-miasma-fin');
 assert.equal(fs[0].datos.id,'plantilla-miasma');
 assert.deepEqual(json(p),antes,'la plantilla no se muta');
 assert.equal(plantillaPorId('no-existe'),undefined);
});

const {PLANTILLAS_ACCION}=cargarDependencia('yunque-plantillas');
const datosDe=id=>PLANTILLAS.find(p=>p.id===id).fragmentos[0].datos;
test('las plantillas de movimiento reproducen los antiguos botones',()=>{
 const r=datosDe('rugido');
 assert.deepEqual(json(r.tablero),{alcance:0,forma:'circulo',tamano:2,afecta:'enemigos',color:'violeta',origen_area:'lanzador',afecta_lanzador:false});
 assert.equal(r.coste_fatiga,3);assert.equal(r.cantidad,2);assert.equal(r.caras,6);assert.equal(r.animacion,'aura');
 assert.equal(r.nombre,'Rugido devastador');assert.equal(r.efecto,'dano');assert.equal(r.naturaleza,'natural');
 const e=datosDe('embestida');
 assert.equal(e.nombre,'Embestida');assert.equal(e.animacion,'desplazamiento');assert.equal(e.naturaleza,'natural');assert.equal(e.coste_fatiga,2);
 assert.deepEqual(json(e.tablero),{alcance:5,forma:'individual',tamano:0,afecta:'enemigos',color:'rojo',movimiento_lanzador:{tipo:'dash',casillas:4,alcance_golpe:1}});
 const s=datosDe('salto-impacto');
 assert.equal(s.nombre,'Salto de impacto');assert.equal(s.coste_fatiga,3);assert.equal(s.cantidad,2);assert.equal(s.caras,6);
 assert.deepEqual(json(s.tablero),{alcance:6,forma:'circulo',tamano:1,afecta:'enemigos',color:'rojo',origen_area:'aterrizaje',afecta_lanzador:false,movimiento_lanzador:{tipo:'salto',casillas:6,alcance_golpe:1}});
 const c=datosDe('carrera-arrasadora');
 assert.equal(c.nombre,'Carrera arrasadora');assert.equal(c.coste_fatiga,3);assert.equal(c.cantidad,2);assert.equal(c.caras,6);
 assert.deepEqual(json(c.tablero),{alcance:6,forma:'linea',tamano:6,afecta:'enemigos',color:'rojo',origen_area:'recorrido',afecta_lanzador:false,movimiento_lanzador:{tipo:'carrera',casillas:6,alcance_golpe:0,ancho:0}});
 for(const id of ['embestida','salto-impacto','carrera-arrasadora','rugido']){
  const p=PLANTILLAS.find(x=>x.id===id);
  assert.equal(p.version,1);assert.equal(p.para,'habilidad');assert.equal(p.fragmentos.length,1);assert.equal(p.fragmentos[0].datos.id,'plantilla-'+id);
 }
});
test('PLANTILLAS_ACCION incluye las cuatro y excluye las de reglas',()=>{
 const ids=PLANTILLAS_ACCION.map(p=>p.id);
 for(const id of ['embestida','salto-impacto','carrera-arrasadora','rugido'])assert.ok(ids.includes(id),id);
 for(const p of PLANTILLAS_ACCION)assert.ok(p.fragmentos.length===1&&p.fragmentos[0].tipo==='accion',p.id);
 assert.ok(!ids.includes('curar-al-matar')&&!ids.includes('furia-temporal'));
});
test('EditorDados ya no rellena campos de golpe',()=>{
 const t=readFileSync(new URL('../components/EditorDados.tsx',import.meta.url),'utf8');
 assert.ok(!/agregar\('dano','(dash|salto|carrera|rugido)'\)/.test(t));
 assert.ok(!t.includes("plantilla==='rugido'"));
});
