CREATE OR REPLACE FUNCTION public.product_reference(p_external_ref text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'product', (
      select jsonb_build_object(
        'product_id', p.id, 'external_ref', p.external_ref,
        'official_name', p.official_name, 'brand', coalesce(b.name, p.brand_raw),
        'identity_status', p.verification_status,
        'regulatory_class', coalesce(m.regulatory_class, 'unknown'), 'category', p.category_raw,
        'scope', 'commercial_identity_only',
        'sources', coalesce((
          select jsonb_agg(x order by x->>'url') from (
            select distinct jsonb_build_object('url', s.url, 'title', s.title,
              'last_verified_at', s.last_verified_at) x
            from public.evidence e
            join public.evidence_sources es on es.evidence_id=e.id
            join public.sources s on s.id=es.source_id
            where e.product_id=p.id and e.status='yes'
              and e.field in ('reference_identity_approved_v4','reference_approved_v4','product_evidence')
              and s.url like 'https://%'
          ) approved_sources
        ), '[]'::jsonb)
      )
      from public.products p left join public.brands b on b.id=p.brand_id
      left join public.category_map m on m.category_raw=p.category_raw
      where p.external_ref=p_external_ref and p.verification_status='verified'
    ),
    'variants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'variant_id', v.id, 'product_id', p.id, 'external_ref', p.external_ref,
        'official_name', p.official_name, 'brand', b.name, 'market', v.market, 'gtin', v.gtin,
        'verification_status', least(p.verification_status, v.verification_status),
        'regulatory_class', coalesce(m.regulatory_class, 'unknown'), 'category', m.category,
        'package_text', v.package_text, 'concentration_text', v.concentration_text,
        'size_value', v.size_value, 'size_unit', v.size_unit,
        'concentration_value', v.concentration_value, 'concentration_unit', v.concentration_unit,
        'shelf_life_min_months', v.shelf_life_min_months, 'shelf_life_max_months', v.shelf_life_max_months,
        'batch_regex', v.batch_regex, 'formula_versions', public.formula_versions_for(v.id), 'reference_images', public.reference_images_for(v.id),
        'gtin_source', (select jsonb_build_object('url', s.url, 'title', s.title, 'last_verified_at', s.last_verified_at)
                        from sources s where s.id = v.gtin_source_id)))
      from product_variants v join products p on p.id = v.product_id
      left join brands b on b.id = p.brand_id left join category_map m on m.category_raw = p.category_raw
      where p.external_ref = p_external_ref), '[]'::jsonb),
    'alerts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'authority', a.authority, 'country', a.country, 'product_text', i.product_name_raw,
        'lot_text', i.batch_as_published, 'lot_scope', 'specific', 'decision_date', a.alert_date,
        'genuine_dates', i.genuine_dates_raw, 'counterfeit_dates', i.counterfeit_dates_raw, 'source_url', s.url))
      from alert_items i join regulatory_alerts a on a.id = i.alert_id join sources s on s.id = a.source_id
      join products p on p.id = i.product_id where p.external_ref = p_external_ref), '[]'::jsonb)
    || coalesce((
      select jsonb_agg(x) from product_variants v join products p on p.id = v.product_id,
        jsonb_array_elements(public.titck_alerts_for_gtin(v.gtin)) x
      where p.external_ref = p_external_ref and v.gtin is not null), '[]'::jsonb))
$function$
;
