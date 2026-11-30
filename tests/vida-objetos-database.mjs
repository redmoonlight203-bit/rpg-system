// Vida del objeto: al confirmar el progreso, la vida actual de cada pieza viva se guarda en su instancia.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.FORJA_PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite();
const gm='00000000-0000-0000-0000-000000000001',bid='00000000-0000-0000-0000-000000000020';
const pieza='00000000-0000-0000-0000-0000000000aa',ajena='00000000-0000-0000-0000-0000000000bb';
const fuente=readFileSync(new URL('../supabase/migrations/20261103173113_forja_motor_reglas.sql',import.meta.url),'utf8');
const funcion=fuente.slice(fuente.indexOf('create or replace function public.combate_confirmar_progreso'),fuente.indexOf('revoke all on function public.combate_confirmar_progreso'));
try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema private;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table perfiles(id uuid primary key,rol text);
 create table combates_yugen(id uuid primary key,creador_id uuid,datos jsonb,version int default 1,updated_at timestamptz);
 create table personajes(id bigint primary key,atributos jsonb default '{}');
 create table inventario_jugador(id uuid primary key,personaje_id bigint,stats jsonb default '{}');
 create function private.encuentro_aprobar(p_id uuid,p_version int,p_ajuste int default 0,p_motivo text default '') returns boolean language sql as
  $f$select exists(select 1 from jsonb_array_elements('[]'::jsonb) elemento(value) where jsonb_array_length(coalesce(elemento.value->'motor'->'progreso','[]'))>0)$f$;
 ${funcion}`);
 await db.exec(readFileSync(new URL('../supabase/migrations/20261130181829_vida_objetos.sql',import.meta.url),'utf8'));
 assert.match((await db.query("select pg_get_functiondef('private.encuentro_aprobar(uuid,integer,integer,text)'::regprocedure) d")).rows[0].d,/vida_objetos/,'la aprobación también confirma si cambió la vida de un objeto');
 await db.query("insert into perfiles values($1,'KUROI')",[gm]);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[gm]);
 await db.query("insert into personajes(id) values(1),(2)");
 await db.query("insert into inventario_jugador(id,personaje_id,stats) values($1,1,'{\"armadura\":2}'),($2,2,'{}')",[pieza,ajena]);
 const datos={fase:'finalizado',miembros:[{id:'k',personaje_id:'1',vida_objetos:{[pieza]:17,[ajena]:3,'no-existe':4}},{id:'npc',vida_objetos:{[pieza]:1}}]};
 await db.query('insert into combates_yugen(id,creador_id,datos) values($1,$2,$3)',[bid,gm,datos]);
 await db.query('select public.combate_confirmar_progreso($1,1)',[bid]);
 const filas=Object.fromEntries((await db.query('select id,stats from inventario_jugador')).rows.map(r=>[r.id,r.stats]));
 assert.deepEqual(filas[pieza],{armadura:2,vida_objeto_actual:17},'la vida se guarda en la instancia y conserva sus stats');
 assert.deepEqual(filas[ajena],{},'nunca escribe en la pieza de otro personaje');
 await db.query('select public.combate_confirmar_progreso($1,2)',[bid]);
 assert.equal((await db.query('select stats from inventario_jugador where id=$1',[pieza])).rows[0].stats.vida_objeto_actual,17,'confirmar otra vez no cambia nada');
 console.log('vida de objetos: ok');
}finally{await db.close();}
