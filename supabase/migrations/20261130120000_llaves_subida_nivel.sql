-- Llaves del mundo.
-- 1) La subida de nivel deja de escribir cinco atributos que ya no existen (fisico, magico, resistencia,
--    inteligencia, agilidad): ahora suma lo que el GM configure en config_subida_nivel, por cada nivel.
--    La semilla reproduce lo único que tenía efecto real: +2 vida y +1 PH (si el personaje ya usa PH).
-- 2) llaves_reemplazar_atributo: renombra o fusiona una clave de atributo en las creaciones de la Forja y
--    en los personajes, de forma atómica y solo para el GM.
begin;
create table public.config_subida_nivel(
 clave text primary key check(clave ~ '^[a-z_][a-z0-9_]{0,63}$'),
 cantidad numeric not null default 1 check(cantidad between -100 and 100 and cantidad<>0),
 solo_si_existe boolean not null default false,
 orden integer not null default 0,
 created_at timestamptz not null default now()
);
alter table public.config_subida_nivel enable row level security;
revoke all on public.config_subida_nivel from public,anon,authenticated;
grant select,insert,update,delete on public.config_subida_nivel to authenticated;
create policy config_subida_nivel_lectura on public.config_subida_nivel for select to authenticated using(true);
create policy config_subida_nivel_gm on public.config_subida_nivel for all to authenticated using((select private.tienda_es_gm())) with check((select private.tienda_es_gm()));
insert into public.config_subida_nivel(clave,cantidad,solo_si_existe,orden) values('vida',2,false,0),('ph',1,true,1);

do $$declare d text;i integer;f integer;
 inicio constant text:='n:=n+1;foco:=claves[1];';
 fin constant text:='(attrs->>''ph'')::numeric,0)+1),true);end if;';
begin
 if to_regprocedure('private.arbol_prever_experiencia(bigint,integer)') is null then return;end if;
 d:=pg_get_functiondef('private.arbol_prever_experiencia(bigint,integer)'::regprocedure);
 i:=position(inicio in d);f:=position(fin in d);
 if i=0 or f=0 or f<i then raise exception 'No se reconoce la subida de nivel del árbol.';end if;
 d:=substr(d,1,i-1)||'n:=n+1;
  for fila in select s.clave,s.cantidad,s.solo_si_existe from public.config_subida_nivel s order by s.orden,s.clave loop
   if not fila.solo_si_existe or attrs ? fila.clave then
    attrs:=jsonb_set(attrs,array[fila.clave],to_jsonb(coalesce((attrs->>fila.clave)::numeric,0)+fila.cantidad),true);
   end if;
  end loop;'||substr(d,f+length(fin));
 if position('claves text[]:=array[''fisico'',''magico'',''resistencia'',''inteligencia'',''agilidad''];' in d)=0 then raise exception 'No se reconocen las claves antiguas de la subida.';end if;
 d:=replace(d,'claves text[]:=array[''fisico'',''magico'',''resistencia'',''inteligencia'',''agilidad''];','fila record;');
 execute d;
end;$$;

create function private.llaves_reemplazar_atributo(p_de text,p_a text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare forja integer;pjs integer;
begin
 if not (select private.tienda_es_gm()) then raise exception 'Solo el GM puede reemplazar llaves.' using errcode='42501';end if;
 if p_de is null or p_a is null or p_de !~ '^[a-z_][a-z0-9_]{0,63}$' or p_a !~ '^[a-z_][a-z0-9_]{0,63}$' or p_de=p_a then
  raise exception 'Elige dos claves distintas y válidas.';end if;
 -- Si la creación ya tenía la clave nueva, se conserva su valor: el reemplazo nunca suma dos veces.
 update public.forja_maestra set stats=(stats-p_de)||case when stats ? p_a then '{}'::jsonb else jsonb_build_object(p_a,stats->p_de) end
  where jsonb_typeof(stats)='object' and stats ? p_de;
 get diagnostics forja=row_count;
 update public.personajes set atributos=(atributos-p_de)||case when atributos ? p_a then '{}'::jsonb else jsonb_build_object(p_a,atributos->p_de) end
  where jsonb_typeof(atributos)='object' and atributos ? p_de;
 get diagnostics pjs=row_count;
 return jsonb_build_object('creaciones',forja,'personajes',pjs);
end;$$;
revoke all on function private.llaves_reemplazar_atributo(text,text) from public,anon;
-- El envoltorio público es security invoker: quien llama necesita ejecutar la función privada (el GM se comprueba dentro).
grant execute on function private.llaves_reemplazar_atributo(text,text) to authenticated;
create function public.llaves_reemplazar_atributo(p_de text,p_a text) returns jsonb language sql security invoker set search_path='' as $$select private.llaves_reemplazar_atributo(p_de,p_a)$$;
-- Igual que el resto de RPC públicas: solo usuarios con sesión (el GM se comprueba dentro).
revoke all on function public.llaves_reemplazar_atributo(text,text) from public,anon;
grant execute on function public.llaves_reemplazar_atributo(text,text) to authenticated,service_role;
notify pgrst,'reload schema';
commit;
