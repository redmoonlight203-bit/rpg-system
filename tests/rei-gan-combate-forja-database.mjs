import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {cargarDependencia as cargar} from './helpers/cargar-ts.mjs';

const {PGlite}=await import(process.env.FORJA_PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite();
const m=cargar('combate');
const rei=cargar('yunque-plantillas-rei-gan').PLANTILLAS_REI_GAN[0];
const idOjo=randomUUID();
const cuatro=randomUUID(), otroKuro=randomUUID(), humano=randomUUID();
const stats={vida:40,ph:12,fatiga:14,armadura:5,iniciativa:10};
const requisitos={razas:['kuro'],herencia:true};
const ficha=(id,nombre,raza)=>({id,forja_id:id,nombre,stats,configuracion:{tipo_creacion:'personaje',raza,stats_base:stats,habilidades:[]}});
const portador=ficha(cuatro,'Cuatro Kuro','kuro');
const entreno=randomUUID(), oficial=randomUUID();

try{
 await db.exec(`create role anon; create role authenticated; create schema private;
 grant usage on schema private to authenticated;
 create table public.forja_maestra(id uuid primary key,nombre text,tipo_creacion text,estado text default 'aprobado',
   personal_de uuid,ligado_al_alma boolean default false,requisitos_uso jsonb default '{}',
   niveles_creacion jsonb,stats jsonb default '{}',configuracion_dados jsonb default '[]',
   reglas jsonb default '[]',imagen_url text,ficha jsonb);
 create table public.combates_yugen(id uuid primary key,version integer,datos jsonb,updated_at timestamptz);
 grant select on public.forja_maestra to authenticated;
 create function public.forja_cumple_requisitos(r jsonb,raza text,stats jsonb) returns boolean
   language sql as $$select r->'razas' ? raza$$;
 create function private.alma_preparar_personaje(p_forja uuid) returns jsonb
 language plpgsql security definer set search_path='' as $$
 begin
   if current_setting('prueba.gm',true) is distinct from 'true' then raise exception 'Solo Kuroi puede preparar personajes.' using errcode='42501'; end if;
   return (select f.ficha from public.forja_maestra f where f.id=p_forja);
 end $$;
 create function public.combate_preparar_personaje(p_forja uuid) returns jsonb
 language sql security invoker set search_path='' as $$select private.alma_preparar_personaje(p_forja)$$;
 revoke all on function public.combate_preparar_personaje(uuid) from public,anon;
 grant execute on function public.combate_preparar_personaje(uuid) to authenticated;`);
 for(const p of [portador,ficha(otroKuro,'Otra Kuro','kuro'),ficha(humano,'Aldric','humano')]){
  await db.query('insert into forja_maestra(id,nombre,tipo_creacion,ficha) values($1,$2,\'personaje\',$3)',[p.id,p.nombre,JSON.stringify(p)]);
 }
 await db.query(`insert into forja_maestra(id,nombre,tipo_creacion,requisitos_uso,niveles_creacion,configuracion_dados)
  values($1,'Rei-Gan','habilidad',$2,$3,$4)`,[idOjo,JSON.stringify(requisitos),JSON.stringify(rei.niveles),JSON.stringify(rei.fragmentos.map(f=>f.datos))]);
 for(const [id,modo] of [[entreno,'entrenamiento'],[oficial,'oficial']]){
  await db.query('insert into combates_yugen values($1,7,$2,now())',[id,JSON.stringify({fase:'en_curso',ronda:3,actual:cuatro,politica:{modo},miembros:[{...portador,vida:17,ph:8,fatiga:2}]})]);
 }
 await db.exec(readFileSync(new URL('../supabase/migrations/20261201193000_rei_gan_en_combate_de_forja.sql',import.meta.url),'utf8'));
 const preparar=async id=>(await db.query('select public.combate_preparar_personaje($1) as ficha',[id])).rows[0].ficha;
 await db.exec('set role authenticated');
 await assert.rejects(preparar(cuatro),/Solo Kuroi/);
 await db.exec("set prueba.gm='true'");
 const f=await preparar(cuatro);
 assert.equal(f.configuracion.habilidades[0].id,idOjo);
 assert.equal(f.configuracion.progresion.avance[idOjo].puntos,40000);
 assert.equal((await preparar(otroKuro)).configuracion.progresion.avance[idOjo].puntos,0);
 assert.equal((await preparar(humano)).configuracion.habilidades.length,0);
 const dado=caras=>caras;
 let combate=m.agregar(m.nuevoCombate(),f,'jugador',dado);
 combate=m.agregar(combate,ficha(humano,'Aldric','humano'),'enemigo',()=>1);
 combate=m.iniciar(combate,dado);
 const abrir=m.acciones(combate.miembros[0]).find(a=>a.forma_destino==='despertado');
 assert.ok(abrir&&!abrir.bloqueada);
 combate=m.actuar(combate,cuatro,abrir.id,cuatro,dado);
 assert.equal(combate.miembros[0].transformacion.etapa_id,'despertado');

 await db.exec('reset role');
 const {rows}=await db.query('select id,version,datos from combates_yugen');
 const corregido=rows.find(r=>r.id===entreno);
 assert.equal(corregido.version,8);
 assert.equal(corregido.datos.ronda,3);
 assert.equal(corregido.datos.actual,cuatro);
 const actor=corregido.datos.miembros[0];
 assert.deepEqual([actor.vida,actor.ph,actor.fatiga],[17,8,2]);
 assert.equal(actor.configuracion.habilidades[0].id,idOjo);
 assert.equal(rows.find(r=>r.id===oficial).version,7);
 console.log('Combate de Forja: Cuatro activa su Rei-Gan; el entrenamiento abierto conserva su estado.');
}finally{await db.close();}
