-- Consolida las dos entradas existentes de Rei-Gan de la Forja de YŪGEN.
-- La herencia del catálogo entrega una copia a cada Kuro elegible en campaña.
begin;

-- La instantánea del inventario sustituye la configuración que envía la herencia.
-- Conserva su marca en esta entrega, después de que se genere la instantánea.
create or replace function private.rei_gan_marcar_herencia() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.configuracion->'requisitos_uso' @> '{"razas":["kuro"],"herencia":true}'::jsonb
    and jsonb_path_exists(new.configuracion,'$.efectos[*].transformacion ? (@.familia == "rei_gan")') then
    new.configuracion:=new.configuracion||'{"heredada":true}'::jsonb;
  end if;
  return new;
end;
$$;
revoke all on function private.rei_gan_marcar_herencia() from public,anon,authenticated;
create or replace trigger zz_rei_gan_marcar_herencia before insert on public.inventario_jugador
for each row when (new.forja_id is not null and new.motivo_entrega='Herencia del linaje')
execute function private.rei_gan_marcar_herencia();

do $rei_gan$
declare
  rei uuid;
  anterior uuid;
  cuatro uuid;
  requisitos_linaje constant jsonb := '{"razas":["kuro"],"herencia":true}';
  descripcion_abrir constant text := 'Abre el ojo del linaje Kuro y habilita sus fases según la maestría del Rei-Gan. Cada cristalización desarrolla su propio poder en una habilidad personal.';
  compartido public.forja_maestra%rowtype;
  personal public.forja_maestra%rowtype;
  acciones jsonb;
begin
  -- Las bases sin este catálogo de campaña pueden desplegar la plantilla en el Yunque.
  if not exists(select 1 from public.forja_maestra where nombre in ('Rei-Gan','Cuatro Kuro · Rei-Gan')) then return; end if;
  select * into strict compartido from public.forja_maestra
  where nombre='Rei-Gan' and tipo_creacion='habilidad' and personal_de is null and estado='aprobado' for update;
  if compartido.requisitos_uso=requisitos_linaje then return; end if;
  select id into strict cuatro from public.forja_maestra
  where nombre='Cuatro Kuro' and tipo_creacion='personaje' and tipo='kuro' and estado='aprobado' for update;
  select * into strict personal from public.forja_maestra
  where nombre='Cuatro Kuro · Rei-Gan' and tipo_creacion='habilidad' and personal_de=cuatro and estado='aprobado' for update;
  rei:=compartido.id;
  anterior:=personal.id;
  if compartido.niveles_creacion is not null or personal.niveles_creacion is null
    or not exists(select 1 from public.categorias_forja where clave='kuro') then
    raise exception 'Las entradas originales de Rei-Gan cambiaron.';
  end if;
  if exists(select 1 from public.inventario_jugador where forja_id in (rei,anterior))
    or exists(select 1 from public.forja_maestra where id<>cuatro and (habilidades ? anterior::text or habilidades ? rei::text))
    or not exists(select 1 from public.forja_maestra where id=cuatro and tipo='kuro' and tipo_creacion='personaje'
      and habilidades ? anterior::text and not habilidades ? rei::text) then
    raise exception 'Hay copias o vínculos de Rei-Gan que requieren conservar su progreso.';
  end if;

  select jsonb_agg(
    case when e->>'efecto'='transformacion' then e||jsonb_build_object('descripcion',descripcion_abrir) else e end
    order by orden
  ) into acciones
  from jsonb_array_elements(personal.configuracion_dados) with ordinality elementos(valor,orden)
  cross join lateral (select jsonb_set(valor,'{origen,version}','3') as e) a
  where valor->'origen'->>'plantilla'='rei-gan-fases';
  if jsonb_array_length(acciones) is distinct from jsonb_array_length(personal.configuracion_dados)
    or not jsonb_path_exists(acciones,'$[*].transformacion ? (@.familia == "rei_gan")') then
    raise exception 'La versión de Rei-Gan de Cuatro tiene acciones inesperadas.';
  end if;

  update public.forja_maestra set
    requisitos_uso=requisitos_linaje,
    descripcion='Habilidad ocular hereditaria del linaje Kuro. Cada portador desarrolla su maestría y puede tener un poder personal de cristalización.',
    imagen_url=personal.imagen_url,
    icono=personal.icono,
    balance_ipe=personal.balance_ipe,
    configuracion_dados=acciones,
    niveles_creacion=personal.niveles_creacion||jsonb_build_object('visible_desde',5)
  where id=rei;

  -- La ficha conserva sus poderes personales. Un vínculo inicial al Rei-Gan duplicaría
  -- la copia que el motor de herencia entrega al crear al personaje de campaña.
  update public.forja_maestra set habilidades=habilidades-anterior::text where id=cuatro;
  update public.forja_maestra set descripcion='Poder personal de la cristalización de Cuatro. Su clon revela fuego negro al caer.'
  where nombre='Cuatro Kuro · Espejo de Obsidiana' and personal_de=cuatro and tipo_creacion='habilidad';

  -- Conserva el antiguo prototipo ocular sin que ofrezca una segunda habilidad en La Creación.
  update public.forja_maestra set nombre='Rei-Gan · borrador anterior',estado='archivado',personal_de=null,
    descripcion=compartido.descripcion,imagen_url=compartido.imagen_url,icono=compartido.icono,balance_ipe=compartido.balance_ipe,
    requisitos_uso=compartido.requisitos_uso,configuracion_dados=compartido.configuracion_dados,niveles_creacion=null
  where id=anterior;

  if exists (
    select 1 from public.personajes p
    where p.estado_vida='vivo' and p.estado_aprobacion='aprobado'
      and private.herencia_cumple(requisitos_linaje,p.id)
      and (select count(*) from public.inventario_jugador i
        where i.personaje_id=p.id and i.forja_id=rei and i.es_activo and i.configuracion->>'heredada'='true')<>1
  ) then raise exception 'La herencia no entregó una única copia activa a cada Kuro.'; end if;
end;
$rei_gan$;

commit;
