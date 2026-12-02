-- Herencia por linaje y clan con progreso conservado, y nivel de creaciones elegido por el GM.
begin;
set local lock_timeout='5s';

-- Nivel alcanzado con unos puntos, como resolverNiveles: se detiene en una evolución sin elegir.
create or replace function private.nivel_de_puntos(config jsonb, p_puntos integer, p_elecciones jsonb)
returns integer language plpgsql immutable set search_path='' as $$
declare fila jsonb; nivel integer:=coalesce((config->>'inicial')::integer,1);
begin
  if jsonb_typeof(config->'niveles') is distinct from 'array' then return nivel; end if;
  for fila in select value from jsonb_array_elements(config->'niveles') loop
    if coalesce(p_puntos,0) < coalesce((fila->>'meta')::integer,0) then exit; end if;
    nivel:=(fila->>'nivel')::integer;
    if jsonb_array_length(coalesce(fila->'evoluciones','[]'))>0 and not exists(
      select 1 from jsonb_array_elements(fila->'evoluciones') r where r->>'id'=coalesce(p_elecciones,'{}')->>(fila->>'nivel')
    ) then exit; end if;
  end loop;
  return nivel;
end;$$;
revoke all on function private.nivel_de_puntos(jsonb,integer,jsonb) from public,anon,authenticated;

-- Una copia heredada que deja de cumplir su linaje queda suspendida con su progreso.
-- La marca impide que el jugador la vuelva a activar mientras no cumpla la herencia.
create or replace function private.herencia_respetar_suspension() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.configuracion->>'herencia_suspendida'='true' then new.es_activo:=false; end if;
  return new;
end;$$;
revoke all on function private.herencia_respetar_suspension() from public,anon,authenticated;
create or replace trigger zzz_herencia_respetar_suspension before insert or update on public.inventario_jugador
for each row execute function private.herencia_respetar_suspension();

-- Las copias ya suspendidas por la versión anterior conservaban es_activo=false sin marca.
-- Solo pueden distinguirse de un poder apagado por el jugador si ya no cumplen su herencia.
update public.inventario_jugador i
set configuracion=i.configuracion||'{"herencia_suspendida":true}'::jsonb
from public.personajes p
where p.id=i.personaje_id and i.configuracion->>'heredada'='true' and not i.es_activo
  and i.configuracion->>'herencia_suspendida' is distinct from 'true'
  and not exists(select 1 from public.forja_maestra x where x.id=i.forja_id and x.estado='aprobado'
    and p.estado_aprobacion='aprobado' and private.herencia_cumple(x.requisitos_uso,p.id));

-- Restituye la conservación del progreso que la migración 20261201200000 había retirado.
create or replace function private.herencia_sincronizar(p_personaje bigint) returns void
language plpgsql security definer set search_path='' as $$
declare
  p public.personajes%rowtype;
  f public.forja_maestra%rowtype;
  i record;
  origen text;
  copia uuid;
begin
  select * into p from public.personajes where id=p_personaje for update;
  if not found or p.estado_vida is distinct from 'vivo' then return; end if;
  for i in select j.id,j.forja_id,(x.niveles_creacion is not null or exists(select 1 from private.progreso_creaciones g where g.copia_id=j.id)) as con_progreso,
      (x.estado='aprobado' and p.estado_aprobacion='aprobado' and private.herencia_cumple(x.requisitos_uso,p.id)) as cumple
    from public.inventario_jugador j left join public.forja_maestra x on x.id=j.forja_id
    where j.personaje_id=p.id and j.configuracion->>'heredada'='true'
  loop
    if coalesce(i.cumple,false) then
      -- Vuelve a cumplir: recupera la misma copia y el mismo nivel.
      update public.inventario_jugador set es_activo=true,
        configuracion=configuracion-'herencia_suspendida'
      where id=i.id and configuracion->>'herencia_suspendida'='true';
    elsif i.con_progreso then
      update public.inventario_jugador set es_activo=false,
        configuracion=configuracion||'{"herencia_suspendida":true}'::jsonb
      where id=i.id and configuracion->>'herencia_suspendida' is distinct from 'true';
    else
      delete from public.inventario_jugador where id=i.id;
    end if;
  end loop;
  if p.estado_aprobacion is distinct from 'aprobado' then return; end if;

  for f in select x.* from public.forja_maestra x
    where x.tipo_creacion in ('habilidad','pasiva') and x.estado='aprobado' and x.requisitos_uso->>'herencia'='true'
      and private.herencia_cumple(x.requisitos_uso,p.id)
      and not exists(select 1 from public.inventario_jugador j where j.personaje_id=p.id and j.forja_id=x.id)
  loop
    origen:=coalesce((select 'Herencia del clan '||string_agg(c.nombre,', ')
      from public.clanes c join public.clan_miembros m on m.clan_id=c.id and m.personaje_id=p.id
      where f.requisitos_uso->'clanes' ? c.id::text),'Herencia del linaje');
    insert into public.inventario_jugador(user_id,forja_id,personaje_id,nombre,tipo,descripcion,imagen_url,
      clase,stats,ligado_al_alma,es_activo,slot_tipo,motivo_entrega,configuracion)
    values(p.user_id,f.id,p.id,f.nombre,f.tipo,f.descripcion,f.imagen_url,f.clase,f.stats,false,true,'ninguno',origen,
      jsonb_build_object('tipo_creacion',f.tipo_creacion,'efectos',f.configuracion_dados,'reglas',f.reglas,
        'reglas_pasivas',f.reglas_pasivas,'requisitos_uso',f.requisitos_uso,
        'configuracion_invocacion',f.configuracion_invocacion,'heredada',true))
    returning id into copia;
    -- La instantánea del inventario se escribe en BEFORE INSERT y puede quitar la marca.
    update public.inventario_jugador set configuracion=coalesce(configuracion,'{}')||'{"heredada":true}'::jsonb
    where id=copia and configuracion->>'heredada' is distinct from 'true';
  end loop;
end;
$$;
revoke all on function private.herencia_sincronizar(bigint) from public,anon,authenticated;

-- Una copia suspendida queda oculta. Un poder que el jugador apaga sigue visible en su ficha.
create or replace function private.progresion_creacion_visible(p_forja uuid, p_copia uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select case
    when not coalesce(f.niveles_creacion ? 'visible_desde',false) then true
    else exists (
      select 1 from public.inventario_jugador i
      left join private.progreso_creaciones p on p.copia_id=i.id
      where i.user_id=(select auth.uid()) and i.forja_id=f.id and (p_copia is null or i.id=p_copia)
        and i.configuracion->>'herencia_suspendida' is distinct from 'true'
        and private.nivel_de_puntos(f.niveles_creacion,p.puntos,p.elecciones) >= (f.niveles_creacion->>'visible_desde')::integer
    )
  end from public.forja_maestra f where f.id=p_forja),true);
$$;
revoke all on function private.progresion_creacion_visible(uuid,uuid) from public,anon,authenticated;
grant execute on function private.progresion_creacion_visible(uuid,uuid) to authenticated;

-- Copias con niveles de un personaje: su nivel actual, la tabla de niveles y las fases que desbloquea.
create or replace function private.gm_niveles_creaciones(p_personaje bigint) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or not private.tienda_es_gm() then
    raise exception 'Solo el GM puede ver los niveles ocultos.' using errcode='42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'copia_id',i.id,'forja_id',f.id,'nombre',f.nombre,'imagen_url',coalesce(i.imagen_url,f.imagen_url),
      'origen',i.motivo_entrega,'heredada',i.configuracion->>'heredada'='true',
      'suspendida',i.configuracion->>'herencia_suspendida'='true','activa',i.es_activo,
      'puntos',coalesce(g.puntos,0),'nivel',private.nivel_de_puntos(f.niveles_creacion,g.puntos,g.elecciones),
      'visible_desde',(f.niveles_creacion->>'visible_desde')::integer,
      'niveles',(select jsonb_agg(jsonb_build_object('nivel',(n->>'nivel')::integer,'meta',coalesce((n->>'meta')::integer,0)))
        from jsonb_array_elements(f.niveles_creacion->'niveles') n),
      'fases',coalesce((select jsonb_agg(jsonb_build_object('nombre',et->>'nombre','nivel',(et->>'nivel_creacion_minimo')::integer)
          order by (et->>'nivel_creacion_minimo')::integer)
        from jsonb_array_elements(f.configuracion_dados) e
        cross join lateral jsonb_array_elements(coalesce(e#>'{transformacion,etapas}','[]')) et
        where et ? 'nivel_creacion_minimo'),'[]')
    ) order by i.configuracion->>'heredada' is distinct from 'true', f.nombre)
    from public.inventario_jugador i
    join public.personajes p on p.id=i.personaje_id and p.user_id=i.user_id
    join public.forja_maestra f on f.id=i.forja_id and f.niveles_creacion is not null and f.tipo_creacion<>'personaje'
    left join private.progreso_creaciones g on g.copia_id=i.id
    where i.personaje_id=p_personaje),'[]');
end;$$;
revoke all on function private.gm_niveles_creaciones(bigint) from public,anon,authenticated;
grant execute on function private.gm_niveles_creaciones(bigint) to authenticated;
create or replace function public.gm_niveles_creaciones(p_personaje bigint) returns jsonb
language sql stable security invoker set search_path='' as $$select private.gm_niveles_creaciones(p_personaje)$$;
revoke all on function public.gm_niveles_creaciones(bigint) from public,anon;
grant execute on function public.gm_niveles_creaciones(bigint) to authenticated;

-- El GM fija el nivel de una copia: recibe los puntos exactos de ese nivel
-- y las habilidades que enseñan los niveles alcanzados.
create or replace function private.gm_fijar_nivel_creacion(p_copia uuid, p_nivel integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  c public.inventario_jugador%rowtype; f public.forja_maestra%rowtype;
  meta integer; elegidas jsonb; fila jsonb; rama jsonb; recompensas jsonb:='[]';
begin
  if auth.uid() is null or not private.tienda_es_gm() then
    raise exception 'Solo el GM puede fijar el nivel de una creación.' using errcode='42501';
  end if;
  select * into c from public.inventario_jugador where id=p_copia for update;
  if not found or c.personaje_id is null then raise exception 'Esta copia no pertenece a un personaje.'; end if;
  select * into f from public.forja_maestra where id=c.forja_id;
  if not found or f.niveles_creacion is null or f.tipo_creacion='personaje' then
    raise exception 'Esta creación no tiene niveles.';
  end if;
  select (n->>'meta')::integer into meta from jsonb_array_elements(f.niveles_creacion->'niveles') n
  where (n->>'nivel')::integer=p_nivel;
  if meta is null then raise exception 'El nivel % no existe en %.',p_nivel,f.nombre; end if;
  select coalesce(elecciones,'{}') into elegidas from private.progreso_creaciones where copia_id=c.id;
  elegidas:=coalesce(elegidas,'{}');
  insert into private.progreso_creaciones(copia_id,puntos,elecciones) values(c.id,meta,elegidas)
  on conflict(copia_id) do update set puntos=excluded.puntos;

  for fila in select value from jsonb_array_elements(f.niveles_creacion->'niveles') loop
    if meta < coalesce((fila->>'meta')::integer,0) then exit; end if;
    recompensas:=recompensas||coalesce(fila->'ensena','[]');
    if jsonb_array_length(coalesce(fila->'evoluciones','[]'))=0 then continue; end if;
    select value into rama from jsonb_array_elements(fila->'evoluciones') where value->>'id'=elegidas->>(fila->>'nivel') limit 1;
    if not found then exit; end if;
    recompensas:=recompensas||coalesce(rama->'ensena','[]');
  end loop;
  insert into public.inventario_jugador(user_id,personaje_id,forja_id,nombre,tipo,descripcion,imagen_url,clase,stats,ligado_al_alma,es_activo,slot_tipo,motivo_entrega,configuracion)
  select c.user_id,c.personaje_id,h.id,h.nombre,'habilidad',h.descripcion,h.imagen_url,h.clase,h.stats,false,true,'ninguno','Progresión de habilidad',
    jsonb_build_object('tipo_creacion','habilidad','efectos',h.configuracion_dados,'reglas',h.reglas,'reglas_pasivas',h.reglas_pasivas,
      'requisitos_uso',h.requisitos_uso,'configuracion_invocacion',h.configuracion_invocacion)
  from public.forja_maestra h
  where h.tipo_creacion='habilidad' and h.estado='aprobado' and not coalesce(h.ligado_al_alma,false) and h.personal_de is null
    and recompensas ? h.id::text
    and not exists(select 1 from public.inventario_jugador x where x.personaje_id=c.personaje_id and x.forja_id=h.id);
  return jsonb_build_object('copia_id',c.id,'puntos',meta,'nivel',private.nivel_de_puntos(f.niveles_creacion,meta,elegidas));
end;$$;
revoke all on function private.gm_fijar_nivel_creacion(uuid,integer) from public,anon,authenticated;
grant execute on function private.gm_fijar_nivel_creacion(uuid,integer) to authenticated;
create or replace function public.gm_fijar_nivel_creacion(p_copia uuid, p_nivel integer) returns jsonb
language sql security invoker set search_path='' as $$select private.gm_fijar_nivel_creacion(p_copia,p_nivel)$$;
revoke all on function public.gm_fijar_nivel_creacion(uuid,integer) from public,anon;
grant execute on function public.gm_fijar_nivel_creacion(uuid,integer) to authenticated;

-- El jugador solo recibe el nivel de las copias que ya puede ver, para ocultar las fases futuras.
create or replace function private.creaciones_mis_niveles(p_personaje bigint) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(i.id,private.nivel_de_puntos(f.niveles_creacion,g.puntos,g.elecciones)),'{}')
  from public.inventario_jugador i
  join public.forja_maestra f on f.id=i.forja_id and f.niveles_creacion is not null
  left join private.progreso_creaciones g on g.copia_id=i.id
  where i.personaje_id=p_personaje and i.user_id=(select auth.uid())
    and private.progresion_creacion_visible(f.id,i.id);
$$;
revoke all on function private.creaciones_mis_niveles(bigint) from public,anon,authenticated;
grant execute on function private.creaciones_mis_niveles(bigint) to authenticated;
create or replace function public.creaciones_mis_niveles(p_personaje bigint) returns jsonb
language sql stable security invoker set search_path='' as $$select private.creaciones_mis_niveles(p_personaje)$$;
revoke all on function public.creaciones_mis_niveles(bigint) from public,anon;
grant execute on function public.creaciones_mis_niveles(bigint) to authenticated;

notify pgrst,'reload schema';
commit;
