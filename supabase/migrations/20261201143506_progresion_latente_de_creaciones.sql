-- El nivel 1, el evento simple y las copias existentes siguen siendo los valores por defecto.
create or replace function private.forja_validar_niveles() returns trigger
language plpgsql set search_path='' as $$
declare
  fila jsonb; tramo jsonb; rama jsonb; campo text; valor jsonb; clave text; ref text;
  n numeric; meta numeric; anterior numeric; nivel_inicial numeric:=1; meta_anterior numeric:=-1; ramas text[]; premios jsonb; premio jsonb;
  es_monstruo boolean:=new.tipo_creacion='personaje';
begin
  if new.niveles_creacion is null then return new; end if;
  if new.niveles_creacion ? 'inicial' then
    if jsonb_typeof(new.niveles_creacion->'inicial') is distinct from 'number' then raise exception 'Nivel inicial inválido.'; end if;
    nivel_inicial:=(new.niveles_creacion->>'inicial')::numeric;
    if nivel_inicial not in (0,1) or (es_monstruo and nivel_inicial<>1) then raise exception 'Nivel inicial inválido.'; end if;
  end if;
  anterior:=nivel_inicial-1;
  if new.niveles_creacion ? 'visible_desde' then
    valor:=new.niveles_creacion->'visible_desde';
    if jsonb_typeof(valor) is distinct from 'number' or (valor::text)::numeric not between nivel_inicial and 100
      or trunc((valor::text)::numeric)<>(valor::text)::numeric then raise exception 'Nivel de revelación inválido.'; end if;
  end if;
  if new.niveles_creacion ? 'tope_encuentro' then
    valor:=new.niveles_creacion->'tope_encuentro';
    if jsonb_typeof(valor) is distinct from 'number' or (valor::text)::numeric not between 1 and 1000
      or trunc((valor::text)::numeric)<>(valor::text)::numeric then raise exception 'Límite de progreso inválido.'; end if;
  end if;
  if new.niveles_creacion ? 'eventos' then
    premios:=new.niveles_creacion->'eventos';
    if es_monstruo or jsonb_typeof(premios) is distinct from 'array' then raise exception 'Eventos de progreso inválidos.'; end if;
    if jsonb_array_length(premios) not between 1 and 8 then raise exception 'Eventos de progreso inválidos.'; end if;
    ramas:='{}';
    for premio in select value from jsonb_array_elements(premios) loop
      ref:=coalesce(premio->>'evento','');
      if ref not in ('uso','reaccion','proteger','activar_regla','recibir_dano','sobrevivir_impacto','matar','fin_combate')
         or ref=any(ramas) then raise exception 'Evento de progreso inválido o repetido.'; end if;
      foreach campo in array array['puntos','maximo'] loop
        valor:=premio->campo;
        if jsonb_typeof(valor) is distinct from 'number' or (valor::text)::numeric not between 1 and (case when campo='puntos' then 100 else 1000 end)
          or trunc((valor::text)::numeric)<>(valor::text)::numeric then raise exception 'Premio o tope inválido.'; end if;
      end loop;
      if premio ? 'nivel_minimo' then
        valor:=premio->'nivel_minimo';
        if jsonb_typeof(valor) is distinct from 'number' or (valor::text)::numeric not between nivel_inicial and 100
          or trunc((valor::text)::numeric)<>(valor::text)::numeric then raise exception 'Nivel de premio inválido.'; end if;
      end if;
      ramas:=array_append(ramas,ref);
    end loop;
  end if;
  if jsonb_typeof(new.niveles_creacion->'niveles') is distinct from 'array' then
    raise exception 'Configura los niveles de esta creación.';
  end if;
  if jsonb_array_length(new.niveles_creacion->'niveles') not between 1 and 30 then
    raise exception 'Configura de 1 a 30 niveles.';
  end if;
  if es_monstruo then
    if not new.es_grupo or new.niveles_creacion ? 'evento' then raise exception 'Los niveles de una especie se determinan al desplegarla.'; end if;
  elsif coalesce(new.niveles_creacion->>'evento','') not in ('uso','reaccion','proteger','activar_regla','recibir_dano','sobrevivir_impacto','matar','fin_combate') then
    raise exception 'Elige el evento que da progreso.';
  end if;
  for fila in select value from jsonb_array_elements(new.niveles_creacion->'niveles') loop
    if jsonb_typeof(fila->'nivel') is distinct from 'number' then raise exception 'Nivel inválido.'; end if;
    n:=(fila->>'nivel')::numeric;
    if n<>trunc(n) or n<=anterior or n>(case when es_monstruo then coalesce(new.nivel_maximo,20) else 100 end) or (anterior=nivel_inicial-1 and n<>nivel_inicial) then
      raise exception 'El primer nivel debe coincidir con el nivel inicial configurado.';
    end if;
    anterior:=n;
    if not es_monstruo then
      if jsonb_typeof(fila->'meta') is distinct from 'number' then raise exception 'Meta inválida.'; end if;
      meta:=(fila->>'meta')::numeric;
      if meta<>trunc(meta) or meta<=meta_anterior or meta>100000 or (n=nivel_inicial and meta<>0) then raise exception 'Las metas acumuladas deben aumentar a partir de 0.'; end if;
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

-- La copia y el nivel se consultan desde las políticas sin sacar la tabla de progreso del esquema privado.
create function private.progresion_creacion_visible(p_forja uuid, p_copia uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select case
    when not coalesce(f.niveles_creacion ? 'visible_desde',false) then true
    else exists (
      select 1 from public.inventario_jugador i
      left join private.progreso_creaciones p on p.copia_id=i.id
      cross join lateral jsonb_array_elements(f.niveles_creacion->'niveles') n
      where i.user_id=(select auth.uid()) and i.es_activo and i.forja_id=f.id and (p_copia is null or i.id=p_copia)
        and (n->>'nivel')::integer >= (f.niveles_creacion->>'visible_desde')::integer
        and (n->>'meta')::integer <= coalesce(p.puntos,0)
    )
  end from public.forja_maestra f where f.id=p_forja),true);
$$;
revoke all on function private.progresion_creacion_visible(uuid,uuid) from public,anon,authenticated;
grant execute on function private.progresion_creacion_visible(uuid,uuid) to authenticated;

create policy forja_oculta_progreso_latente on public.forja_maestra as restrictive for select to authenticated
using ((select private.tienda_es_gm()) or private.progresion_creacion_visible(id,null));
create policy inventario_oculta_progreso_latente on public.inventario_jugador as restrictive for select to authenticated
using ((select private.tienda_es_gm()) or private.progresion_creacion_visible(forja_id,id));

create or replace function private.herencia_sincronizar(p_personaje bigint) returns void language plpgsql security definer set search_path='' as $$
declare p public.personajes%rowtype;f public.forja_maestra%rowtype;i record;origen text;
begin
 select * into p from public.personajes where id=p_personaje for update;
 if not found or p.estado_vida is distinct from 'vivo' then return;end if;
 -- Retira lo heredado que ya no corresponde (salió del clan, cambió de linaje o el GM quitó la herencia).
 for i in select j.id,j.forja_id from public.inventario_jugador j where j.personaje_id=p.id and j.configuracion->>'heredada'='true' loop
  if p.estado_aprobacion is distinct from 'aprobado' or not exists(select 1 from public.forja_maestra x where x.id=i.forja_id and x.estado='aprobado' and private.herencia_cumple(x.requisitos_uso,p.id)) then
   if exists(select 1 from public.forja_maestra x where x.id=i.forja_id and x.niveles_creacion ? 'visible_desde') then
    update public.inventario_jugador set es_activo=false where id=i.id and es_activo;
   else
    delete from public.inventario_jugador where id=i.id;
   end if;
  end if;
 end loop;
 if p.estado_aprobacion is distinct from 'aprobado' then return;end if;
 -- Recupera la misma copia y el mismo progreso si vuelve a cumplir la herencia.
 update public.inventario_jugador j set es_activo=true
 from public.forja_maestra x
 where j.personaje_id=p.id and j.forja_id=x.id and j.configuracion->>'heredada'='true'
   and j.es_activo=false and x.estado='aprobado' and x.niveles_creacion ? 'visible_desde'
   and private.herencia_cumple(x.requisitos_uso,p.id);

 for f in select x.* from public.forja_maestra x where x.tipo_creacion in ('habilidad','pasiva') and x.estado='aprobado' and x.requisitos_uso->>'herencia'='true'
  and private.herencia_cumple(x.requisitos_uso,p.id) and not exists(select 1 from public.inventario_jugador j where j.personaje_id=p.id and j.forja_id=x.id) loop
  origen:=coalesce((select 'Herencia del clan '||string_agg(c.nombre,', ') from public.clanes c join public.clan_miembros m on m.clan_id=c.id and m.personaje_id=p.id where f.requisitos_uso->'clanes' ? c.id::text),'Herencia del linaje');
  insert into public.inventario_jugador(user_id,forja_id,personaje_id,nombre,tipo,descripcion,imagen_url,clase,stats,ligado_al_alma,es_activo,slot_tipo,motivo_entrega,configuracion)
  values(p.user_id,f.id,p.id,f.nombre,f.tipo,f.descripcion,f.imagen_url,f.clase,f.stats,false,true,'ninguno',origen,
   jsonb_build_object('tipo_creacion',f.tipo_creacion,'efectos',f.configuracion_dados,'reglas',f.reglas,'reglas_pasivas',f.reglas_pasivas,'requisitos_uso',f.requisitos_uso,'configuracion_invocacion',f.configuracion_invocacion,'heredada',true));
 end loop;
end;$$;

revoke all on function private.herencia_sincronizar(bigint) from public,anon,authenticated;
