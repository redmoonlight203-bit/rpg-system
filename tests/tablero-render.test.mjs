import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {cargarDependencia} from './helpers/cargar-ts.mjs';
import * as motor from '../supabase/functions/equipo-combate/motor.js';
function tablero(){
 const hooks=[],efectos=[];let cursor=0;
 const igual=(a,b)=>a&&b&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
 const react={useRef:inicial=>{const n=cursor++;hooks[n]??={current:inicial};return hooks[n];},useState:inicial=>{const n=cursor++;hooks[n]??={valor:inicial};return [hooks[n].valor,v=>hooks[n].valor=typeof v==='function'?v(hooks[n].valor):v];},useMemo:(fn,deps)=>{const n=cursor++;if(!igual(hooks[n]?.deps,deps))hooks[n]={deps,valor:fn()};return hooks[n].valor;},useEffect:(fn,deps)=>{const n=cursor++;if(!igual(hooks[n]?.deps,deps)){hooks[n]={deps};efectos.push(fn);}}};
 react.useLayoutEffect=react.useEffect;
 const cuentas={alcance:0,area:0},exports={};
 const jsx=(type,props,key)=>({type,props,key});
 const cargarComponente=(archivo,exports={})=>{
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(`../components/${archivo}`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require,setTimeout:()=>1,clearTimeout:()=>{}});
  return exports;
 };
 let huellasTablero,oculares;
 const vfx=cargarDependencia('vfx');
 const require=nombre=>nombre==='react'?react:nombre==='react/jsx-runtime'?{jsx,jsxs:jsx}:nombre==='../lib/pisos'?cargarDependencia('pisos'):nombre==='../lib/patron-area'?cargarDependencia('patron-area'):nombre==='../lib/movimiento-visual'?cargarDependencia('movimiento-visual'):nombre==='../lib/huellas-combate'?cargarDependencia('huellas-combate'):nombre==='./huellas-tablero'?(huellasTablero??=cargarComponente('huellas-tablero.ts')):nombre==='./CapaOcular'?{casillasDebiles:()=>new Map(),estiloOcular:()=>undefined,lineaOcular:()=>null,HudOcular:()=>null,MarcasOculares:()=>null,PanelOcular:()=>null}:nombre==='../lib/combate'?{...motor,alcanceDesdeFicha:(...a)=>{cuentas.alcance++;return motor.alcanceDesdeFicha(...a);},areaDesdeFicha:(...a)=>{cuentas.area++;return motor.areaDesdeFicha(...a);}}:nombre==='../lib/combate-interfaz'?cargarDependencia('combate-interfaz'):nombre==='../lib/vfx'?vfx:nombre==='../lib/estados'?cargarDependencia('estados'):nombre==='./EstadosOculares'?(oculares??=cargarComponente('EstadosOculares.tsx')):nombre==='../lib/precarga-vfx'?{precargarVFX:()=>{}}:nombre==='../lib/descripciones'?{describirEfecto:()=>({resumen:'',detalles:[]}),describirRegla:()=>({resumen:'',detalles:[]})}:nombre==='lucide-react'?new Proxy({},{get:(_,k)=>k}):()=>null;
 cargarComponente('TableroCombate.tsx',exports);
 return {cuentas,render:props=>{cursor=0;const vista=exports.TableroCombate(props);efectos.splice(0).forEach(fn=>fn());return vista;}};
}
function nodos(n){return Array.isArray(n)?n.flatMap(nodos):n&&typeof n==='object'?[n,...nodos(n.props?.children)]:[];}
const ficha=(id,x)=>({id,nombre:id,bando:id==='a'?'jugador':'enemigo',vida:10,max_vida:10,posicion:{x,y:1}});
const base=()=>({fichas:[ficha('a',1),ficha('b',3)],actual:'a',objetivo:'',moviendo:false,ocupado:false,onObjetivo:()=>{},onMover:()=>{},puedeApuntar:true,lanzador:'a',habilidad:{id:'azul',nombre:'Azul',efecto:'dano',tablero:{alcance:6,forma:'circulo',tamano:1,afecta:'enemigos'}}});
test('las fichas distinguen la fase activa y el estado ocular que afecta al objetivo',()=>{
 const props=base();
 props.fichas[0].vfx={entrada:'rei-gan-cristalizado'};
 props.fichas[1].estados_detalle=[{id:'control_mental',clave:'control_mental',nombre:'Control mental',restantes:2,icono:'alma',frase:'Bajo control'}];
 const elementos=nodos(tablero().render(props));
 assert.ok(elementos.some(n=>n.props?.fase&&n.props.etiqueta==='Rei-Gan Cristalizado'));
 assert.ok(elementos.some(n=>n.props?.etiqueta==='Control mental'&&n.props.duracion===2));
 assert.ok(elementos.some(n=>n.type==='button'&&n.props['aria-label']?.includes('Control mental')));
});
test('cambiar objetivo y previsualizar áreas reutiliza el alcance calculado',()=>{
 const h=tablero(),p=base();let v=h.render(p);assert.equal(h.cuentas.alcance,1);
 v=h.render({...p,objetivo:'b'});assert.equal(h.cuentas.alcance,1);
 const celda=nodos(v).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('b, enemigo'));
 celda.props.onMouseEnter();v=h.render(p);assert.equal(h.cuentas.alcance,1);assert.equal(h.cuentas.area,1);
 assert.ok(nodos(v).some(n=>typeof n.props?.children==='string'&&n.props.children.includes('objetivos: b')));
 h.render({...p,ocupado:true});assert.equal(h.cuentas.area,1);assert.equal(h.cuentas.alcance,1);
});
test('mover el lanzador o cambiar de habilidad invalida el cálculo anterior',()=>{
 const h=tablero(),p=base();h.render(p);
 const movido={...p,fichas:[ficha('a',2),ficha('b',3)]};h.render(movido);assert.equal(h.cuentas.alcance,2);
 const v=h.render({...movido,habilidad:{...p.habilidad,tablero:{...p.habilidad.tablero,alcance:1}},columnas:10,filas:6});assert.equal(h.cuentas.alcance,3);
 assert.equal(nodos(v).filter(n=>n.type==='button'&&n.props.className?.startsWith('tactical-cell')).length,60);
});
test('la previsualización actualiza víctimas al recibir una vida nueva',()=>{
 const h=tablero(),p={...base(),centro:{x:3,y:1}};h.render(p);
 const v=h.render({...p,fichas:[ficha('a',1),{...ficha('b',3),vida:0}]});
 assert.equal(h.cuentas.area,1);assert.ok(nodos(v).some(n=>typeof n.props?.children==='string'&&n.props.children.includes('0 objetivos: ninguno')));
});
test('editar los muros actualiza el alcance visible sin conservar casillas bloqueadas',()=>{
 const h=tablero(),p={...base(),mapa:{id:'mapa',version:1,nombre:'Sala',columnas:12,filas:8,celdas:{}}};
 let v=h.render(p);let rival=nodos(v).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('b, enemigo'));
 assert.ok(rival.props.className.includes('spell-range'));
 v=h.render({...p,mapa:{...p.mapa,celdas:{'2,1':'muro'}}});
 rival=nodos(v).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('b, enemigo'));
 assert.equal(rival.props.className.includes('spell-range'),false);assert.equal(h.cuentas.alcance,2);
 assert.ok(nodos(v).some(n=>n.type==='button'&&n.props.title==='muro'));
});

test('un clic mueve a una casilla libre y alcanzable; nunca a una ocupada ni con el tablero ocupado',()=>{
 const h=tablero(),movidos=[],p={...base(),moviendo:true,alcanzables:{'2,1':1},onMover:p=>movidos.push(p)};
 const vista=h.render(p),casilla=nodos(vista).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('Casilla 3, 2'));
 casilla.props.onClick();assert.equal(movidos.length,1);assert.equal(movidos[0].x,2);
 assert.equal(casilla.props.onDoubleClick,undefined);
 const enemigo=nodos(vista).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('b, enemigo'));
 enemigo.props.onClick();assert.equal(movidos.length,1);
 const ocupado=h.render({...p,ocupado:true});nodos(ocupado).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('Casilla 3, 2')).props.onClick();assert.equal(movidos.length,1);
});
const enemigoDe=v=>nodos(v).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('b, enemigo'));
const ataque={id:'ataque',nombre:'Ataque',efecto:'dano',coste_ph:0};
test('un clic sobre un objetivo válido ejecuta la acción; sin acción disponible solo selecciona',()=>{
 const h=tablero(),hechas=[],elegidos=[],p={...base(),habilidad:ataque,onEjecutar:s=>hechas.push(s),puedeEjecutar:true,onObjetivo:id=>elegidos.push(id)};
 enemigoDe(h.render(p)).props.onClick();
 assert.equal(hechas.length,1);assert.equal(hechas[0].objetivo,'b');assert.equal(elegidos.at(-1),'b');
 // Un aliado no es objetivo de un ataque: el clic solo lo selecciona.
 nodos(h.render(p)).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('a, aliado')).props.onClick();assert.equal(hechas.length,1);
 enemigoDe(h.render({...p,puedeEjecutar:false})).props.onClick();assert.equal(hechas.length,1);
 enemigoDe(h.render({...p,ocupado:true})).props.onClick();assert.equal(hechas.length,1);
});
test('un área se lanza con un clic en una casilla blanca',()=>{
 const h=tablero(),hechas=[],apuntes=[],p={...base(),onEjecutar:s=>hechas.push(s),puedeEjecutar:true,onApuntar:(c,id)=>apuntes.push([c,id])};
 enemigoDe(h.render(p)).props.onClick();
 assert.equal(apuntes.length,1);assert.equal(hechas.length,1);assert.equal(hechas[0].centro.x,3);assert.equal(hechas[0].objetivo,'b');
});
test('un efecto solo de suelo no se ejecuta sobre quien vuela y la previsualización lo explica',()=>{
 const h=tablero(),hechas=[],p={...base(),fichas:[ficha('a',1),{...ficha('b',3),estados:['En vuelo']}],habilidad:{...ataque,suelo:true},onEjecutar:s=>hechas.push(s),puedeEjecutar:true};
 let v=h.render(p);const rival=enemigoDe(v);
 assert.ok(rival.props.className.includes('capa-aire'));assert.ok(rival.props['aria-label'].includes('en aire'));
 rival.props.onClick();assert.equal(hechas.length,0);
 rival.props.onFocus();v=h.render(p);
 assert.ok(nodos(v).some(n=>n.props?.className?.startsWith?.('campo-preview is-bloqueada')));
});
test('quien está bajo tierra y es enemigo solo deja una marca',()=>{
 const h=tablero(),p={...base(),perspectiva:'a',fichas:[ficha('a',1),{...ficha('b',3),estados:['Bajo tierra']}]};
 const v=h.render(p),marca=nodos(v).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('Marca en el suelo'));
 assert.ok(marca);assert.ok(marca.props.className.includes('capa-oculta'));
 assert.ok(!nodos(v).some(n=>n.type==='button'&&n.props['aria-label']?.startsWith('b, enemigo')));
});

test('las cuatro casillas de una huella 2×2 seleccionan el mismo objetivo y solo el ancla tiene retrato',()=>{
 const h=tablero(),hechas=[],p={...base(),fichas:[ficha('a',1),{...ficha('b',3),huella:{ancho:2,alto:2}}],habilidad:ataque,onEjecutar:s=>hechas.push(s),puedeEjecutar:true};
 const ocupadas=nodos(h.render(p)).filter(n=>n.type==='button'&&n.props['aria-label']?.startsWith('b, enemigo'));
 assert.equal(ocupadas.length,4);
 assert.equal(ocupadas.filter(n=>n.props.className.includes('footprint-anchor')).length,1);
 ocupadas.forEach(n=>n.props.onClick());
 assert.deepEqual(hechas.map(h=>h.objetivo),['b','b','b','b']);
});
test('un área que toca solo el borde de una huella cuenta un único objetivo',()=>{
 const h=tablero(),p={...base(),centro:{x:4,y:2},fichas:[ficha('a',1),{...ficha('b',3),huella:{ancho:2,alto:2}}]};
 const v=h.render({...p,habilidad:{...p.habilidad,tablero:{...p.habilidad.tablero,forma:'individual',tamano:0}}});
 assert.ok(nodos(v).some(n=>typeof n.props?.children==='string'&&n.props.children.includes('1 objetivos: b')));
});

test('patrón: al mover el cursor sobrepasa la dirección anterior y el clic confirma la V mostrada',()=>{
 const h=tablero(),hechas=[],apuntes=[],vision={x:9,y:1};
 const patron={orientacion:'apuntar',casillas:[{x:0,y:0},{x:1,y:-1},{x:1,y:1},{x:2,y:-2},{x:2,y:2}]};
 const p={...base(),fichas:[{...ficha('a',4),posicion:{x:4,y:4}},{...ficha('b',6),posicion:{x:6,y:4}}],columnas:12,filas:9,
  centro:vision,puedeEjecutar:true,onApuntar:(centro,id)=>apuntes.push({centro,id}),onEjecutar:x=>hechas.push(x),
  habilidad:{id:'v',nombre:'V',efecto:'dano',tablero:{forma:'personalizada',tamano:0,alcance:0,patron,origen_area:'lanzador',afecta:'enemigos',afecta_lanzador:false}}};
 const botones=v=>nodos(v).filter(n=>n.type==='button'&&n.props.className?.startsWith('tactical-cell'));
 const celdas=(v)=>botones(v).filter(n=>n.props.className.includes('spell-area')).map(n=>n.key).sort();
 let v=h.render(p);h.render(p);
 const alSureste={x:8,y:8};
 const pulsada=()=>botones(v).find(n=>n.key==='8,8');
 pulsada().props.onMouseEnter();v=h.render(p);
 const area=Array.from(motor.areaDesde({x:4,y:4},alSureste,p.habilidad.tablero,p),q=>q.x+','+q.y).sort();
 assert.deepEqual(celdas(v),area);
 assert.ok(!pulsada().props.className.includes('spell-area'));
 pulsada().props.onClick();
 assert.equal(hechas.length,1);assert.equal(apuntes.length,1);
 assert.deepEqual(JSON.parse(JSON.stringify(hechas[0])),{centro:alSureste});
 assert.equal(apuntes[0].id,undefined);
});

test('las zonas se pintan en sus casillas y se anuncian en la etiqueta',()=>{
 const h=tablero(),p=base();
 const v=h.render({...p,zonas:[{uid:'z',nombre:'Nubes bajas',color:'blanco',bando:'jugador',celdas:['2,1'],restantes:2,frase:'Deja «Nubes bajas» durante 2 turnos.'}]});
 const celda=nodos(v).find(n=>n.type==='button'&&n.props['data-casilla']==='2,1');
 assert.match(celda.props.className,/zona-celda zona-blanco/);
 assert.match(celda.props['aria-label'],/dentro de Nubes bajas/);
 const libre=nodos(v).find(n=>n.type==='button'&&n.props['data-casilla']==='5,1');
 assert.doesNotMatch(libre.props.className,/zona-celda/);
});

test('el mapa abre completo y permite ampliar sin alterar la selección',()=>{
 const h=tablero(),p={...base(),habilidad:undefined,objetivo:'b'};
 const boton=(v,texto)=>nodos(v).find(n=>n.type==='button'&&n.props.children?.includes?.(texto));
 boton(h.render(p),'Ampliar casillas').props.onClick();
 const ampliado=h.render(p);
 assert.ok(boton(ampliado,'Ver mapa completo'));
 assert.equal(enemigoDe(ampliado).props['aria-pressed'],true);
 assert.match(nodos(ampliado).find(n=>n.props?.className?.startsWith?.('campo-info ')).props.className,/enemy/);
 boton(ampliado,'Ver mapa completo').props.onClick();
 assert.ok(boton(h.render(p),'Ampliar casillas'));
});

test('el tablero del jugador omite la vida ajena incluso con datos de un servidor anterior',()=>{
 const h=tablero(),p={...base(),perspectiva:'a',objetivo:'b'};
 const oculto=enemigoDe(h.render(p));
 assert.doesNotMatch(oculto.props['aria-label'],/vida/);
 assert.match(enemigoDe(h.render({...p,perspectiva:undefined})).props['aria-label'],/vida 10\/10/);
 const ocular={visiones:[{apariencia:{velo:0}}],objetivos:{b:{detalle:{vida:{actual:6,max:12}}}}};
 const revelado=enemigoDe(h.render({...p,ocular}));
 assert.match(revelado.props['aria-label'],/vida 6\/12/);
});

test('solo un objetivo alcanzable puede abrir el flujo al ejecutar un ataque individual',()=>{
 const h=tablero(),ejecutadas=[],p={...base(),habilidad:{...ataque,tablero:{alcance:1,forma:'individual',tamano:0,afecta:'enemigos'}},onEjecutar:x=>ejecutadas.push(x),puedeEjecutar:true};
 let rival=enemigoDe(h.render(p));
 assert.match(rival.props['aria-label'],/Fuera de alcance/);
 rival.props.onClick();assert.equal(ejecutadas.length,0);
 const cerca={...p,fichas:[ficha('a',1),ficha('b',2)]};
 rival=enemigoDe(h.render({...cerca,bloqueoHabilidad:'Fatiga insuficiente.'}));
 assert.match(rival.props['aria-label'],/Fatiga insuficiente/);
 rival.props.onClick();assert.equal(ejecutadas.length,0);
 rival=enemigoDe(h.render(cerca));
 assert.match(rival.props.className,/objetivo-disponible/);
 rival.props.onClick();assert.equal(ejecutadas.length,1);
 assert.equal(ejecutadas[0].objetivo,'b');
});

test('una ficha 4×4 previsualiza el ataque completo y permite mover desde cualquier celda del destino',()=>{
 const h=tablero(),movidos=[],fichas=[{...ficha('a',0),posicion:{x:0,y:0},huella:{ancho:4,alto:4}},
  {...ficha('b',7),posicion:{x:7,y:3}}];
 const p={...base(),fichas,moviendo:false,centro:{x:6,y:2},habilidad:{...ataque,tablero:{alcance:1,forma:'individual',tamano:0,afecta:'enemigos'}}};
 const ataqueVista=h.render(p);
 assert.equal(nodos(ataqueVista).filter(n=>n.props?.className?.includes?.('spell-area')).length,16);
 const propsMovimiento={...p,moviendo:true,alcanzables:{'0,4':2},onMover:p=>movidos.push(p),
  mapa:{id:'sala',nombre:'Sala',version:1,columnas:12,filas:8,celdas:{'3,7':'dificil'}}};
 const mov=h.render(propsMovimiento);
 const celda=(x,y)=>nodos(mov).find(n=>n.props?.['data-casilla']===x+','+y);
 assert.ok(celda(3,7).props.className.includes('reachable'));
 assert.equal(celda(0,3).props.className.includes('reachable'),false);
 celda(3,7).props.onFocus();
 const vistaMovimiento=nodos(h.render(propsMovimiento));
 assert.ok(vistaMovimiento.some(n=>n.props?.children==='Mover 1 paso'));
 assert.ok(vistaMovimiento.some(n=>n.props?.children==='Consume 2 puntos de movimiento.'));
 celda(3,7).props.onClick();
 assert.equal(JSON.stringify(movidos),JSON.stringify([{x:0,y:4}]));
});

test('un ataque de ficha grande permite apuntar a una celda vacía si el bloque tiene un objetivo',()=>{
 const h=tablero(),hechas=[];
 const a={...ficha('a',0),posicion:{x:0,y:0},huella:{ancho:4,alto:4}};
 const b={...ficha('b',7),posicion:{x:7,y:3}};
 const p={...base(),fichas:[a,b],habilidad:{...ataque,tablero:{alcance:1,forma:'individual',tamano:0,afecta:'enemigos'}},onEjecutar:s=>hechas.push(s),puedeEjecutar:true};
 const celda=nodos(h.render(p)).find(n=>n.props?.['data-casilla']==='6,2');
 assert.match(celda.props['aria-label'],/apunta a b/);
 assert.equal(celda.props.disabled,false);
 celda.props.onClick();
 assert.equal(JSON.stringify(hechas),JSON.stringify([{centro:{x:6,y:2},objetivo:'b'}]));
});
