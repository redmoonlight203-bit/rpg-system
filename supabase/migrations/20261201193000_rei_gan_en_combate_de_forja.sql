begin;
set local lock_timeout='5s';

-- Prepara el ojo de linaje en las apariciones de Forja que no tienen inventario de campaña.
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

  -- Cuatro es la ficha de demostración de las tres fases. Los demás Kuros empiezan latentes.
  -- El RPC de cuerpos de campaña sigue leyendo la maestría de su inventario.
  if not avance ? copia_id and exists(
    select 1 from public.forja_maestra pj where pj.id=p_forja and pj.nombre='Cuatro Kuro'
      and pj.tipo_creacion='personaje' and pj.estado='aprobado'
  ) then puntos:=coalesce((rei.niveles_creacion->'niveles'->-1->>'meta')::integer,0); end if;

  return p_config||jsonb_build_object('habilidades',habilidades,'progresion',progreso||jsonb_build_object(
    'copias',copias||jsonb_build_object(copia_id,rei.id),
    'catalogo',catalogo||jsonb_build_object(rei.id,fuente||jsonb_build_object('niveles_creacion',rei.niveles_creacion)),
    'avance',case when avance ? copia_id then avance else avance||jsonb_build_object(copia_id,jsonb_build_object('puntos',puntos)) end
  ));
end;
$$;
revoke all on function private.forja_preparar_rei_gan(jsonb,uuid) from public,anon;
grant execute on function private.forja_preparar_rei_gan(jsonb,uuid) to authenticated;

-- Se conserva el preparador autorizado del GM y se enriquece únicamente su resultado.
create or replace function public.combate_preparar_personaje(p_forja uuid) returns jsonb
language sql security invoker set search_path='' as $$
  select jsonb_set(ficha,'{configuracion}',private.forja_preparar_rei_gan(ficha->'configuracion',p_forja))
  from private.alma_preparar_personaje(p_forja) as ficha;
$$;

-- Repara entrenamientos abiertos de Cuatro. Preserva el turno, los recursos y el resto de miembros.
with entrenamientos as (
  select c.id,c.version,c.datos from public.combates_yugen c
  where c.datos->'politica'->>'modo'='entrenamiento'
    and c.datos->>'fase' in ('preparacion','en_curso')
    and c.datos->>'reaccion_pendiente' is null
    and exists (
      select 1 from jsonb_array_elements(c.datos->'miembros') m
      join public.forja_maestra f on f.id::text=m->>'forja_id' and f.nombre='Cuatro Kuro'
      where m->>'personaje_id' is null and m->>'invocacion' is null
    )
  for update
), reparados as (
  select c.id,c.version,jsonb_set(c.datos,'{miembros}',(
    select jsonb_agg(case when f.id is not null and m->>'personaje_id' is null and m->>'invocacion' is null
      then jsonb_set(m,'{configuracion}',private.forja_preparar_rei_gan(m->'configuracion',f.id)) else m end order by orden)
    from jsonb_array_elements(c.datos->'miembros') with ordinality miembros(m,orden)
    left join public.forja_maestra f on f.id::text=m->>'forja_id' and f.nombre='Cuatro Kuro'
  )) datos from entrenamientos c
)
update public.combates_yugen c set datos=r.datos,version=c.version+1,updated_at=now()
from reparados r where c.id=r.id and c.version=r.version and r.datos is distinct from c.datos;

notify pgrst,'reload schema';
commit;
