import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
// Subida de nivel configurable y reemplazo de llaves, sobre la función real del árbol extraída de su migración.
const db=new PGlite();
const arbol=readFileSync(new URL('../supabase/migrations/20261107203258_arbol_habilidades_individual.sql',import.meta.url),'utf8');
const i=arbol.indexOf('create function private.arbol_prever_experiencia'),f=arbol.indexOf('end;$$;',i)+7;
const migracion=readFileSync(new URL('../supabase/migrations/20261130120000_llaves_subida_nivel.sql',import.meta.url),'utf8').replace("notify pgrst,'reload schema';",'');
let gm=true;
try{
 await db.exec(`create role anon; create role authenticated; create role service_role; create schema private;
  create table public.gm(activo boolean); insert into public.gm values(true);
  create function private.tienda_es_gm() returns boolean language sql as $$select activo from public.gm$$;
  create function private.arbol_acceso(bigint,boolean) returns void language sql as $$select$$;
  create table public.personajes(id bigint primary key,nombre text,user_id uuid,nivel int default 1,exp_total bigint default 0,atributos jsonb default '{}',estado_vida text default 'vivo',estado_aprobacion text default 'aprobado',puntos_habilidad int default 0,raza text);
  create table public.forja_maestra(id uuid primary key default gen_random_uuid(),nombre text,estado text,tipo_creacion text,requisitos_uso jsonb,stats jsonb default '{}');
  create table public.arbol_nodos(id uuid primary key,padre_id uuid,personaje_id bigint,tipo text,aprendido_at timestamptz,nivel_minimo int,habilidad_id uuid);
  create table public.inventario_jugador(personaje_id bigint,forja_id uuid);
  create function public.forja_cumple_requisitos(jsonb,text,jsonb) returns boolean language sql as $$select true$$;`);
 await db.exec(arbol.slice(i,f));
 await db.exec(migracion);
 await db.exec(`insert into public.personajes(id,nombre,atributos) values(1,'Orin','{"vida":20,"ph":5}'),(2,'Sin PH','{"vida":10}')`);
 const prev=(id,xp)=>db.query('select private.arbol_prever_experiencia($1,$2) p',[id,xp]).then(r=>r.rows[0].p);
 let p=await prev(1,300);// nivel 1 → 3: dos subidas
 assert.equal(p.nivel,3);assert.deepEqual(p.atributos,{vida:24,ph:7},'solo suben claves configuradas');
 p=await prev(2,100);
 assert.deepEqual(p.atributos,{vida:12},'«solo si existe» no crea PH donde no había');
 await db.exec(`insert into public.config_subida_nivel(clave,cantidad) values('bono_impacto',1)`);
 p=await prev(2,100);assert.deepEqual(p.atributos,{vida:12,bono_impacto:1});
 for(const k of ['fisico','magico','resistencia','inteligencia','agilidad'])assert.ok(!(k in p.atributos),k);
 await assert.rejects(db.exec(`insert into public.config_subida_nivel(clave,cantidad) values('Mal Clave',1)`));
 // Reemplazo de llaves
 await db.exec(`insert into public.forja_maestra(nombre,stats) values('A','{"fuerza":3,"vida":5}'),('B','{"fuerza":2,"bono_impacto":1}')`);
 await db.exec(`update public.personajes set atributos='{"fuerza":4,"vida":20}' where id=1`);
 const r=(await db.query(`select public.llaves_reemplazar_atributo('fuerza','bono_impacto') r`)).rows[0].r;
 assert.deepEqual(r,{creaciones:2,personajes:1});
 const stats=(await db.query(`select nombre,stats from public.forja_maestra order by nombre`)).rows;
 assert.deepEqual(stats.map(s=>s.stats),[{vida:5,bono_impacto:3},{bono_impacto:1}],'si ya existía la clave destino se conserva su valor');
 assert.deepEqual((await db.query('select atributos from public.personajes where id=1')).rows[0].atributos,{vida:20,bono_impacto:4});
 await assert.rejects(db.query(`select public.llaves_reemplazar_atributo('vida','vida')`));
 await db.exec('update public.gm set activo=false');
 await assert.rejects(db.query(`select public.llaves_reemplazar_atributo('vida','ph')`),/GM/);
 console.log('llaves-database: ok');
}catch(e){console.error(e.message,e.where||'');process.exitCode=1;}finally{await db.close();}
