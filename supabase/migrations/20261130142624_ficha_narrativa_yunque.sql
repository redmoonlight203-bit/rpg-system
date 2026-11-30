begin;

alter table public.forja_maestra add column textos_poderes jsonb;
alter table public.forja_maestra add constraint forja_textos_poderes_validos check (
  textos_poderes is null or (
    jsonb_typeof(textos_poderes) = 'object'
    and octet_length(textos_poderes::text) <= 160000
    and not jsonb_path_exists(textos_poderes, '$.* ? (@.type() != "string")')
  )
);

alter table public.forja_maestra add constraint forja_etapa_lore_valida check (
  not (linea_evolutiva ? 'actual_lore') or (
    jsonb_typeof(linea_evolutiva->'actual_lore') = 'string'
    and coalesce(linea_evolutiva->'etapas' @> jsonb_build_array(jsonb_build_object('id',linea_evolutiva->'actual_lore')),false)
  )
);

notify pgrst,'reload schema';
commit;
