import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

// Herencia por linaje que conserva el nivel, nivel elegido por el GM y fases secretas para el jugador.
const db = new PGlite();
const uuid = n => `00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const [jugador, gm, ojo, regalo, ajena] = [1,2,3,4,5].map(uuid);
const migracion = f => readFileSync(new URL('../supabase/migrations/'+f, import.meta.url), 'utf8');
const como = async (id, rol) => {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.rol',$2,false)", [id, rol]);
  await db.exec('set role authenticated');
};
try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema private; create schema yugen_interno; create schema auth;
    grant usage on schema private, auth to authenticated;
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create function private.tienda_es_gm() returns boolean language sql stable as
      'select coalesce(current_setting(''request.jwt.claim.rol'',true)=''GM'',false)';
    create table public.personajes(id bigint primary key, user_id uuid, raza text,
      estado_vida text default 'vivo', estado_aprobacion text default 'aprobado');
    create table public.forja_maestra(
      id uuid primary key, nombre text, estado text default 'aprobado', tipo_creacion text, tipo text default 'habilidad',
      personal_de uuid, es_grupo boolean default false, nivel_maximo int default 20, ligado_al_alma boolean default false,
      descripcion text, imagen_url text, clase text, stats jsonb default '{}', configuracion_dados jsonb default '[]',
      reglas jsonb default '[]', reglas_pasivas jsonb default '[]', requisitos_uso jsonb, configuracion_invocacion jsonb);
    create table public.inventario_jugador(
      id uuid primary key default gen_random_uuid(), user_id uuid, personaje_id bigint, forja_id uuid, nombre text,
      tipo text, descripcion text, imagen_url text, clase text, stats jsonb, ligado_al_alma boolean,
      es_activo boolean, slot_tipo text, motivo_entrega text, configuracion jsonb);
    create table public.resultados_encuentro(id int primary key, datos jsonb, aprobado boolean default false);
    create table public.clanes(id uuid, nombre text);
    create table public.clan_miembros(clan_id uuid, personaje_id bigint);
    create function yugen_interno.preparar_jugador(p_personaje bigint) returns jsonb language plpgsql as $$
    declare p public.personajes%rowtype; config jsonb:='{}';
    begin
      select * into p from public.personajes where id=p_personaje;
      return jsonb_build_object('id',gen_random_uuid(),'forja_id',null,'configuracion',config);
    end;$$;
    -- El linaje se reduce a la raza para esta prueba.
    create function private.herencia_cumple(r jsonb, p bigint) returns boolean language sql stable as
      'select coalesce((r->>''herencia'')::boolean,false) and exists(select 1 from public.personajes x where x.id=p and r->''razas'' ? x.raza)';
    alter table public.forja_maestra enable row level security;
    alter table public.inventario_jugador enable row level security;
    grant select on public.forja_maestra, public.inventario_jugador, public.personajes to authenticated;
    create policy base_forja on public.forja_maestra for select to authenticated using(true);
    create policy base_inventario on public.inventario_jugador for select to authenticated using(true);
  `);
  await db.exec(migracion('20261130140301_niveles_creaciones.sql'));
  await db.exec(migracion('20261201143506_progresion_latente_de_creaciones.sql'));
  await db.exec(migracion('20261201200000_herencias_al_crear_personaje.sql').replace(/do \$equipo\$[\s\S]*?\$equipo\$;/, ''));
  await db.exec(migracion('20261202120000_niveles_heredados_gm.sql'));

  await db.query("insert into public.forja_maestra(id,nombre,tipo_creacion) values($1,'Memoria ocular','habilidad')", [regalo]);
  const niveles = {inicial:0, visible_desde:5, evento:'fin_combate',
    niveles:[{nivel:0,meta:0},{nivel:1,meta:4},{nivel:5,meta:60},{nivel:8,meta:1800,ensena:[regalo]},{nivel:10,meta:40000}]};
  const efectos = [{id:'abrir',nombre:'Abrir',efecto:'transformacion',transformacion:{id:'ojo',etapas:[
    {id:'a',nombre:'Despertado',nivel_creacion_minimo:5,stats:{fase:1}},
    {id:'b',nombre:'Cristalizado',nivel_creacion_minimo:8,stats:{fase:2}},
    {id:'c',nombre:'Marchitado',nivel_creacion_minimo:10,stats:{fase:3}}]}}];
  await db.query(`insert into public.forja_maestra(id,nombre,tipo_creacion,niveles_creacion,requisitos_uso,configuracion_dados)
    values($1,'Ojo','habilidad',$2,'{"herencia":true,"razas":["kuro"]}',$3)`, [ojo, niveles, JSON.stringify(efectos)]);
  await db.query("insert into public.personajes(id,user_id,raza) values(1,$1,'kuro'),(2,$1,'humano')", [jugador]);
  await db.exec('select private.herencia_sincronizar(1); select private.herencia_sincronizar(2);');
  const copia = (await db.query('select id from public.inventario_jugador where personaje_id=1 and forja_id=$1', [ojo])).rows[0]?.id;
  assert.ok(copia, 'El Kuro hereda el ojo por su raza.');
  assert.equal((await db.query('select count(*)::int n from public.inventario_jugador where personaje_id=2')).rows[0].n, 0);

  // El jugador no sabe que lo tiene; el GM sí, y elige su nivel.
  await como(jugador, 'REENCARNADO');
  assert.equal((await db.query('select count(*)::int n from public.inventario_jugador where id=$1', [copia])).rows[0].n, 0);
  assert.deepEqual((await db.query('select public.creaciones_mis_niveles(1) r')).rows[0].r, {});
  await assert.rejects(db.query('select public.gm_fijar_nivel_creacion($1,8)', [copia]), /Solo el GM/);
  await assert.rejects(db.query('select public.gm_niveles_creaciones(1)'), /Solo el GM/);

  await como(gm, 'GM');
  let lista = (await db.query('select public.gm_niveles_creaciones(1) r')).rows[0].r;
  assert.equal(lista.length, 1);
  assert.equal(lista[0].nivel, 0);
  assert.equal(lista[0].heredada, true);
  assert.deepEqual(lista[0].fases.map(f => f.nivel), [5, 8, 10]);
  await assert.rejects(db.query('select public.gm_fijar_nivel_creacion($1,7)', [copia]), /no existe/);
  assert.equal((await db.query('select public.gm_fijar_nivel_creacion($1,8) r', [copia])).rows[0].r.nivel, 8);
  lista = (await db.query('select public.gm_niveles_creaciones(1) r')).rows[0].r;
  assert.equal(lista[0].nivel, 8);
  assert.equal(lista[0].puntos, 1800);
  assert.equal((await db.query('select count(*)::int n from public.inventario_jugador where personaje_id=1 and forja_id=$1', [regalo])).rows[0].n, 1,
    'Alcanzar el nivel enseña sus habilidades.');

  await como(jugador, 'REENCARNADO');
  assert.equal((await db.query('select count(*)::int n from public.inventario_jugador where id=$1', [copia])).rows[0].n, 1);
  assert.deepEqual((await db.query('select public.creaciones_mis_niveles(1) r')).rows[0].r, {[copia]: 8});
  await db.exec('reset role');

  // Apagar el poder no lo oculta: el jugador puede volver a encenderlo.
  await db.query('update public.inventario_jugador set es_activo=false where id=$1', [copia]);
  await como(jugador, 'REENCARNADO');
  assert.equal((await db.query('select count(*)::int n from public.inventario_jugador where id=$1', [copia])).rows[0].n, 1);
  await db.exec('reset role');
  await db.query('update public.inventario_jugador set es_activo=true where id=$1', [copia]);

  // Perder el linaje suspende la copia sin borrar su nivel; recuperarlo la devuelve intacta.
  await db.exec("update public.personajes set raza='humano' where id=1; select private.herencia_sincronizar(1);");
  let fila = (await db.query('select es_activo, configuracion from public.inventario_jugador where id=$1', [copia])).rows[0];
  assert.equal(fila.es_activo, false);
  assert.equal(fila.configuracion.herencia_suspendida, true);
  await db.query('update public.inventario_jugador set es_activo=true where id=$1', [copia]);
  assert.equal((await db.query('select es_activo from public.inventario_jugador where id=$1', [copia])).rows[0].es_activo, false,
    'Una copia suspendida no puede reactivarse sin cumplir la herencia.');
  await como(jugador, 'REENCARNADO');
  assert.equal((await db.query('select count(*)::int n from public.inventario_jugador where id=$1', [copia])).rows[0].n, 0);
  await db.exec("reset role; update public.personajes set raza='kuro' where id=1; select private.herencia_sincronizar(1);");
  fila = (await db.query('select es_activo, configuracion from public.inventario_jugador where id=$1', [copia])).rows[0];
  assert.equal(fila.es_activo, true);
  assert.equal(fila.configuracion.herencia_suspendida, undefined);
  assert.equal((await db.query('select puntos from private.progreso_creaciones where copia_id=$1', [copia])).rows[0].puntos, 1800);
  assert.equal((await db.query('select count(*)::int n from public.inventario_jugador where personaje_id=1 and forja_id=$1', [ojo])).rows[0].n, 1);

  // Una herencia sin niveles sigue retirándose al perder el linaje.
  await db.query(`insert into public.forja_maestra(id,nombre,tipo_creacion,requisitos_uso) values($1,'Marca','pasiva','{"herencia":true,"razas":["kuro"]}')`, [ajena]);
  await db.exec('select private.herencia_sincronizar(1)');
  assert.equal((await db.query('select count(*)::int n from public.inventario_jugador where personaje_id=1 and forja_id=$1', [ajena])).rows[0].n, 1);
  await db.exec("update public.personajes set raza='humano' where id=1; select private.herencia_sincronizar(1);");
  assert.equal((await db.query('select count(*)::int n from public.inventario_jugador where personaje_id=1 and forja_id=$1', [ajena])).rows[0].n, 0);
  console.log('PostgreSQL: herencia con nivel conservado, nivel fijado por el GM y revelación al jugador.');
} finally { await db.close(); }
