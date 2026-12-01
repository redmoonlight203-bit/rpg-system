-- Consolida las dos entradas existentes de Rei-Gan de la Forja de YŪGEN.
-- La herencia del catálogo entrega una copia a cada Kuro elegible en campaña.
begin;

-- La instantánea del inventario sustituye la configuración que envía la herencia.
-- Conserva su marca en esta entrega, después de que se genere la instantánea.
create function private.rei_gan_marcar_herencia() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  new.configuracion:=new.configuracion||'{"heredada":true}'::jsonb;
  return new;
end;
$$;
revoke all on function private.rei_gan_marcar_herencia() from public,anon,authenticated;
create trigger zz_rei_gan_marcar_herencia before insert on public.inventario_jugador
for each row when (new.forja_id='61e39bbe-0dcb-459f-95de-f8b709ac4a2a' and new.motivo_entrega='Herencia del linaje')
execute function private.rei_gan_marcar_herencia();

do $rei_gan$
declare
  rei constant uuid := '61e39bbe-0dcb-459f-95de-f8b709ac4a2a';
  anterior constant uuid := '85ddddb6-484c-46f3-9ebf-138d400fdbf2';
  cuatro constant uuid := '9b0e02b4-9a8d-4e29-92a0-3bc1c8b0f2d3';
  espejo constant uuid := '0125f072-a83a-4a1d-ac7a-62a2d59df9c5';
  requisitos_linaje constant jsonb := '{"razas":["kuro"],"herencia":true}';
  descripcion_abrir constant text := 'Abre el ojo del linaje Kuro y habilita sus fases según la maestría del Rei-Gan. Cada cristalización desarrolla su propio poder en una habilidad personal.';
  compartido public.forja_maestra%rowtype;
  personal public.forja_maestra%rowtype;
  acciones jsonb;
begin
  select * into compartido from public.forja_maestra where id=rei for update;
  select * into personal from public.forja_maestra where id=anterior for update;
  -- Las bases sin este catálogo de campaña pueden desplegar la plantilla en el Yunque.
  if compartido.id is null and personal.id is null then return; end if;
  if compartido.requisitos_uso=requisitos_linaje and personal.estado='archivado' then return; end if;
  if compartido.id is null or personal.id is null
    or compartido.nombre<>'Rei-Gan' or compartido.personal_de is not null
    or personal.personal_de is distinct from cuatro or personal.nombre<>'Cuatro Kuro · Rei-Gan'
    or compartido.estado<>'aprobado' or personal.estado<>'aprobado'
    or compartido.tipo_creacion<>'habilidad' or personal.tipo_creacion<>'habilidad'
    or compartido.niveles_creacion is not null or personal.niveles_creacion is null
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
  where id=espejo and personal_de=cuatro and tipo_creacion='habilidad';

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
