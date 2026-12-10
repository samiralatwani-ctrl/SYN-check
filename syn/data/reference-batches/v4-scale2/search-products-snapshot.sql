CREATE OR REPLACE FUNCTION public.search_products(p_query text, p_limit integer DEFAULT 20)
 RETURNS TABLE(external_ref text, official_name text, brand text, category_raw text, verification_status verification_status, has_gtin boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p.external_ref, p.official_name, coalesce(b.name, p.brand_raw), p.category_raw, p.verification_status,
         exists (select 1 from product_variants v where v.product_id = p.id and v.gtin is not null)
  from products p left join brands b on b.id = p.brand_id
  where length(trim(p_query)) >= 2
    and (fold(p.official_name) like '%' || fold(p_query) || '%' or fold(coalesce(b.name, p.brand_raw)) like '%' || fold(p_query) || '%')
  order by (p.verification_status = 'verified') desc, similarity(fold(p.official_name), fold(p_query)) desc, p.external_ref
  limit least(greatest(p_limit, 1), 50)
$function$
