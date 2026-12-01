import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const db = new PGlite();
const uuid = n => `00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const [dana, eli, habilidad, regalo, rama, otraRama, usuario] = [1,2,3,4,5,6,7].map(uuid);
const path = '../supabase/migrations/20261130140301_niveles_creaciones.sql';
const latencia = '../supabase/migrations/20261201143506_progresion_latente_de_creaciones.sql';
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema private;
    create schema yugen_interno;
    create schema auth;
    grant usage on schema private to authenticated;
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create function private.tienda_es_gm() returns boolean language sql stable as
      'select coalesce(current_setting(''request.jwt.claim.rol'',true)=''GM'',false)';
    create table public.personajes(id bigint primary key, user_id uuid);
    create table public.forja_maestra(
      id uuid primary key, nombre text, estado text default 'aprobado', tipo_creacion text, personal_de uuid,
      es_grupo boolean default false, nivel_maximo int default 20, ligado_al_alma boolean default false,
      descripcion text, imagen_url text, clase text, stats jsonb default '{}', configuracion_dados jsonb default '[]',
      reglas jsonb default '[]', reglas_pasivas jsonb default '[]', requisitos_uso jsonb, configuracion_invocacion jsonb
    );
    create table public.inventario_jugador(
      id uuid primary key default gen_random_uuid(), user_id uuid, personaje_id bigint, forja_id uuid, nombre text,
      tipo text, descripcion text, imagen_url text, clase text, stats jsonb, ligado_al_alma boolean,
      es_activo boolean, slot_tipo text, motivo_entrega text, configuracion jsonb
    );
    create table public.resultados_encuentro(id int primary key, datos jsonb, aprobado boolean default false);
    create function yugen_interno.preparar_jugador(p_personaje bigint) returns jsonb language plpgsql as $$
    declare p public.personajes%rowtype; config jsonb;
    begin
      select * into p from public.personajes where id=p_personaje;
      config:=jsonb_build_object('habilidades',(select jsonb_agg(jsonb_build_object('id',i.id))
        from public.inventario_jugador i where i.personaje_id=p_personaje));
      return jsonb_build_object('id',gen_random_uuid(),'forja_id',null,'configuracion',config);
    end;$$;
  `);
  await db.exec(readFileSync(new URL(path,import.meta.url),'utf8'));
  await db.query('insert into public.personajes values(1,$1),(2,$1)',[usuario]);
  await db.query("insert into public.forja_maestra(id,nombre,tipo_creacion) values($1,'Corte lunar','habilidad'),($2,'Filo','habilidad')",[regalo,habilidad]);
  const config={evento:'uso',niveles:[
    {nivel:1,meta:0},
    {nivel:2,meta:2,evoluciones:[{id:rama,nombre:'Lunar',ensena:[regalo]},{id:otraRama,nombre:'Solar'}]},
  ]};
  await assert.rejects(db.query('update public.forja_maestra set niveles_creacion=$1 where id=$2',
    [{...config,niveles:[{nivel:2,meta:0}]},habilidad]),/empiezan en 1/);
  await db.query('update public.forja_maestra set niveles_creacion=$1 where id=$2',[config,habilidad]);
  await db.query('insert into public.inventario_jugador(id,user_id,personaje_id,forja_id) values($1,$2,1,$3),($4,$2,2,$3)',[dana,usuario,habilidad,eli]);

  const preparar = async id => (await db.query("select yugen_interno.preparar_jugador($1)#>'{configuracion,progresion}' as p",[id])).rows[0].p;
  const original = await preparar(1);
  assert.deepEqual(original.copias,{[dana]:habilidad});
  assert.equal(original.catalogo[regalo].nombre,'Corte lunar');
  const snapshot = (p, modo) => ({politica:{modo},miembros:[{personaje_id:'1',configuracion:{progresion:p}}]});
  const aprobar = async (id, p, modo='oficial') => {
    await db.query('insert into public.resultados_encuentro(id,datos) values($1,$2)',[id,snapshot(p,modo)]);
    await db.query('update public.resultados_encuentro set aprobado=true where id=$1',[id]);
  };
  const cambio={...original,avance:{[dana]:{puntos:2,ganados:2,elecciones:{2:rama}},[eli]:{puntos:2,ganados:2}}};
  await aprobar(1,cambio,'entrenamiento');
  assert.deepEqual((await preparar(1)).avance,{});
  await aprobar(2,cambio);
  await db.exec('update public.resultados_encuentro set aprobado=true where id=2');
  assert.deepEqual((await preparar(1)).avance[dana],{puntos:2,elecciones:{2:rama}});
  assert.deepEqual((await preparar(2)).avance,{});
  await aprobar(3,{...original,avance:{[dana]:{puntos:2,ganados:0,elecciones:{2:otraRama}}}});
  assert.deepEqual((await preparar(1)).avance[dana],{puntos:2,elecciones:{2:rama}});
  const aprendidas = await db.query('select personaje_id from public.inventario_jugador where forja_id=$1',[regalo]);
  assert.deepEqual(aprendidas.rows,[{personaje_id:1}]);
  assert.equal((await db.query("select has_table_privilege('authenticated','private.progreso_creaciones','UPDATE') as permitida")).rows[0].permitida,false);
  await db.exec(`
    alter table public.personajes add column estado_vida text default 'vivo';
    alter table public.personajes add column estado_aprobacion text default 'aprobado';
    alter table public.personajes add column linaje_habilitado boolean default true;
    alter table public.forja_maestra add column tipo text default 'habilidad';
    create table public.clanes(id uuid,nombre text);
    create table public.clan_miembros(clan_id uuid,personaje_id bigint);
    create function private.herencia_cumple(jsonb,bigint) returns boolean language sql stable as
      'select coalesce(($1->>''herencia'')::boolean,false) and linaje_habilitado from public.personajes where id=$2';
    alter table public.forja_maestra enable row level security;
    alter table public.inventario_jugador enable row level security;
    grant select on public.forja_maestra,public.inventario_jugador to authenticated;
    create policy base_forja on public.forja_maestra for select to authenticated using(true);
    create policy base_inventario on public.inventario_jugador for select to authenticated using(true);
  `);
  await db.exec(readFileSync(new URL(latencia,import.meta.url),'utf8'));
  const ojo=uuid(8),copiaOjo=uuid(9);
  const niveles={inicial:0,visible_desde:5,evento:'fin_combate',tope_encuentro:15,
    niveles:[{nivel:0,meta:0},{nivel:1,meta:4},{nivel:5,meta:60}],
    eventos:[{evento:'fin_combate',puntos:3,maximo:1}]};
  await db.query("insert into public.forja_maestra(id,nombre,tipo_creacion,niveles_creacion,requisitos_uso) values($1,'Ojo','habilidad',$2,$3)",[ojo,niveles,{herencia:true,razas:['Kuro']}]);
  await db.query('insert into public.inventario_jugador(id,user_id,personaje_id,forja_id,es_activo,configuracion) values($1,$2,1,$3,true,$4)',
    [copiaOjo,usuario,ojo,{heredada:true}]);
  await db.query('insert into private.progreso_creaciones(copia_id,puntos) values($1,59)',[copiaOjo]);
  const visible=async(rol='REENCARNADO')=>{
    await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.rol',$2,false)",[usuario,rol]);
    await db.exec("set role authenticated");
    try{
      return (await db.query(`select exists(select 1 from public.forja_maestra where id=$1) as ficha,
        exists(select 1 from public.inventario_jugador where id=$2) as copia,
        exists(select 1 from public.forja_maestra where id=$3) as normal`,[ojo,copiaOjo,regalo])).rows[0];
    }finally{await db.exec('reset role');}
  };
  assert.deepEqual(await visible(),{ficha:false,copia:false,normal:true});
  assert.deepEqual(await visible('GM'),{ficha:true,copia:true,normal:true});
  await db.query('update private.progreso_creaciones set puntos=60 where copia_id=$1',[copiaOjo]);
  assert.deepEqual(await visible(),{ficha:true,copia:true,normal:true});
  await db.exec('update public.personajes set linaje_habilitado=false where id=1; select private.herencia_sincronizar(1)');
  assert.deepEqual(await visible(),{ficha:false,copia:false,normal:true});
  await db.exec('update public.personajes set linaje_habilitado=true where id=1; select private.herencia_sincronizar(1)');
  assert.deepEqual(await visible(),{ficha:true,copia:true,normal:true});
  const instancia=(await db.query('select id from public.inventario_jugador where forja_id=$1 and personaje_id=1',[ojo])).rows;
  assert.deepEqual(instancia,[{id:copiaOjo}]);
  assert.equal((await db.query('select puntos from private.progreso_creaciones where copia_id=$1',[copiaOjo])).rows[0].puntos,60);
  console.log('PostgreSQL: permisos, progreso y copia heredada estable tras cambiar de linaje.');
} finally { await db.close(); }
