-- migrate: up
-- Sitio, LinkedIn, fuente y hallazgo: vacío queda null; si hay texto, tiene que empezar con http:// o https://.

alter table public.rms_institutions
  add constraint rms_institutions_website_http
  check (website is null or website ~* '^https?://');

alter table public.rms_contacts
  add constraint rms_contacts_linkedin_url_http
  check (linkedin_url is null or linkedin_url ~* '^https?://');

alter table public.rms_rfp_sources
  add constraint rms_rfp_sources_url_http
  check (url ~* '^https?://');

alter table public.rms_rfp_findings
  add constraint rms_rfp_findings_url_http
  check (url is null or url ~* '^https?://');

notify pgrst, 'reload schema';

-- migrate: down
alter table public.rms_institutions drop constraint rms_institutions_website_http;
alter table public.rms_contacts drop constraint rms_contacts_linkedin_url_http;
alter table public.rms_rfp_sources drop constraint rms_rfp_sources_url_http;
alter table public.rms_rfp_findings drop constraint rms_rfp_findings_url_http;

notify pgrst, 'reload schema';
