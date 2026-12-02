-- Nivel de las habilidades heredadas con niveles (Rei-Gan) en las fichas de personaje de la Forja.
-- La ficha guarda {habilidad_id: nivel}. Se aplica a sus apariciones en encuentros
-- y a la copia heredada de un cuerpo de campaña creado desde esa ficha.
begin;
set local lock_timeout='5s';

alter table public.forja_maestra add column if not exists niveles_heredados jsonb not null default '{}';
alter table public.forja_maestra drop constraint if exists forja_niveles_heredados_objeto;
alter table public.forja_maestra add constraint forja_niveles_heredados_objeto
  check (jsonb_typeof(niveles_heredados)='object' and octet_length(niveles_heredados::text)<=4000);

-- Puntos exactos de un nivel, o null si ese nivel no existe.
create or replace function private.meta_de_nivel(config jsonb, p_nivel integer) returns integer
language sql immutable set search_path='' as $$
  select (n->>'meta')::integer from jsonb_array_elements(coalesce(config->'niveles','[]')) n
  where (n->>'nivel')::integer=p_nivel limit 1;
$$;
revoke all on function private.meta_de_nivel(jsonb,integer) from public,anon,authenticated;

-- Habilidades heredadas por linaje (sin clanes) que una ficha de la Forja cumple.
create or replace function private.forja_heredables(p_forja uuid) returns setof public.forja_maestra
language sql stable security definer set search_path='' as $$
  select h.* from public.forja_maestra pj
  join public.forja_maestra h on h.tipo_creacion in ('habilidad','pasiva') and h.estado='aprobado'
    and h.niveles_creacion is not null and h.personal_de is null and not coalesce(h.ligado_al_alma,false)
    and h.requisitos_uso->>'herencia'='true'
    and jsonb_array_length(coalesce(h.requisitos_uso->'razas','[]'))>0
    and jsonb_array_length(coalesce(h.requisitos_uso->'clanes','[]'))=0
    and public.forja_cumple_requisitos(h.requisitos_uso,pj.tipo,coalesce(pj.stats,'{}'))
  where pj.id=p_forja and pj.tipo_creacion='personaje'
  order by h.nombre;
$$;
revoke all on function private.forja_heredables(uuid) from public,anon,authenticated;

create or replace function private.gm_forja_niveles_heredados(p_forja uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare pj public.forja_maestra%rowtype;
begin
  if auth.uid() is null or not private.tienda_es_gm() then
    raise exception 'Solo el GM puede ver los niveles heredados.' using errcode='42501';
  end if;
  select * into pj from public.forja_maestra where id=p_forja and tipo_creacion='personaje';
  if not found then return '[]'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'habilidad_id',h.id,'nombre',h.nombre,'imagen_url',h.imagen_url,
      'nivel',(pj.niveles_heredados->>h.id::text)::integer,
      'por_defecto',case when pj.nombre='Cuatro Kuro' and h.nombre='Rei-Gan'
        then (h.niveles_creacion->'niveles'->-1->>'nivel')::integer
        else coalesce((h.niveles_creacion->>'inicial')::integer,1) end,
      'visible_desde',(h.niveles_creacion->>'visible_desde')::integer,
      'niveles',(select jsonb_agg((n->>'nivel')::integer) from jsonb_array_elements(h.niveles_creacion->'niveles') n),
      'fases',coalesce((select jsonb_agg(jsonb_build_object('nombre',et->>'nombre','nivel',(et->>'nivel_creacion_minimo')::integer)
          order by (et->>'nivel_creacion_minimo')::integer)
        from jsonb_array_elements(h.configuracion_dados) e
        cross join lateral jsonb_array_elements(coalesce(e#>'{transformacion,etapas}','[]')) et
        where et ? 'nivel_creacion_minimo'),'[]')
    ) order by h.nombre) from private.forja_heredables(p_forja) h),'[]');
end;$$;
revoke all on function private.gm_forja_niveles_heredados(uuid) from public,anon,authenticated;
grant execute on function private.gm_forja_niveles_heredados(uuid) to authenticated;
create or replace function public.gm_forja_niveles_heredados(p_forja uuid) returns jsonb
language sql stable security invoker set search_path='' as $$select private.gm_forja_niveles_heredados(p_forja)$$;
revoke all on function public.gm_forja_niveles_heredados(uuid) from public,anon;
grant execute on function public.gm_forja_niveles_heredados(uuid) to authenticated;

-- p_nivel null vuelve al valor por defecto.
create or replace function private.gm_forja_fijar_nivel_heredado(p_forja uuid, p_habilidad uuid, p_nivel integer) returns void
language plpgsql security definer set search_path='' as $$
declare h public.forja_maestra%rowtype;
begin
  if auth.uid() is null or not private.tienda_es_gm() then
    raise exception 'Solo el GM puede fijar niveles heredados.' using errcode='42501';
  end if;
  select * into h from private.forja_heredables(p_forja) x where x.id=p_habilidad;
  if not found then raise exception 'Esta ficha no hereda esa habilidad.'; end if;
  if p_nivel is not null and private.meta_de_nivel(h.niveles_creacion,p_nivel) is null then
    raise exception 'El nivel % no existe en %.',p_nivel,h.nombre;
  end if;
  update public.forja_maestra set niveles_heredados=case when p_nivel is null
      then niveles_heredados-p_habilidad::text
      else niveles_heredados||jsonb_build_object(p_habilidad::text,p_nivel) end
  where id=p_forja;
end;$$;
revoke all on function private.gm_forja_fijar_nivel_heredado(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function private.gm_forja_fijar_nivel_heredado(uuid,uuid,integer) to authenticated;
create or replace function public.gm_forja_fijar_nivel_heredado(p_forja uuid, p_habilidad uuid, p_nivel integer) returns void
language sql security invoker set search_path='' as $$select private.gm_forja_fijar_nivel_heredado(p_forja,p_habilidad,p_nivel)$$;
revoke all on function public.gm_forja_fijar_nivel_heredado(uuid,uuid,integer) from public,anon;
grant execute on function public.gm_forja_fijar_nivel_heredado(uuid,uuid,integer) to authenticated;

-- Apariciones de la Forja en encuentros: usa el nivel elegido en la ficha.
-- Sin elección: Cuatro conserva la demostración completa y los demás Kuros empiezan latentes.
create or replace function private.forja_preparar_rei_gan(p_config jsonb, p_forja uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare
  rei public.forja_maestra%rowtype;
  habilidades jsonb:=coalesce(p_config->'habilidades','[]');
  progreso jsonb:=coalesce(p_config->'progresion','{}');
  copias jsonb:=coalesce(progreso->'copias','{}');
  catalogo jsonb:=coalesce(progreso->'catalogo','{}');
  avance jsonb:=coalesce(progreso->'avance','{}');
  existente jsonb;
  fuente jsonb;
  copia_id text;
  puntos integer:=0;
  elegido integer;
begin
  if p_config->>'tipo_creacion' is distinct from 'personaje' then return p_config; end if;
  select f.* into rei from public.forja_maestra f
  where f.nombre='Rei-Gan' and f.tipo_creacion='habilidad' and f.estado='aprobado' and f.personal_de is null
    and f.niveles_creacion is not null and not f.ligado_al_alma
    and f.requisitos_uso @> '{"razas":["kuro"],"herencia":true}'::jsonb
    and jsonb_array_length(coalesce(f.requisitos_uso->'clanes','[]'))=0
    and public.forja_cumple_requisitos(f.requisitos_uso,p_config->>'raza',coalesce(p_config->'stats_base','{}'))
  order by f.id limit 1;
  if not found then return p_config; end if;

  select h into existente from jsonb_array_elements(habilidades) h
  where coalesce(h->>'forja_id',h->>'id')=rei.id::text limit 1;
  copia_id:=coalesce(existente->>'id',rei.id::text);
  fuente:=jsonb_build_object('id',rei.id,'forja_id',rei.id,'nombre',rei.nombre,'tipo_creacion','habilidad',
    'stats',rei.stats,'efectos',rei.configuracion_dados,'reglas',rei.reglas,
    'imagen_url',rei.imagen_url,'requisitos_uso',rei.requisitos_uso);
  if existente is null then habilidades:=habilidades||jsonb_build_array(fuente); end if;

  if not avance ? copia_id then
    select (pj.niveles_heredados->>rei.id::text)::integer into elegido from public.forja_maestra pj
    where pj.id=p_forja and pj.tipo_creacion='personaje' and pj.estado='aprobado';
    if elegido is not null then
      puntos:=coalesce(private.meta_de_nivel(rei.niveles_creacion,elegido),0);
    elsif exists(select 1 from public.forja_maestra pj where pj.id=p_forja and pj.nombre='Cuatro Kuro'
        and pj.tipo_creacion='personaje' and pj.estado='aprobado') then
      puntos:=coalesce((rei.niveles_creacion->'niveles'->-1->>'meta')::integer,0);
    end if;
  end if;

  return p_config||jsonb_build_object('habilidades',habilidades,'progresion',progreso||jsonb_build_object(
    'copias',copias||jsonb_build_object(copia_id,rei.id),
    'catalogo',catalogo||jsonb_build_object(rei.id,fuente||jsonb_build_object('niveles_creacion',rei.niveles_creacion)),
    'avance',case when avance ? copia_id then avance else avance||jsonb_build_object(copia_id,jsonb_build_object('puntos',puntos)) end
  ));
end;
$$;
revoke all on function private.forja_preparar_rei_gan(jsonb,uuid) from public,anon;
grant execute on function private.forja_preparar_rei_gan(jsonb,uuid) to authenticated;

-- Un cuerpo de campaña creado desde una ficha recibe la copia heredada con el nivel de esa ficha.
create or replace function private.herencia_nivel_de_ficha() returns trigger
language plpgsql security definer set search_path='' as $$
declare elegido integer; config jsonb;
begin
  if new.configuracion->>'heredada' is distinct from 'true' or new.forja_id is null then return null; end if;
  select (pj.niveles_heredados->>new.forja_id::text)::integer, h.niveles_creacion into elegido, config
  from public.personajes p
  join public.forja_maestra pj on pj.id=p.forja_origen_id
  join public.forja_maestra h on h.id=new.forja_id
  where p.id=new.personaje_id;
  if elegido is null or config is null then return null; end if;
  insert into private.progreso_creaciones(copia_id,puntos)
  values(new.id,coalesce(private.meta_de_nivel(config,elegido),0))
  on conflict(copia_id) do nothing;
  return null;
end;$$;
revoke all on function private.herencia_nivel_de_ficha() from public,anon,authenticated;
drop trigger if exists herencia_nivel_de_ficha on public.inventario_jugador;
-- La marca de herencia llega en el INSERT o en la actualización inmediata posterior.
create trigger herencia_nivel_de_ficha after insert or update of configuracion on public.inventario_jugador
for each row when (new.configuracion->>'heredada'='true' and new.personaje_id is not null)
execute function private.herencia_nivel_de_ficha();

notify pgrst,'reload schema';
commit;
