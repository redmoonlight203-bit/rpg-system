-- Primitiva «Vida del objeto» (lib/manifestacion.ts): el equipamiento viviente (p. ej. Flor Negra) guarda su vida
-- actual en la instancia del inventario. Al confirmar el progreso del encuentro se escribe `stats.vida_objeto_actual`
-- de cada pieza del jugador que la cambió; el motor la lee al preparar el siguiente combate.
-- Se reescriben por texto las funciones existentes (como en 20261108144114) para no duplicar su cuerpo.
do $$
declare d text;viejo text;
begin
 d:=pg_get_functiondef('public.combate_confirmar_progreso(uuid,integer)'::regprocedure);
 viejo:='  update public.personajes set atributos=a where id=ident;';
 if position(viejo in d)=0 then raise exception 'combate_confirmar_progreso cambió: revisa la migración de vida de objetos.';end if;
 d:=replace(d,viejo,viejo||chr(10)||
 '  update public.inventario_jugador i set stats=coalesce(i.stats,''{}''::jsonb)||jsonb_build_object(''vida_objeto_actual'',least(1000000,greatest(0,floor((v.value)::text::numeric))))'||chr(10)||
 '   from jsonb_each(case when jsonb_typeof(m->''vida_objetos'')=''object'' then m->''vida_objetos'' else ''{}''::jsonb end) v'||chr(10)||
 '   where i.id::text=v.key and i.personaje_id=ident and jsonb_typeof(v.value)=''number'';');
 execute d;

 d:=pg_get_functiondef('private.encuentro_aprobar(uuid,integer,integer,text)'::regprocedure);
 viejo:='jsonb_array_length(coalesce(elemento.value->''motor''->''progreso'',''[]''))>0';
 if position(viejo in d)=0 then raise exception 'encuentro_aprobar cambió: revisa la migración de vida de objetos.';end if;
 d:=replace(d,viejo,'('||viejo||' or coalesce(elemento.value->''vida_objetos'',''{}''::jsonb)<>''{}''::jsonb)');
 execute d;
end;$$;
