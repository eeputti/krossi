-- Viikkoraportti: every Meta ad of the 8.12. campaign gets its own row (and € field in Ylläpito)
-- even before anyone joins through it. Ad links: krossi.app/?ref=meta-<name>.
create or replace function public.krossi_report_known_ads()
returns text[] language sql immutable
as $$ select array['meta-etsitko', 'meta-uutta', 'meta-arvonta', 'meta-taso', 'meta-peruu', 'meta-chatti', 'meta-muutit'] $$;
