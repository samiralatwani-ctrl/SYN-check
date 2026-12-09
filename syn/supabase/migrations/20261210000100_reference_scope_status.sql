-- Add independent identity/GTIN scope. Preserve conservative legacy status and verdict inputs.
CREATE OR REPLACE FUNCTION public.lookup_gtin(p_gtin14 text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'gtin', p_gtin14,
    'variants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'variant_id', v.id, 'product_id', p.id, 'external_ref', p.external_ref,
        'official_name', p.official_name, 'brand', b.name, 'market', v.market,
        'identity_status', p.verification_status,
        'variant_status', v.verification_status,
        'identity_barcode_verified', (p.verification_status = 'verified' and v.verification_status <> 'retired' and exists (
          select 1 from evidence e where e.product_id=p.id and e.variant_id=v.id
            and e.field='reference_approved_v4' and e.status='yes' and e.value_text=v.gtin
            and exists (select 1 from evidence_sources es join sources s on s.id=es.source_id
                        where es.evidence_id=e.id and s.url like 'https://%')
        )),
        'verification_status', case when p.verification_status='retired' or v.verification_status='retired' then 'retired'::verification_status else least(p.verification_status, v.verification_status) end,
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
      where v.gtin = p_gtin14), '[]'::jsonb),
    'alerts', public.titck_alerts_for_gtin(p_gtin14) || coalesce((
      select jsonb_agg(jsonb_build_object(
        'authority', a.authority, 'country', a.country, 'product_text', i.product_name_raw,
        'lot_text', i.batch_as_published, 'lot_scope', 'specific', 'decision_date', a.alert_date,
        'genuine_dates', i.genuine_dates_raw, 'counterfeit_dates', i.counterfeit_dates_raw,
        'source_url', s.url))
      from alert_items i join regulatory_alerts a on a.id = i.alert_id join sources s on s.id = a.source_id
      join product_variants v on v.product_id = i.product_id where v.gtin = p_gtin14), '[]'::jsonb))
$function$
;
