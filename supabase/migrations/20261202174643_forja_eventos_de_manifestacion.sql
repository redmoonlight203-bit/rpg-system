-- Guarda en la Forja los mismos eventos, condiciones y destinos que acepta el motor.
create or replace function public.forja_validar_bloque_motor(v jsonb, clase text, profundidad integer default 0) returns void language plpgsql set search_path=public,pg_temp as $$
declare x jsonb;k text;t text;
begin
 if profundidad>8 or jsonb_typeof(v) is distinct from 'object' then raise exception 'Bloque de regla inválido o demasiado profundo.';end if;
 t:=v->>'tipo';
 if clase='valor' then
  for k in select jsonb_object_keys(v) loop
   if k not in ('dados','caras','bono','atributo','desde','escala','evento') then raise exception 'Campo de fórmula desconocido: %',k;end if;
  end loop;
  for k in select unnest(array['dados','caras','bono','escala']) loop
   if v ? k and (jsonb_typeof(v->k)<>'number' or abs((v->>k)::numeric)>1000000) then raise exception 'Fórmula inválida.';end if;
  end loop;
  if v ? 'dados' and ((v->>'dados')::numeric not between 0 and 100 or (v->>'dados')::numeric<>trunc((v->>'dados')::numeric)) then raise exception 'Dados inválidos.';end if;
  if coalesce((v->>'dados')::numeric,0)>0 and (not v ? 'caras' or (v->>'caras')::numeric not between 2 and 1000 or (v->>'caras')::numeric<>trunc((v->>'caras')::numeric)) then raise exception 'Caras inválidas.';end if;
  if v ? 'desde' and v->>'desde' not in ('yo','actor','objetivo') then raise exception 'Sujeto inválido.';end if;
  if v ? 'atributo' and v->>'atributo' !~ '^[a-z_][a-z0-9_]{0,63}$' then raise exception 'Atributo inválido.';end if;
  return;
 end if;
 if clase='condicion' then
  if t is null or t not in ('estado_terminado','siempre','todas','alguna','no','estado','comparar','elemento','probabilidad','distancia') then raise exception 'Condición desconocida.';end if;
  if t='distancia' then
   if coalesce(v->>'sujeto','') not in ('actor','objetivo') or coalesce(v->>'operador','') not in ('<=','>=') or
      jsonb_typeof(v->'valor') is distinct from 'number' or (v->>'valor')::numeric not between 0 and 60 or
      (v->>'valor')::numeric<>trunc((v->>'valor')::numeric) then raise exception 'Distancia inválida.'; end if;
   return;
  end if;
  if t='estado_terminado' then if length(btrim(coalesce(v->>'clave',''))) not between 1 and 100 then raise exception 'Falta clave de estado terminado.';end if;return;end if;
  if t in ('todas','alguna') then
   if jsonb_typeof(v->'condiciones') is distinct from 'array' or jsonb_array_length(v->'condiciones') not between 1 and 50 then raise exception 'Grupo inválido.';end if;
   for x in select value from jsonb_array_elements(v->'condiciones') loop perform public.forja_validar_bloque_motor(x,'condicion',profundidad+1);end loop;
  elsif t='no' then perform public.forja_validar_bloque_motor(v->'condicion','condicion',profundidad+1);
  elsif t in ('estado','comparar') then
   if coalesce(v->>'sujeto','') not in ('yo','actor','objetivo') then raise exception 'Sujeto inválido.';end if;
   if t='estado' and (length(btrim(coalesce(v->>'estado',''))) not between 1 and 100) then raise exception 'Estado inválido.';end if;
   if t='comparar' and (coalesce(v->>'atributo','') !~ '^[a-z_][a-z0-9_]{0,63}$' or coalesce(v->>'operador','') not in ('<','<=','=','>=','>') or jsonb_typeof(v->'valor') is distinct from 'number' or abs((v->>'valor')::numeric)>1000000) then raise exception 'Comparación inválida.';end if;
  elsif t='elemento' and coalesce(v->>'elemento','') not in ('ninguno','fuego','agua','hielo','electricidad','luz_sagrada') then raise exception 'Elemento inválido.';
  elsif t='probabilidad' and (jsonb_typeof(v->'porcentaje') is distinct from 'number' or (v->>'porcentaje')::numeric not between 0 and 100) then raise exception 'Probabilidad inválida.';end if;
  return;
 end if;
 if t is null or t not in ('atributo','transformar','estado','quitar_estado','dano','curar','ph','fatiga','perder_accion','salvacion','condicional','habilidad','mensaje') or coalesce(v->>'destino','') not in ('yo','actor','objetivo','aliados','enemigos','todos','cercanos') then raise exception 'Efecto inválido.';end if;
 if v ? 'radio' and (jsonb_typeof(v->'radio') is distinct from 'number' or (v->>'radio')::numeric not between 1 and 20 or
    (v->>'radio')::numeric<>trunc((v->>'radio')::numeric)) then raise exception 'Radio inválido.'; end if;
 for k in select unnest(array['duracion','limite']) loop
  if v ? k and (jsonb_typeof(v->k)<>'number' or (v->>k)::numeric not between 0 and 1000000 or (v->>k)::numeric<>trunc((v->>k)::numeric)) then raise exception 'Duración o límite inválido.';end if;
 end loop;
 if v ? 'valor' then
  if jsonb_typeof(v->'valor')='object' then perform public.forja_validar_bloque_motor(v->'valor','valor',profundidad+1);
  elsif jsonb_typeof(v->'valor')<>'number' or abs((v->>'valor')::numeric)>1000000 then raise exception 'Valor inválido.';end if;
 end if;
 if t='atributo' and (coalesce(v->>'atributo','') !~ '^[a-z_][a-z0-9_]{0,63}$' or coalesce(v->>'operacion','') not in ('sumar','multiplicar','fijar') or not v ? 'valor') then raise exception 'Cambio de atributo inválido.';end if;
 if coalesce((v->>'permanente')::boolean,false) and (t<>'atributo' or v->>'operacion'<>'sumar') then raise exception 'Los cambios permanentes deben sumar un atributo.';end if;
 if t in ('estado','quitar_estado','transformar') and length(btrim(coalesce(v->>'clave',''))) not between 1 and 100 then raise exception 'Falta clave de estado o forma.';end if;
 if t='transformar' then
  if jsonb_typeof(v->'cambios') is distinct from 'array' or jsonb_array_length(v->'cambios') not between 1 and 30 then raise exception 'Transformación inválida.';end if;
  for x in select value from jsonb_array_elements(v->'cambios') loop perform public.forja_validar_bloque_motor(x||'{"tipo":"atributo","destino":"yo"}'::jsonb,'efecto',profundidad+1);end loop;
 end if;
 if t in ('salvacion','condicional') then
  if t='salvacion' and (coalesce(v->>'atributo','') !~ '^[a-z_][a-z0-9_]{0,63}$' or jsonb_typeof(v->'cd') is distinct from 'number' or (v->>'cd')::numeric not between 1 and 1000) then raise exception 'Salvación inválida.';end if;
  if t='condicional' then perform public.forja_validar_bloque_motor(v->'condicion','condicion',profundidad+1);end if;
  for k in select unnest(array['exito','fallo']) loop
   if jsonb_typeof(coalesce(v->k,'[]'))<>'array' or jsonb_array_length(coalesce(v->k,'[]'))>50 then raise exception 'Rama inválida.';end if;
   for x in select value from jsonb_array_elements(coalesce(v->k,'[]')) loop perform public.forja_validar_bloque_motor(x,'efecto',profundidad+1);end loop;
  end loop;
 end if;
 if t='habilidad' and (jsonb_typeof(v->'accion') is distinct from 'object' or coalesce(v->'accion'->>'efecto','') not in ('dano','curacion','recuperar_ph','reducir_fatiga','estado','crear_arma') or length(btrim(coalesce(v->'accion'->>'nombre','')))=0 or jsonb_typeof(v->'accion'->'cantidad') is distinct from 'number' or (v->'accion'->>'cantidad')::numeric not between 0 and 100 or jsonb_typeof(v->'accion'->'caras') is distinct from 'number' or (v->'accion'->>'caras')::numeric not between 2 and 1000) then raise exception 'Acción temporal inválida.';end if;
end;$$;
create or replace function public.forja_validar_motor() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare r jsonb;e jsonb;modulo jsonb;k text;ids text[]:='{}';
begin
 if jsonb_typeof(new.reglas)<>'array' or jsonb_array_length(new.reglas)>40 or octet_length(new.reglas::text)>200000 then raise exception 'Máximo 40 reglas y 200 KB por creación.';end if;
 for r in select value from jsonb_array_elements(new.reglas) loop
  if jsonb_typeof(r)<>'object' or length(btrim(coalesce(r->>'id','')))=0 or r->>'id'=any(ids) or length(btrim(coalesce(r->>'nombre',''))) not between 1 and 120 or coalesce(r->>'evento','') not in ('equipar','desequipar','fin_efecto','usar','inicio_combate','inicio_turno','fin_turno','atacar','impactar','fallar','recibir_dano','causar_dano','matar','morir','fin_combate','ser_atacado','muerte_cercana','unirse','separarse') then raise exception 'Regla inválida.';end if;
  if r ? 'alcance_evento' and (jsonb_typeof(r->'alcance_evento') is distinct from 'number' or
     (r->>'alcance_evento')::numeric not between 1 and 20 or (r->>'alcance_evento')::numeric<>trunc((r->>'alcance_evento')::numeric)) then
    raise exception 'Alcance del evento inválido.';
  end if;
  ids:=array_append(ids,r->>'id');
  for k in select unnest(array['coste_ph','coste_fatiga','enfriamiento','usos','prioridad']) loop
   if jsonb_typeof(r->k) is distinct from 'number' or (r->>k)::numeric<>trunc((r->>k)::numeric) or (r->>k)::numeric not between (case when k='prioridad' then -1000 else 0 end) and (case when k='prioridad' then 1000 else 1000000 end) then raise exception 'Costes o límites inválidos.';end if;
  end loop;
  perform public.forja_validar_bloque_motor(r->'condicion','condicion');
  if jsonb_typeof(r->'efectos') is distinct from 'array' or jsonb_array_length(r->'efectos') not between 1 and 50 then raise exception 'Configura los efectos.';end if;
  for e in select value from jsonb_array_elements(r->'efectos') loop perform public.forja_validar_bloque_motor(e,'efecto');end loop;
 end loop;
 for e in select value from jsonb_array_elements(new.configuracion_dados) loop
  if e ? 'orden_condicionada' then
   modulo:=e->'orden_condicionada';
   if jsonb_typeof(modulo) is distinct from 'object' or e->>'efecto' is distinct from 'estado' or
      coalesce(e->'tablero'->>'forma','')<>'individual' or coalesce(e->'tablero'->>'afecta','')='yo' or
      coalesce(e->'salvacion'->>'exito','')<>'anula' or e->>'solo_pasivo'='true' or
      coalesce(modulo->>'disparador','') not in ('ataque','tecnica','movimiento') or
      coalesce(modulo->>'resultado','') not in ('redirigir_aliado','cancelar') or
      (modulo->>'resultado'='redirigir_aliado' and modulo->>'disparador'<>'ataque') then raise exception 'Orden condicionada inválida.'; end if;
   for k in select unnest(array['rondas','max_activas']) loop
    if jsonb_typeof(modulo->k) is distinct from 'number' or (modulo->>k)::numeric not between 1 and 10 or
       (modulo->>k)::numeric<>trunc((modulo->>k)::numeric) then raise exception 'Límites de la orden inválidos.'; end if;
   end loop;
  end if;
  if e ? 'contencion' then
   modulo:=e->'contencion';
   if jsonb_typeof(modulo) is distinct from 'object' or e->>'solo_pasivo' is distinct from 'true' or
      jsonb_typeof(modulo->'umbral_pct') is distinct from 'number' or (modulo->>'umbral_pct')::numeric not between 1 and 99 or
      jsonb_typeof(modulo->'caras') is distinct from 'number' or (modulo->>'caras')::numeric not between 2 and 100 or
      jsonb_typeof(modulo->'dados_por_turno') is distinct from 'number' or (modulo->>'dados_por_turno')::numeric not between 1 and 10 then
     raise exception 'Contención inválida.';
   end if;
   for k in select unnest(array['umbral_pct','caras','dados_por_turno']) loop
    if (modulo->>k)::numeric<>trunc((modulo->>k)::numeric) then raise exception 'La contención necesita valores enteros.'; end if;
   end loop;
  end if;
  if e ? 'requisito_forma' and (coalesce(e->'requisito_forma'->>'atributo','') !~ '^[a-z_][a-z0-9_]{0,63}$' or jsonb_typeof(e->'requisito_forma'->'minimo') is distinct from 'number') then raise exception 'Requisito de forma inválido.';end if;
 end loop;return new;
end;$$;
