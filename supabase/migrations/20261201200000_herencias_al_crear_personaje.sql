begin;
set local lock_timeout='5s';

-- La instantánea del inventario se escribe en BEFORE INSERT. Conservamos la
-- marca después, en la misma entrega que ya comprobó el linaje y el clan.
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
  for i in select j.id,j.forja_id from public.inventario_jugador j
    where j.personaje_id=p.id and j.configuracion->>'heredada'='true'
  loop
    if p.estado_aprobacion is distinct from 'aprobado' or not exists(
      select 1 from public.forja_maestra x where x.id=i.forja_id and x.estado='aprobado'
        and private.herencia_cumple(x.requisitos_uso,p.id)
    ) then delete from public.inventario_jugador where id=i.id; end if;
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
        'reglas_pasivas',f.reglas_pasivas,'requisitos_uso',f.requisitos_uso,'heredada',true))
    returning id into copia;
    update public.inventario_jugador set configuracion=coalesce(configuracion,'{}')||'{"heredada":true}'::jsonb
    where id=copia and configuracion->>'heredada' is distinct from 'true';
  end loop;
end;
$$;

-- INSERT personajes ya ejecutó la herencia. Si la misma habilidad era parte de
-- la ficha de Forja, conserva la copia heredada y su origen.
do $equipo$
declare
  definicion text:=pg_get_functiondef('private.personaje_crear_desde_forja(uuid,uuid,text,integer,text,uuid)'::regprocedure);
  ancla constant text:=$ancla$  insert into public.inventario_jugador(user_id,personaje_id,forja_id,nombre,tipo,descripcion,
   imagen_url,clase,stats,ligado_al_alma,slot_tipo,slot_equipado,es_activo,motivo_entrega)$ancla$;
  filtro constant text:=$filtro$  if componente.slot is null and h.tipo_creacion in ('habilidad','pasiva') and exists (
   select 1 from public.inventario_jugador i where i.personaje_id=personaje and i.forja_id=h.id
    and i.configuracion->>'heredada'='true'
  ) then continue; end if;
$filtro$;
begin
  if position(filtro in definicion)>0 then return; end if;
  if position(ancla in definicion)=0 then raise exception 'No se encontró la entrega inicial de la Forja.'; end if;
  execute replace(definicion,ancla,filtro||ancla);
end;
$equipo$;

-- Recibos de herencias anteriores que perdieron la marca al tomar su snapshot.
update public.inventario_jugador i
set configuracion=coalesce(i.configuracion,'{}')||'{"heredada":true}'::jsonb
from public.forja_maestra f, public.personajes p
where f.id=i.forja_id and p.id=i.personaje_id and p.user_id=i.user_id
  and f.estado='aprobado' and f.tipo_creacion in ('habilidad','pasiva')
  and p.estado_vida='vivo' and p.estado_aprobacion='aprobado'
  and (i.motivo_entrega='Herencia del linaje' or i.motivo_entrega like 'Herencia del clan %')
  and i.configuracion->>'heredada' is distinct from 'true'
  and private.herencia_cumple(f.requisitos_uso,p.id);

commit;
