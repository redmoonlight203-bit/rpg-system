import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Regresión del 16-11: «Pactos con Kuroi» estaba en el menú pero AccesoReencarnado no permitía /ficha/deudas
// y devolvía al jugador al Nexo. Todo enlace de los menús del jugador debe ser una ruta permitida.
const leer=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const acceso=leer('components/AccesoReencarnado.tsx');
const permitidas=new Set([...acceso.match(/const rutas=new Set\(\[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]));

test('cada sección del jugador es una ruta permitida',()=>{
 const secciones=leer('components/layout/secciones.ts');
 const bloque=secciones.slice(secciones.indexOf('SECCIONES_JUGADOR'));
 const enlaces=[...bloque.matchAll(/href:'([^']+)'/g)].map(m=>m[1]);
 assert.ok(enlaces.length>=10);
 for(const e of enlaces)assert.ok(permitidas.has(e),`El menú enlaza ${e}, que AccesoReencarnado no permite`);
});

test('el menú lateral y el móvil del jugador usan la misma lista de secciones',()=>{
 assert.match(acceso,/SECCIONES_JUGADOR/);
 assert.match(leer('components/NavegacionMovil.tsx'),/SECCIONES_JUGADOR/);
});
