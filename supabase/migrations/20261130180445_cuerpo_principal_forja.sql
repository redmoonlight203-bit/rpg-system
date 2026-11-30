begin;

alter table public.personajes add column forja_principal boolean not null default false;
alter table public.personajes add constraint personajes_forja_principal_valido
 check (not forja_principal or (not es_companero and compra_oferta_id is null));
create unique index personajes_forja_principal_vivo_idx on public.personajes(forja_origen_id)
 where forja_principal and estado_vida='vivo' and estado_aprobacion='aprobado';

-- La migración también toma instantáneas mediante triggers internos, con la sesión del dueño de la función.
do $$
declare definicion text;
        anterior text:=$marca$if auth.uid() is null then raise exception 'Inicia sesión.'$marca$;
begin
 select pg_get_functiondef('private.forja_snapshot_config_base(uuid)'::regprocedure) into definicion;
 if position(anterior in definicion)=0 then raise exception 'No se encontró la comprobación de la instantánea de Forja.'; end if;
 execute replace(definicion,anterior,$marca$if auth.uid() is null and not (
  pg_trigger_depth()>0 and session_user=current_user and current_setting('role')='none'
 ) then raise exception 'Inicia sesión.'$marca$);
end;$$;

-- Aplica solo la diferencia de la Forja a los atributos actuales, incluidos los aumentos del árbol.
create function private.personaje_aplicar_base_forja(p_actual jsonb,p_anterior jsonb,p_nueva jsonb)
returns jsonb language sql immutable set search_path='' as $$
 with cambios as (
  select coalesce(n.key,a.key) as clave,a.value as antes,n.value as nuevo
  from jsonb_each(p_anterior) a full join jsonb_each(p_nueva) n using (key)
  where a.value is distinct from n.value
 ), valores as (
  select clave,nuevo,
    coalesce((p_actual->>clave)::numeric,(antes::text)::numeric,0)
      -coalesce((antes::text)::numeric,0)+coalesce((nuevo::text)::numeric,0) as valor
  from cambios
 )
 select (p_actual-array(select clave from cambios))
  ||coalesce((select jsonb_object_agg(clave,valor) from valores where nuevo is not null or valor<>0),'{}');
$$;

create function private.personaje_base_forja(p_tipo text,p_stats jsonb)
returns jsonb language sql stable set search_path='' as $$
 with datos as (
  select coalesce(jsonb_object_agg(a.clave,a.valor_defecto),'{}')||coalesce(p_stats,'{}') as base
  from public.personaje_atributos_raza((select id from public.categorias_forja where clave=p_tipo)) a
 )
 select case when not base ? 'vida' and base ? 'hp' then base||jsonb_build_object('vida',base->'hp') else base end
 from datos;
$$;

create function private.personaje_poderes_forja(p public.personajes,f public.forja_maestra)
returns void language plpgsql set search_path='' as $$
declare
 poder record;
 propio record;
 enlaces jsonb:=f.habilidades||f.pasivas;
 snapshot jsonb;
 motivo text;
 copia uuid;
 activo boolean;
 retirados boolean;
begin
 -- Un poder que ya pertenecía al jugador conserva su origen. Los iniciales retirados quedan inactivos
 -- en su inventario para conservar el progreso de esa copia y poder reutilizarla si vuelve a la Forja.
 update public.inventario_jugador i set es_activo=false,motivo_entrega='Poder retirado de la Forja'
 where i.personaje_id=p.id and i.user_id=p.user_id and i.slot_equipado is null
  and i.motivo_entrega='Equipo inicial del personaje'
  and i.configuracion->>'tipo_creacion' in ('habilidad','pasiva')
  and not exists(select 1 from public.forja_maestra h where h.id=i.forja_id
    and enlaces ? h.id::text and h.estado='aprobado' and not coalesce(h.ligado_al_alma,false));
 for poder in
  select h.* from public.forja_maestra h
  where enlaces ? h.id::text and h.tipo_creacion in ('habilidad','pasiva')
   and h.estado='aprobado' and not coalesce(h.ligado_al_alma,false)
  order by h.id
 loop
  select i.id,i.es_activo,i.motivo_entrega into copia,activo,motivo
  from public.inventario_jugador i
  where i.personaje_id=p.id and i.user_id=p.user_id and i.forja_id=poder.id
  order by (i.motivo_entrega in ('Equipo inicial del personaje','Poder retirado de la Forja')) desc nulls last,i.created_at,i.id
  limit 1 for update;
  if not found then
   insert into public.inventario_jugador(user_id,personaje_id,forja_id,nombre,tipo,descripcion,imagen_url,
    clase,stats,ligado_al_alma,slot_tipo,es_activo,motivo_entrega)
   values(p.user_id,p.id,poder.id,poder.nombre,poder.tipo,coalesce(poder.descripcion,''),poder.imagen_url,
    poder.clase,public.forja_stats_componente(poder.id),false,poder.slot_tipo,true,'Equipo inicial del personaje');
  elsif motivo in ('Equipo inicial del personaje','Poder retirado de la Forja') then
   snapshot:=public.forja_snapshot_config(poder.id)||jsonb_build_object('configuracion_invocacion',poder.configuracion_invocacion);
   activo:=(activo or motivo='Poder retirado de la Forja')
    and public.forja_cumple_requisitos(poder.requisitos_uso,p.raza,p.atributos||jsonb_build_object('nivel',p.nivel));
   update public.inventario_jugador i set nombre=poder.nombre,tipo=poder.tipo,descripcion=coalesce(poder.descripcion,''),
    imagen_url=poder.imagen_url,clase=poder.clase,stats=case when poder.es_grupo then i.stats else poder.stats end,
    configuracion=i.configuracion||snapshot,es_activo=activo,motivo_entrega='Equipo inicial del personaje'
   where i.id=copia and (i.nombre,i.tipo,i.descripcion,i.imagen_url,i.clase,i.stats,i.configuracion,i.es_activo,i.motivo_entrega)
    is distinct from (poder.nombre,poder.tipo,coalesce(poder.descripcion,''),poder.imagen_url,poder.clase,
     case when poder.es_grupo then i.stats else poder.stats end,i.configuracion||snapshot,activo,'Equipo inicial del personaje'::text);
  end if;
 end loop;

 for propio in
  select * from (values
   ('habilidad','Técnicas de ','Acciones propias de la Forja',
    jsonb_build_object('efectos',f.configuracion_dados,'reglas',f.reglas),f.configuracion_dados<>'[]' or f.reglas<>'[]'),
   ('pasiva','Naturaleza de ','Pasivas propias de la Forja',
    jsonb_build_object('reglas_pasivas',f.reglas_pasivas),f.reglas_pasivas<>'[]')
  ) x(tipo,prefijo,motivo,config,disponible)
 loop
  snapshot:=propio.config||jsonb_build_object('tipo_creacion',propio.tipo,'requisitos_uso','{}'::jsonb);
  select i.id into copia from public.inventario_jugador i
  where i.personaje_id=p.id and i.user_id=p.user_id and i.forja_id is null
   and (i.motivo_entrega=propio.motivo or (i.motivo_entrega is null and i.nombre like propio.prefijo||'%'
    and i.configuracion->>'tipo_creacion'=propio.tipo))
  order by i.created_at,i.id limit 1;

  if propio.disponible and copia is null then
   insert into public.inventario_jugador(user_id,personaje_id,nombre,tipo,descripcion,clase,stats,
    ligado_al_alma,slot_tipo,es_activo,motivo_entrega,configuracion)
   values(p.user_id,p.id,propio.prefijo||f.nombre,propio.tipo,coalesce(f.descripcion,''),f.clase,
    '{}',false,'ninguno',true,propio.motivo,snapshot);
  elsif propio.disponible then
   update public.inventario_jugador i set nombre=propio.prefijo||f.nombre,descripcion=coalesce(f.descripcion,''),
    clase=f.clase,configuracion=snapshot,motivo_entrega=propio.motivo,es_activo=i.es_activo
   where i.id=copia and (i.nombre,i.descripcion,i.clase,i.configuracion,i.motivo_entrega)
    is distinct from (propio.prefijo||f.nombre,coalesce(f.descripcion,''),f.clase,snapshot,propio.motivo);
  elsif copia is not null then
   delete from public.inventario_jugador where id=copia;
   retirados:=true;
  end if;
 end loop;
 if retirados then perform private.habilidades_sincronizar(p.id); end if;
end;$$;

create function private.personaje_vincular_forja() returns trigger
language plpgsql security definer set search_path='' as $$
declare f public.forja_maestra%rowtype;
begin
 select * into strict f from public.forja_maestra where id=new.forja_origen_id;
 perform private.personaje_poderes_forja(new,f);
 return null;
end;$$;
create trigger personaje_vincular_forja after update of forja_principal on public.personajes
for each row when (new.forja_principal and not old.forja_principal)
execute function private.personaje_vincular_forja();

create function private.forja_sincronizar_personaje_principal() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 p public.personajes%rowtype;
 f public.forja_maestra%rowtype;
 vinculo record;
 atributos_nuevos jsonb;
 categoria uuid;
begin
 select * into p from public.personajes
 where forja_origen_id=old.id and forja_principal and estado_vida='vivo' and estado_aprobacion='aprobado' for update;
 if tg_op='DELETE' then
  if found then raise exception 'Esta creación es el cuerpo principal de un jugador.'; end if;
  return old;
 end if;
 if found then
  if new.tipo_creacion<>'personaje' or new.es_grupo or new.ligado_al_alma or new.estado<>'aprobado' then
   raise exception 'Esta creación es el cuerpo principal de un jugador.';
  end if;
  atributos_nuevos:=p.atributos;
  categoria:=p.categoria_id;
  if (new.stats,new.tipo) is distinct from (old.stats,old.tipo) then
   atributos_nuevos:=private.personaje_aplicar_base_forja(coalesce(p.atributos,'{}'),
    private.personaje_base_forja(old.tipo,old.stats),private.personaje_base_forja(new.tipo,new.stats));
   if coalesce((atributos_nuevos->>'vida')::numeric,0)<=0 then
    raise exception 'El cuerpo principal necesita un atributo de vida mayor que cero.';
   end if;
   if new.tipo is distinct from old.tipo and p.raza=old.tipo then
    select id into categoria from public.categorias_forja where clave=new.tipo
     and (raza_unica_de is null or raza_unica_de=p.user_id);
    if categoria is null then raise exception 'La clasificación no está disponible para este jugador.'; end if;
   end if;
  end if;

  if (new.nombre,coalesce(new.historia,new.descripcion,''),coalesce(new.defectos,''),new.imagen_url,
    atributos_nuevos,categoria,new.tipo) is distinct from
    (old.nombre,coalesce(old.historia,old.descripcion,''),coalesce(old.defectos,''),old.imagen_url,
     p.atributos,p.categoria_id,old.tipo) then
   update public.personajes pj set nombre=new.nombre,
    historia=coalesce(new.historia,new.descripcion,''),defecto=coalesce(new.defectos,''),
    imagen_url=case when new.imagen_url is distinct from old.imagen_url then nullif(new.imagen_url,'') else pj.imagen_url end,
    atributos=atributos_nuevos,categoria_id=categoria,
    vida_maxima_actual=pj.vida_maxima_actual+coalesce((atributos_nuevos->>'vida')::numeric,0)
      -coalesce((p.atributos->>'vida')::numeric,(p.atributos->>'hp')::numeric,0),
    raza=case when pj.raza=old.tipo then new.tipo else pj.raza end
   where pj.id=p.id returning pj.* into p;
  end if;
  if (new.nombre,new.descripcion,new.clase,new.habilidades,new.pasivas,new.configuracion_dados,new.reglas,new.reglas_pasivas,new.stats,new.tipo)
   is distinct from (old.nombre,old.descripcion,old.clase,old.habilidades,old.pasivas,old.configuracion_dados,old.reglas,old.reglas_pasivas,old.stats,old.tipo) then
   perform private.personaje_poderes_forja(p,new);
  end if;
 elsif old.tipo_creacion in ('habilidad','pasiva') and new is distinct from old then
  for vinculo in
   select pj.id as personaje_id,creacion.id as forja_id
   from public.personajes pj join public.forja_maestra creacion on creacion.id=pj.forja_origen_id
   where pj.forja_principal and pj.estado_vida='vivo' and pj.estado_aprobacion='aprobado'
    and (creacion.habilidades ? old.id::text or creacion.pasivas ? old.id::text)
   order by pj.id for update of pj
  loop
   select * into p from public.personajes where id=vinculo.personaje_id;
   select * into f from public.forja_maestra where id=vinculo.forja_id;
   perform private.personaje_poderes_forja(p,f);
  end loop;
 end if;
 return null;
end;$$;
create trigger forja_sincronizar_personaje_principal
after update on public.forja_maestra for each row
execute function private.forja_sincronizar_personaje_principal();
create trigger forja_proteger_personaje_principal
before delete on public.forja_maestra for each row
execute function private.forja_sincronizar_personaje_principal();

revoke all on function private.personaje_aplicar_base_forja(jsonb,jsonb,jsonb),
 private.personaje_base_forja(text,jsonb),private.personaje_poderes_forja(public.personajes,public.forja_maestra),
 private.personaje_vincular_forja(),private.forja_sincronizar_personaje_principal() from public,anon,authenticated;

create or replace function private.personaje_entregar(
 p_usuario uuid,p_forja uuid,p_destino text,p_solicitud uuid,p_nombre text,p_nivel integer
) returns bigint language plpgsql security definer set search_path='' as $$
declare
 anterior public.forja_operaciones%rowtype;
 parametros jsonb;
 f public.forja_maestra%rowtype;
 p public.personajes%rowtype;
 personaje bigint;
 principal boolean:=false;
begin
 perform private.party_comprobar_gm(p_usuario);
 if p_solicitud is null then raise exception 'Falta el identificador de la entrega.'; end if;
 parametros:=jsonb_build_object('modo','personaje','usuario',p_usuario,'forja',p_forja,
  'destino',p_destino,'nombre',p_nombre,'nivel',p_nivel);
 perform pg_advisory_xact_lock(hashtextextended(p_solicitud::text,0));
 select * into anterior from public.forja_operaciones where id=p_solicitud;
 if found then
  if anterior.creador_id is distinct from auth.uid() or anterior.parametros is distinct from parametros then
   raise exception 'La solicitud corresponde a otra entrega.';
  end if;
  return (anterior.resultado->>'personaje')::bigint;
 end if;

 if p_destino='cuerpo' then
  -- Respeta el orden de bloqueo de la party y serializa también por creación.
  perform pg_advisory_xact_lock(hashtextextended(p_usuario::text,0));
  select * into f from public.forja_maestra
  where id=p_forja and tipo_creacion='personaje' and estado='aprobado' and not coalesce(es_grupo,false) and not coalesce(ligado_al_alma,false)
  for update;
  principal:=found;
 end if;
 if principal then
  if p_nivel is null or p_nivel not between 1 and 100 then raise exception 'Elige un nivel entre 1 y 100.'; end if;
  select * into p from public.personajes
  where forja_origen_id=p_forja and forja_principal and estado_vida='vivo' and estado_aprobacion='aprobado' for update;
  if found then
   if p.user_id is distinct from p_usuario then
    raise exception 'Este personaje de la Forja ya está vinculado a otro jugador.';
   end if;
   personaje:=p.id;
  elsif exists(
   select 1 from public.personajes pj join public.forja_operaciones o on o.resultado->>'personaje'=pj.id::text
   where pj.forja_origen_id=p_forja and not pj.es_companero and pj.compra_oferta_id is null
    and pj.estado_vida='vivo' and pj.estado_aprobacion='aprobado'
    and o.parametros @> jsonb_build_object('modo','personaje','destino','cuerpo','forja',p_forja)
  ) then
   raise exception 'Hay varias entregas anteriores para esta creación. Revisa sus fichas antes de volver a entregarla.';
  else
   personaje:=private.personaje_crear_desde_forja(p_usuario,p_forja,null,p_nivel,p_destino);
   update public.personajes set forja_principal=true,imagen_url=nullif(f.imagen_url,''),defecto=coalesce(f.defectos,'')
   where id=personaje;
  end if;
 else
  personaje:=private.personaje_crear_desde_forja(p_usuario,p_forja,p_nombre,p_nivel,p_destino);
 end if;
 insert into public.forja_operaciones(id,creador_id,parametros,resultado)
 values(p_solicitud,auth.uid(),parametros,jsonb_build_object('personaje',personaje));
 return personaje;
end;$$;

-- Recupera las entregas inequívocas mediante el historial de operaciones. Los datos de partida
-- siguen en su ficha original, y los atributos históricos sirven de punto de partida para futuras ediciones.
with entregados as (
 select p.id,p.forja_origen_id,count(*) over(partition by p.forja_origen_id) as cuerpos
 from public.personajes p join public.forja_maestra f on f.id=p.forja_origen_id
 where not p.es_companero and p.compra_oferta_id is null and p.user_id is not null
  and p.estado_vida='vivo' and p.estado_aprobacion='aprobado'
  and f.tipo_creacion='personaje' and f.estado='aprobado' and not coalesce(f.es_grupo,false) and not coalesce(f.ligado_al_alma,false)
  and exists(select 1 from public.forja_operaciones o where o.resultado->>'personaje'=p.id::text
   and o.parametros @> jsonb_build_object('modo','personaje','destino','cuerpo','forja',f.id,'usuario',p.user_id))
)
update public.personajes p set forja_principal=true,nombre=f.nombre,historia=coalesce(f.historia,f.descripcion,''),
 defecto=coalesce(f.defectos,''),imagen_url=coalesce(nullif(f.imagen_url,''),p.imagen_url)
from entregados e join public.forja_maestra f on f.id=e.forja_origen_id
where p.id=e.id and e.cuerpos=1;

notify pgrst,'reload schema';
commit;
