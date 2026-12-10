-- Read-only readiness derived from existing evidence, variants, formulas and images.
-- No records are promoted and no existing grants or RLS policies are changed.
create or replace function public.reference_readiness_for(p_variant uuid)
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
with target as (
 select v.*,p.verification_status as product_status from public.product_variants v
 join public.products p on p.id=v.product_id where v.id=p_variant
), reviewed as (
 select distinct e.field,e.last_verified_at,s.url
 from target v join public.evidence e on e.product_id=v.product_id and e.variant_id=v.id
 join public.evidence_sources es on es.evidence_id=e.id join public.sources s on s.id=es.source_id
 where e.status='yes' and e.last_verified_at is not null and e.last_verified_at<=current_date and s.url like 'https://%'
), images as (
 select least(count(distinct r.view),count(distinct r.storage_path))::int n
 from public.reference_images r join public.sources s on s.id=r.source_id
 where r.variant_id=p_variant and r.review_status='approved' and r.view in ('front','back') and s.url like 'https://%'
), formula as (
 select exists(select 1 from public.formula_versions f join public.sources s on s.id=f.source_id
 where f.variant_id=p_variant and f.review_status='approved' and f.valid_from<=current_date and f.source_date<=current_date
 and s.url like 'https://%' and exists(select 1 from public.variant_ingredients vi where vi.formula_version_id=f.id)
 and not exists(select 1 from public.variant_ingredients vi where vi.formula_version_id=f.id and vi.ingredient_id is null)) ok
)
select jsonb_build_object(
 'reference_approved',v.product_status='verified' and v.verification_status='verified' and exists(select 1 from reviewed where field='reference_package_approved'),
 'regulatory_review_complete',(select count(distinct field)=3 from reviewed where field in ('reference_scientific_review','reference_regulatory_review_EU','reference_regulatory_review_US')),
 'identifier_verified',v.gtin_source_id is not null and exists(select 1 from public.sources s where s.id=v.gtin_source_id and s.url like 'https://%')
   and case when v.gtin ~ '^[0-9]{14}$' then (select sum(substring(v.gtin from i for 1)::int*case when i%2=1 then 3 else 1 end) from generate_series(1,14) i)%10=0 else false end,
 'ingredients_verified',(select ok from formula),
 'package_views_verified',(select n from images),
 'variant_resolved',v.verification_status='verified' and v.market is not null and v.size_value is not null and v.size_unit is not null,
 'review_source_url',(select url from reviewed where field='reference_package_approved' order by last_verified_at desc,url limit 1),
 'reviewed_on',(select last_verified_at from reviewed where field='reference_package_approved' order by last_verified_at desc,url limit 1)
) from target v
$$;
revoke all on function public.reference_readiness_for(uuid) from public,anon,authenticated;
-- Existing public RPC remains the only entry point; retain its signature, ACL and owner.
do $apply$
declare definition text;
begin
 definition:=pg_get_functiondef('public.product_reference(text)'::regprocedure);
 if position('public.reference_readiness_for(v.id)' in definition)=0 then
   if position($needle$'variant_id', v.id,$needle$ in definition)=0 then raise exception 'Unexpected reference RPC shape'; end if;
   definition:=replace(definition,$needle$'variant_id', v.id,$needle$,$replacement$'readiness', public.reference_readiness_for(v.id), 'variant_id', v.id,$replacement$);
   execute definition;
 end if;
end $apply$;
