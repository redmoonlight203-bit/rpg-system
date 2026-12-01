-- Dimensiones de bolsillo (lib/dimensiones.ts): el GM las crea, configura y asigna a un personaje.
-- El jugador dueño las ve y, si el GM lo permite, las decora (mapa) y ajusta curación/oxígeno dentro de
-- los límites, siempre fuera de combate y solo mediante dimension_guardar_jugador.
-- `contenido` guarda lo que se quedó dentro (cautivos y objetos) entre encuentros; lo escribe el GM.
begin;
create table public.dimensiones_bolsillo(
 id uuid primary key default gen_random_uuid(),
 nombre text not null check(length(btrim(nombre)) between 1 and 120),
 descripcion text check(descripcion is null or length(descripcion)<=2000),
 personaje_id bigint references public.personajes(id) on delete set null,
 mapa jsonb not null check(jsonb_typeof(mapa)='object' and jsonb_typeof(mapa->'celdas')='object'
  and (mapa->>'columnas')::int between 8 and 24 and (mapa->>'filas')::int between 8 and 24
  and not (mapa ? 'pisos') and pg_column_size(mapa)<=600000),
 reglas jsonb not null check(jsonb_typeof(reglas)='object' and jsonb_typeof(reglas->'salida')='object'
  and jsonb_typeof(reglas->'entrada')='object' and pg_column_size(reglas)<=200000),
 permisos jsonb not null default '{"mapa":false,"reglas":false}'::jsonb check(jsonb_typeof(permisos)='object'
  and jsonb_typeof(permisos->'mapa')='boolean' and jsonb_typeof(permisos->'reglas')='boolean'),
 contenido jsonb not null default '{"prisioneros":[],"objetos":[]}'::jsonb check(jsonb_typeof(contenido)='object'
  and jsonb_typeof(contenido->'prisioneros')='array' and jsonb_typeof(contenido->'objetos')='array'
  and pg_column_size(contenido)<=400000),
 creado_por uuid default auth.uid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index dimensiones_bolsillo_personaje on public.dimensiones_bolsillo(personaje_id);
create function private.dimensiones_bolsillo_tocar() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at:=now();return new;end$$;
create trigger tocar before update on public.dimensiones_bolsillo for each row execute function private.dimensiones_bolsillo_tocar();
alter table public.dimensiones_bolsillo enable row level security;
revoke all on public.dimensiones_bolsillo from public,anon,authenticated;
grant select,insert,update,delete on public.dimensiones_bolsillo to authenticated;
create policy dimensiones_bolsillo_lectura on public.dimensiones_bolsillo for select to authenticated using(
 (select private.tienda_es_gm()) or exists(select 1 from public.personajes p where p.id=personaje_id and p.user_id=(select auth.uid())));
create policy dimensiones_bolsillo_gm on public.dimensiones_bolsillo for all to authenticated
 using((select private.tienda_es_gm())) with check((select private.tienda_es_gm()));
create trigger avisar_actualizacion after insert or update or delete on public.dimensiones_bolsillo for each statement execute function private.avisar_actualizacion();

-- El jugador dueño guarda su decoración (y, si se permite, curación/oxígeno) fuera de combate.
create function public.dimension_guardar_jugador(p_id uuid,p_mapa jsonb,p_reglas jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
 d public.dimensiones_bolsillo;
 lim jsonb;
 sin_ajustes_antes jsonb;
 sin_ajustes_despues jsonb;
begin
 select * into d from public.dimensiones_bolsillo where id=p_id for update;
 if d.id is null or not exists(select 1 from public.personajes p where p.id=d.personaje_id and p.user_id=auth.uid()) then
  raise exception 'Esta dimensión no es tuya.';
 end if;
 if exists(select 1 from public.combates_yugen c where c.datos->>'fase' in ('preparacion','en_curso')
   and coalesce(c.datos->'dimensiones','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('id',p_id::text))) then
  raise exception 'La dimensión está en un combate: edítala cuando termine.';
 end if;
 if p_mapa is distinct from d.mapa then
  if not (d.permisos->>'mapa')::boolean then raise exception 'El GM no te deja cambiar el mapa de esta dimensión.';end if;
  if jsonb_typeof(p_mapa) is distinct from 'object' or jsonb_typeof(p_mapa->'celdas') is distinct from 'object' or p_mapa ? 'pisos'
    or (p_mapa->>'columnas') is distinct from (d.mapa->>'columnas') or (p_mapa->>'filas') is distinct from (d.mapa->>'filas')
    or pg_column_size(p_mapa)>600000 then
   raise exception 'El tamaño de la dimensión lo decide el GM.';
  end if;
 end if;
 if p_reglas is distinct from d.reglas then
  if not (d.permisos->>'reglas')::boolean then raise exception 'El GM no te deja cambiar las reglas de esta dimensión.';end if;
  sin_ajustes_antes:=d.reglas-'curacion'-'oxigeno';
  sin_ajustes_despues:=p_reglas-'curacion'-'oxigeno';
  if sin_ajustes_antes is distinct from sin_ajustes_despues then
   raise exception 'Solo puedes ajustar la curación y el oxígeno; el resto lo decide el GM.';
  end if;
  lim:=coalesce(d.permisos->'limites','{}'::jsonb);
  if p_reglas ? 'curacion' and (jsonb_typeof(p_reglas->'curacion'->'cantidad') is distinct from 'number'
    or (p_reglas->'curacion'->>'cantidad')::numeric<1
    or (p_reglas->'curacion'->>'cantidad')::numeric>coalesce((lim->>'curacion_max')::numeric,(d.reglas->'curacion'->>'cantidad')::numeric,0)
    or coalesce(p_reglas->'curacion'->>'a','') not in ('dueno','aliados','todos')) then
   raise exception 'La curación supera el límite del GM.';
  end if;
  if d.reglas ? 'oxigeno' and not (p_reglas ? 'oxigeno') then raise exception 'No puedes quitar el límite de oxígeno.';end if;
  if p_reglas ? 'oxigeno' and (jsonb_typeof(p_reglas->'oxigeno'->'turnos') is distinct from 'number'
    or (p_reglas->'oxigeno'->>'turnos')::numeric<coalesce((lim->>'oxigeno_min')::numeric,1)
    or (lim->>'oxigeno_min' is null and d.reglas ? 'oxigeno' and (p_reglas->'oxigeno'->>'turnos')::numeric>(d.reglas->'oxigeno'->>'turnos')::numeric)
    or (p_reglas->'oxigeno'->>'dano') is distinct from (d.reglas->'oxigeno'->>'dano')
    or (p_reglas->'oxigeno'->>'afecta') is distinct from (d.reglas->'oxigeno'->>'afecta')) then
   raise exception 'El oxígeno no respeta el límite del GM.';
  end if;
 end if;
 update public.dimensiones_bolsillo set mapa=p_mapa,reglas=p_reglas where id=p_id;
end$$;
revoke all on function public.dimension_guardar_jugador(uuid,jsonb,jsonb) from public,anon;
grant execute on function public.dimension_guardar_jugador(uuid,jsonb,jsonb) to authenticated;

-- Almacén: el dueño guarda y saca objetos (lista narrativa) fuera de combate, si la dimensión tiene almacén.
create function public.dimension_objetos_jugador(p_id uuid,p_objetos jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare d public.dimensiones_bolsillo;o jsonb;
begin
 select * into d from public.dimensiones_bolsillo where id=p_id for update;
 if d.id is null or not exists(select 1 from public.personajes p where p.id=d.personaje_id and p.user_id=auth.uid()) then
  raise exception 'Esta dimensión no es tuya.';
 end if;
 if not (d.reglas ? 'almacen') then raise exception 'Esta dimensión no guarda objetos.';end if;
 if exists(select 1 from public.combates_yugen c where c.datos->>'fase' in ('preparacion','en_curso')
   and coalesce(c.datos->'dimensiones','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('id',p_id::text))) then
  raise exception 'La dimensión está en un combate: espera a que termine.';
 end if;
 if jsonb_typeof(p_objetos) is distinct from 'array' or jsonb_array_length(p_objetos)>coalesce((d.reglas->'almacen'->>'capacidad')::int,0) then
  raise exception 'El almacén no admite tantos objetos.';
 end if;
 for o in select value from jsonb_array_elements(p_objetos) loop
  if jsonb_typeof(o) is distinct from 'object' or jsonb_typeof(o->'id') is distinct from 'string' or length(o->>'id') not between 1 and 64
    or jsonb_typeof(o->'nombre') is distinct from 'string' or length(btrim(o->>'nombre')) not between 1 and 120
    or jsonb_typeof(o->'cantidad') is distinct from 'number' or (o->>'cantidad')::numeric<>trunc((o->>'cantidad')::numeric)
    or (o->>'cantidad')::numeric not between 1 and 999 or length(coalesce(o->>'nota',''))>500 then
   raise exception 'Objeto inválido.';
  end if;
 end loop;
 update public.dimensiones_bolsillo set contenido=jsonb_set(contenido,'{objetos}',p_objetos) where id=p_id;
end$$;
revoke all on function public.dimension_objetos_jugador(uuid,jsonb) from public,anon;
grant execute on function public.dimension_objetos_jugador(uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
