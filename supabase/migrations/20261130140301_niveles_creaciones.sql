begin;

alter table public.forja_maestra add column niveles_creacion jsonb;
alter table public.forja_maestra add constraint forja_niveles_creacion check (
  niveles_creacion is null or (
    tipo_creacion in ('personaje','habilidad','pasiva','objeto')
    and jsonb_typeof(niveles_creacion) = 'object'
    and octet_length(niveles_creacion::text) <= 100000
  )
);

-- El identificador de inventario acompaña al objeto si se presta o transfiere.
create table private.progreso_creaciones (
  copia_id uuid primary key references public.inventario_jugador(id) on delete cascade,
  puntos integer not null default 0 check (puntos between 0 and 100000),
  elecciones jsonb not null default '{}' check (jsonb_typeof(elecciones) = 'object')
);
alter table private.progreso_creaciones enable row level security;
revoke all on private.progreso_creaciones from public, anon, authenticated;

create function private.forja_validar_niveles() returns trigger
language plpgsql set search_path='' as $$
declare
  fila jsonb; tramo jsonb; rama jsonb; campo text; valor jsonb; clave text; ref text;
  n numeric; meta numeric; anterior numeric:=0; meta_anterior numeric:=-1; ramas text[];
  es_monstruo boolean:=new.tipo_creacion='personaje';
begin
  if new.niveles_creacion is null then return new; end if;
  if jsonb_typeof(new.niveles_creacion->'niveles') is distinct from 'array' then
    raise exception 'Configura los niveles de esta creación.';
  end if;
  if jsonb_array_length(new.niveles_creacion->'niveles') not between 1 and 30 then
    raise exception 'Configura de 1 a 30 niveles.';
  end if;
  if es_monstruo then
    if not new.es_grupo or new.niveles_creacion ? 'evento' then raise exception 'Los niveles de una especie se determinan al desplegarla.'; end if;
  elsif coalesce(new.niveles_creacion->>'evento','') not in ('uso','reaccion','proteger','activar_regla','recibir_dano','matar','fin_combate') then
    raise exception 'Elige el evento que da progreso.';
  end if;
  for fila in select value from jsonb_array_elements(new.niveles_creacion->'niveles') loop
    if jsonb_typeof(fila->'nivel') is distinct from 'number' then raise exception 'Nivel inválido.'; end if;
    n:=(fila->>'nivel')::numeric;
    if n<>trunc(n) or n<=anterior or n>(case when es_monstruo then coalesce(new.nivel_maximo,20) else 100 end) or (anterior=0 and n<>1) then
      raise exception 'Los niveles empiezan en 1 y deben aumentar sin superar el máximo.';
    end if;
    anterior:=n;
    if not es_monstruo then
      if jsonb_typeof(fila->'meta') is distinct from 'number' then raise exception 'Meta inválida.'; end if;
      meta:=(fila->>'meta')::numeric;
      if meta<>trunc(meta) or meta<=meta_anterior or meta>100000 or (n=1 and meta<>0) then raise exception 'Las metas acumuladas deben aumentar a partir de 0.'; end if;
      meta_anterior:=meta;
    end if;
    if jsonb_typeof(coalesce(fila->'evoluciones','[]'))<>'array' then raise exception 'Evoluciones inválidas.'; end if;
    if jsonb_array_length(coalesce(fila->'evoluciones','[]'))>(case when es_monstruo then 0 else 6 end) then raise exception 'Demasiadas evoluciones por nivel.'; end if;
    ramas:='{}';
    for rama in select value from jsonb_array_elements(coalesce(fila->'evoluciones','[]')) loop
      ref:=coalesce(rama->>'id','');
      if ref !~ '^[0-9a-f-]{36}$' or ref=any(ramas) or length(btrim(coalesce(rama->>'nombre',''))) not between 1 and 100 then
        raise exception 'Cada evolución necesita un nombre e identificador propios.';
      end if;
      ramas:=array_append(ramas,ref);
    end loop;
    for tramo in select value from jsonb_array_elements(jsonb_build_array(fila)||coalesce(fila->'evoluciones','[]')) loop
      foreach campo in array array['acciones','habilidades','pasivas','ensena'] loop
        if jsonb_typeof(coalesce(tramo->campo,'[]'))<>'array' then raise exception 'Desbloqueos inválidos.'; end if;
        if jsonb_array_length(coalesce(tramo->campo,'[]'))>(case when campo='acciones' then 60 else 20 end) then raise exception 'Demasiados desbloqueos del mismo tipo.'; end if;
        for ref in select value from jsonb_array_elements_text(coalesce(tramo->campo,'[]')) loop
          if campo='acciones' then
            if not exists(select 1 from jsonb_array_elements(new.configuracion_dados) e where e->>'id'=ref) then raise exception 'Una acción de nivel ya no existe.'; end if;
          elsif ref is null or ref !~ '^[0-9a-f-]{36}$' or (campo='ensena' and new.tipo_creacion<>'habilidad') or not exists(
            select 1 from public.forja_maestra f where f.id=ref::uuid and f.id<>new.id and f.estado='aprobado'
              and not coalesce(f.ligado_al_alma,false) and f.personal_de is null
              and f.tipo_creacion=case when campo='pasivas' then 'pasiva' else 'habilidad' end
          ) then raise exception 'Un desbloqueo enlazado ya no está disponible.';
          end if;
        end loop;
      end loop;
      if jsonb_typeof(coalesce(tramo->'stats','{}'))<>'object' then raise exception 'Bonos inválidos.'; end if;
      for clave,valor in select * from jsonb_each(coalesce(tramo->'stats','{}')) loop
        if clave !~ '^[a-z_][a-z0-9_]{0,63}$' or clave in ('nivel','exp_total','experiencia')
           or jsonb_typeof(valor)<>'number' or abs((valor::text)::numeric)>1000 then raise exception 'Bono de nivel inválido.'; end if;
      end loop;
    end loop;
  end loop;
  return new;
end;$$;
revoke all on function private.forja_validar_niveles() from public, anon, authenticated;
create trigger forja_validar_niveles before insert or update of niveles_creacion, configuracion_dados, tipo_creacion, nivel_maximo, es_grupo
on public.forja_maestra for each row execute function private.forja_validar_niveles();

create function private.progresion_preparar(personaje bigint, propietario uuid, config jsonb) returns jsonb
language sql stable set search_path='' as $$
  with copias as (
    select i.id, i.forja_id, f.niveles_creacion, p.puntos, p.elecciones
    from public.inventario_jugador i
    join public.forja_maestra f on f.id=i.forja_id and f.estado='aprobado' and f.niveles_creacion is not null
    left join private.progreso_creaciones p on p.copia_id=i.id
    where i.personaje_id=personaje and i.user_id=propietario and (
      f.tipo_creacion='objeto' or exists(
        select 1 from jsonb_array_elements(coalesce(config->'habilidades','[]')||coalesce(config->'pasivas','[]')) x where x->>'id'=i.id::text
      )
    )
  ), tramos as (
    select t.tramo from copias c
    cross join lateral jsonb_array_elements(c.niveles_creacion->'niveles') n
    cross join lateral jsonb_array_elements(jsonb_build_array(n)||coalesce(n->'evoluciones','[]')) t(tramo)
  ), ids as (
    select forja_id as id from copias
    union
    select d.id::uuid from tramos t
    cross join lateral jsonb_array_elements_text(coalesce(t.tramo->'habilidades','[]')||coalesce(t.tramo->'pasivas','[]')||coalesce(t.tramo->'ensena','[]')) d(id)
    where d.id ~ '^[0-9a-f-]{36}$'
  )
  select case when exists(select 1 from copias) then jsonb_build_object(
    'copias',(select jsonb_object_agg(c.id,c.forja_id) from copias c),
    'avance',coalesce((select jsonb_object_agg(c.id,jsonb_build_object('puntos',c.puntos,'elecciones',c.elecciones)) from copias c where c.puntos is not null),'{}'),
    'catalogo',(select jsonb_object_agg(f.id,jsonb_build_object(
      'id',f.id,'forja_id',f.id,'nombre',f.nombre,'tipo_creacion',f.tipo_creacion,'stats',coalesce(f.stats,'{}'),
      'niveles_creacion',f.niveles_creacion,'efectos',f.configuracion_dados,'reglas',f.reglas,'reglas_pasivas',f.reglas_pasivas,
      'imagen_url',f.imagen_url,'requisitos_uso',f.requisitos_uso,'configuracion_invocacion',f.configuracion_invocacion
    )) from public.forja_maestra f join ids on ids.id=f.id
      where f.estado='aprobado' and (exists(select 1 from copias c where c.forja_id=f.id) or (not coalesce(f.ligado_al_alma,false) and f.personal_de is null)))
  ) end;
$$;
revoke all on function private.progresion_preparar(bigint,uuid,jsonb) from public, anon, authenticated;

-- Agregar la instantánea a la preparación central del jugador, también usada al entrar con su party.
do $$
declare d text; marca text:=$marca$ return jsonb_build_object('id',gen_random_uuid(),'forja_id',null,$marca$;
begin
  select pg_get_functiondef('yugen_interno.preparar_jugador(bigint)'::regprocedure) into d;
  if position(marca in d)=0 then raise exception 'No se encontró el punto de preparación de progresión.'; end if;
  execute replace(d,marca,
    ' config:=config||jsonb_strip_nulls(jsonb_build_object(''progresion'',private.progresion_preparar(p.id,p.user_id,config)));'||chr(10)||marca);
end;$$;

create function private.encuentro_guardar_progresion() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  m jsonb; p public.personajes%rowtype; copia record; avance jsonb; config jsonb;
  recompensas jsonb; anterior private.progreso_creaciones%rowtype;
  meta integer; ganados integer; puntos integer; elegidas jsonb; fila jsonb; rama jsonb; elegida text;
begin
  if new.datos#>>'{politica,modo}' is distinct from 'oficial' then return new; end if;
  for m in select value from jsonb_array_elements(new.datos->'miembros')
    where value->>'personaje_id' ~ '^[0-9]{1,18}$' and not value ? 'invocacion' and not value ? 'etapa_historica' and value#>'{configuracion,progresion}' is not null
    order by value->>'personaje_id',value->>'id'
  loop
    select * into p from public.personajes where id=(m->>'personaje_id')::bigint for update;
    if not found then continue; end if;
    for copia in
      select i.id,i.forja_id from public.inventario_jugador i
      where i.personaje_id=p.id and i.user_id=p.user_id
        and m#>array['configuracion','progresion','copias'] ->> i.id::text=i.forja_id::text
      order by i.id for update
    loop
      config:=m#>array['configuracion','progresion','catalogo',copia.forja_id::text,'niveles_creacion'];
      if jsonb_typeof(config->'niveles') is distinct from 'array' then continue; end if;
      avance:=m#>array['configuracion','progresion','avance',copia.id::text];
      meta:=coalesce((config#>>'{niveles,-1,meta}')::integer,0);
      ganados:=greatest(0,least(meta,coalesce((avance->>'ganados')::integer,0)));
      select * into anterior from private.progreso_creaciones where copia_id=copia.id;
      puntos:=least(greatest(meta,coalesce(anterior.puntos,0)),coalesce(anterior.puntos,0)+ganados);
      elegidas:=coalesce(anterior.elecciones,'{}');
      recompensas:='[]';
      for fila in select value from jsonb_array_elements(config->'niveles') loop
        if puntos < (fila->>'meta')::integer then exit; end if;
        recompensas:=recompensas||coalesce(fila->'ensena','[]');
        if jsonb_array_length(coalesce(fila->'evoluciones','[]'))=0 then continue; end if;
        elegida:=coalesce(elegidas->>(fila->>'nivel'),avance->'elecciones'->>(fila->>'nivel'));
        select value into rama from jsonb_array_elements(fila->'evoluciones') where value->>'id'=elegida limit 1;
        if not found then exit; end if;
        elegidas:=elegidas||jsonb_build_object(fila->>'nivel',elegida);
        recompensas:=recompensas||coalesce(rama->'ensena','[]');
      end loop;
      if ganados>0 or elegidas is distinct from coalesce(anterior.elecciones,'{}') then
        insert into private.progreso_creaciones(copia_id,puntos,elecciones) values(copia.id,puntos,elegidas)
        on conflict(copia_id) do update set puntos=excluded.puntos,elecciones=excluded.elecciones;
      end if;
      insert into public.inventario_jugador(user_id,personaje_id,forja_id,nombre,tipo,descripcion,imagen_url,clase,stats,ligado_al_alma,es_activo,slot_tipo,motivo_entrega,configuracion)
      select p.user_id,p.id,f.id,f.nombre,'habilidad',f.descripcion,f.imagen_url,f.clase,f.stats,false,true,'ninguno','Progresión de habilidad',
        jsonb_build_object('tipo_creacion','habilidad','efectos',f.configuracion_dados,'reglas',f.reglas,'reglas_pasivas',f.reglas_pasivas,
          'requisitos_uso',f.requisitos_uso,'configuracion_invocacion',f.configuracion_invocacion)
      from public.forja_maestra f
      where f.tipo_creacion='habilidad' and f.estado='aprobado' and not coalesce(f.ligado_al_alma,false) and f.personal_de is null
        and recompensas ? f.id::text
        and not exists(select 1 from public.inventario_jugador i where i.personaje_id=p.id and i.forja_id=f.id);
    end loop;
  end loop;
  return new;
end;$$;
revoke all on function private.encuentro_guardar_progresion() from public, anon, authenticated;
create trigger guardar_progresion after update of aprobado on public.resultados_encuentro
for each row when (new.aprobado and not old.aprobado) execute function private.encuentro_guardar_progresion();

notify pgrst,'reload schema';
commit;
