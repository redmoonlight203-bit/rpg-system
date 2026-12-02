import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

// Nivel del Rei-Gan elegido en la ficha de la Forja: encuentros y cuerpos de campaña.
const db = new PGlite();
const uuid = n => `00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const [jugador, gm, rei, cuatro, otro, humano] = [1,2,3,4,5,6].map(uuid);
const migracion = f => readFileSync(new URL('../supabase/migrations/'+f, import.meta.url), 'utf8');
const como = async (id, rol) => {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.rol',$2,false)", [id, rol]);
  await db.exec('set role authenticated');
};
try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema private; create schema auth;
    grant usage on schema private, auth to authenticated;
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create function private.tienda_es_gm() returns boolean language sql stable as
      'select coalesce(current_setting(''request.jwt.claim.rol'',true)=''GM'',false)';
    create table public.forja_maestra(id uuid primary key, nombre text, estado text default 'aprobado', tipo_creacion text,
      tipo text, personal_de uuid, ligado_al_alma boolean default false, stats jsonb default '{}', imagen_url text,
      configuracion_dados jsonb default '[]', reglas jsonb default '[]', requisitos_uso jsonb, niveles_creacion jsonb);
    create table public.personajes(id bigint primary key, user_id uuid, forja_origen_id uuid);
    create table public.inventario_jugador(id uuid primary key default gen_random_uuid(), personaje_id bigint,
      forja_id uuid, configuracion jsonb);
    create table private.progreso_creaciones(copia_id uuid primary key, puntos integer, elecciones jsonb default '{}');
    create function public.forja_cumple_requisitos(r jsonb, raza text, s jsonb) returns boolean language sql stable as
      'select r->''razas'' ? raza';
    grant select, update on public.forja_maestra to authenticated;
  `);
  await db.exec(migracion('20261202150000_niveles_heredados_forja.sql'));

  const niveles = {inicial:1, visible_desde:5, niveles:[1,2,3,4,5,6,7,8,9,10].map((nivel,i)=>({nivel,meta:[0,4,10,20,35,60,140,400,1800,7500][i]}))};
  const efectos = [{id:'abrir',transformacion:{etapas:[{nombre:'Despertado',nivel_creacion_minimo:5},{nombre:'Cristalizado',nivel_creacion_minimo:8}]}}];
  await db.query(`insert into public.forja_maestra(id,nombre,tipo_creacion,tipo,requisitos_uso,niveles_creacion,configuracion_dados) values
    ($1,'Rei-Gan','habilidad','habilidades','{"razas":["kuro"],"herencia":true}',$5,$6),
    ($2,'Cuatro Kuro','personaje','kuro',null,null,'[]'),($3,'Otro Kuro','personaje','kuro',null,null,'[]'),
    ($4,'Humano','personaje','humano',null,null,'[]')`, [rei, cuatro, otro, humano, niveles, JSON.stringify(efectos)]);

  const preparar = async forja => (await db.query(
    "select private.forja_preparar_rei_gan(jsonb_build_object('tipo_creacion','personaje','raza',f.tipo),f.id)#>'{progresion,avance}' a from public.forja_maestra f where f.id=$1",
    [forja])).rows[0].a?.[rei]?.puntos;
  assert.equal(await preparar(cuatro), 7500, 'Sin elección, Cuatro conserva la demostración completa.');
  assert.equal(await preparar(otro), 0);
  assert.equal(await preparar(humano), undefined);

  await como(jugador, 'REENCARNADO');
  await assert.rejects(db.query('select public.gm_forja_fijar_nivel_heredado($1,$2,8)', [cuatro, rei]), /Solo el GM/);
  await como(gm, 'GM');
  let lista = (await db.query('select public.gm_forja_niveles_heredados($1) r', [cuatro])).rows[0].r;
  assert.equal(lista.length, 1);
  assert.equal(lista[0].nivel, null);
  assert.equal(lista[0].por_defecto, 10);
  assert.equal(lista[0].fases.length, 2);
  assert.deepEqual((await db.query('select public.gm_forja_niveles_heredados($1) r', [humano])).rows[0].r, []);
  await assert.rejects(db.query('select public.gm_forja_fijar_nivel_heredado($1,$2,8)', [humano, rei]), /no hereda/);
  await assert.rejects(db.query('select public.gm_forja_fijar_nivel_heredado($1,$2,11)', [cuatro, rei]), /no existe/);
  await db.query('select public.gm_forja_fijar_nivel_heredado($1,$2,8)', [cuatro, rei]);
  await db.query('select public.gm_forja_fijar_nivel_heredado($1,$2,6)', [otro, rei]);
  assert.equal((await db.query('select public.gm_forja_niveles_heredados($1) r', [cuatro])).rows[0].r[0].nivel, 8);
  await db.exec('reset role');
  assert.equal(await preparar(cuatro), 400);
  assert.equal(await preparar(otro), 60);

  // Un cuerpo de campaña creado desde la ficha hereda la copia con ese nivel.
  await db.query('insert into public.personajes values(1,$1,$2),(2,$1,null)', [jugador, cuatro]);
  await db.query(`insert into public.inventario_jugador(personaje_id,forja_id,configuracion) values
    (1,$1,'{"heredada":true}'),(2,$1,'{"heredada":true}')`, [rei]);
  const puntos = (await db.query(`select i.personaje_id, g.puntos from public.inventario_jugador i
    left join private.progreso_creaciones g on g.copia_id=i.id order by 1`)).rows;
  assert.deepEqual(puntos, [{personaje_id:1, puntos:400}, {personaje_id:2, puntos:null}]);
  // La marca puede llegar en una actualización posterior; el progreso ya ganado no se sobrescribe.
  await db.exec(`update private.progreso_creaciones set puntos=7500;
    update public.inventario_jugador set configuracion=configuracion||'{"x":1}'`);
  assert.equal((await db.query('select max(puntos) m from private.progreso_creaciones')).rows[0].m, 7500);

  // Volver al valor por defecto.
  await como(gm, 'GM');
  await db.query('select public.gm_forja_fijar_nivel_heredado($1,$2,null)', [cuatro, rei]);
  await db.exec('reset role');
  assert.equal(await preparar(cuatro), 7500);
  console.log('PostgreSQL: nivel heredado elegido en la ficha de la Forja.');
} finally { await db.close(); }
