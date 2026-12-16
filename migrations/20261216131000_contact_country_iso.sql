-- migrate: up
-- Los nombres en español que había en rms_contacts pasan al código ISO.
-- set_updated_at mueve updated_at en esas filas. No se desactiva el trigger.
-- El down no distingue un código cargado después: también vuelve al nombre en español.

do $$
declare
  stray text;
begin
  select country into stray
  from public.rms_contacts
  where country is not null
    and btrim(country) <> ''
    and country not in (
      'Alemania', 'Argentina', 'Austria', 'Bélgica', 'Benín', 'Brasil', 'Canadá',
      'Colombia', 'Egipto', 'España', 'Estados Unidos', 'India', 'Marruecos', 'México',
      'Noruega', 'Países Bajos', 'Panamá', 'Reino Unido', 'Sudáfrica', 'Suecia', 'Suiza'
    )
    and country not in (
      'AD','AE','AF','AG','AI','AL','AM','AO','AQ','AR','AS','AT','AU','AW','AX','AZ',
      'BA','BB','BD','BE','BF','BG','BH','BI','BJ','BL','BM','BN','BO','BQ','BR','BS',
      'BT','BV','BW','BY','BZ','CA','CC','CD','CF','CG','CH','CI','CK','CL','CM','CN',
      'CO','CR','CU','CV','CW','CX','CY','CZ','DE','DJ','DK','DM','DO','DZ','EC','EE',
      'EG','EH','ER','ES','ET','FI','FJ','FK','FM','FO','FR','GA','GB','GD','GE','GF',
      'GG','GH','GI','GL','GM','GN','GP','GQ','GR','GS','GT','GU','GW','GY','HK','HM',
      'HN','HR','HT','HU','ID','IE','IL','IM','IN','IO','IQ','IR','IS','IT','JE','JM',
      'JO','JP','KE','KG','KH','KI','KM','KN','KP','KR','KW','KY','KZ','LA','LB','LC',
      'LI','LK','LR','LS','LT','LU','LV','LY','MA','MC','MD','ME','MF','MG','MH','MK',
      'ML','MM','MN','MO','MP','MQ','MR','MS','MT','MU','MV','MW','MX','MY','MZ','NA',
      'NC','NE','NF','NG','NI','NL','NO','NP','NR','NU','NZ','OM','PA','PE','PF','PG',
      'PH','PK','PL','PM','PN','PR','PS','PT','PW','PY','QA','RE','RO','RS','RU','RW',
      'SA','SB','SC','SD','SE','SG','SH','SI','SJ','SK','SL','SM','SN','SO','SR','SS',
      'ST','SV','SX','SY','SZ','TC','TD','TF','TG','TH','TJ','TK','TL','TM','TN','TO',
      'TR','TT','TV','TW','TZ','UA','UG','UM','US','UY','UZ','VA','VC','VE','VG','VI',
      'VN','VU','WF','WS','YE','YT','ZA','ZM','ZW'
    )
  limit 1;
  if stray is not null then
    raise exception 'rms_contacts.country has no ISO mapping: %', stray;
  end if;
end $$;

update public.rms_contacts
set country = case country
  when 'Alemania' then 'DE'
  when 'Argentina' then 'AR'
  when 'Austria' then 'AT'
  when 'Bélgica' then 'BE'
  when 'Benín' then 'BJ'
  when 'Brasil' then 'BR'
  when 'Canadá' then 'CA'
  when 'Colombia' then 'CO'
  when 'Egipto' then 'EG'
  when 'España' then 'ES'
  when 'Estados Unidos' then 'US'
  when 'India' then 'IN'
  when 'Marruecos' then 'MA'
  when 'México' then 'MX'
  when 'Noruega' then 'NO'
  when 'Países Bajos' then 'NL'
  when 'Panamá' then 'PA'
  when 'Reino Unido' then 'GB'
  when 'Sudáfrica' then 'ZA'
  when 'Suecia' then 'SE'
  when 'Suiza' then 'CH'
  else country
end
where country in (
  'Alemania', 'Argentina', 'Austria', 'Bélgica', 'Benín', 'Brasil', 'Canadá',
  'Colombia', 'Egipto', 'España', 'Estados Unidos', 'India', 'Marruecos', 'México',
  'Noruega', 'Países Bajos', 'Panamá', 'Reino Unido', 'Sudáfrica', 'Suecia', 'Suiza'
);

alter table public.rms_contacts drop constraint if exists rms_contacts_country_iso;

alter table public.rms_contacts
  add constraint rms_contacts_country_iso
  check (
    country is null
    or country in (
      'AD','AE','AF','AG','AI','AL','AM','AO','AQ','AR','AS','AT','AU','AW','AX','AZ',
      'BA','BB','BD','BE','BF','BG','BH','BI','BJ','BL','BM','BN','BO','BQ','BR','BS',
      'BT','BV','BW','BY','BZ','CA','CC','CD','CF','CG','CH','CI','CK','CL','CM','CN',
      'CO','CR','CU','CV','CW','CX','CY','CZ','DE','DJ','DK','DM','DO','DZ','EC','EE',
      'EG','EH','ER','ES','ET','FI','FJ','FK','FM','FO','FR','GA','GB','GD','GE','GF',
      'GG','GH','GI','GL','GM','GN','GP','GQ','GR','GS','GT','GU','GW','GY','HK','HM',
      'HN','HR','HT','HU','ID','IE','IL','IM','IN','IO','IQ','IR','IS','IT','JE','JM',
      'JO','JP','KE','KG','KH','KI','KM','KN','KP','KR','KW','KY','KZ','LA','LB','LC',
      'LI','LK','LR','LS','LT','LU','LV','LY','MA','MC','MD','ME','MF','MG','MH','MK',
      'ML','MM','MN','MO','MP','MQ','MR','MS','MT','MU','MV','MW','MX','MY','MZ','NA',
      'NC','NE','NF','NG','NI','NL','NO','NP','NR','NU','NZ','OM','PA','PE','PF','PG',
      'PH','PK','PL','PM','PN','PR','PS','PT','PW','PY','QA','RE','RO','RS','RU','RW',
      'SA','SB','SC','SD','SE','SG','SH','SI','SJ','SK','SL','SM','SN','SO','SR','SS',
      'ST','SV','SX','SY','SZ','TC','TD','TF','TG','TH','TJ','TK','TL','TM','TN','TO',
      'TR','TT','TV','TW','TZ','UA','UG','UM','US','UY','UZ','VA','VC','VE','VG','VI',
      'VN','VU','WF','WS','YE','YT','ZA','ZM','ZW'
    )
  );

-- migrate: down
-- Vuelve a los nombres en español de esta migración. Un contacto cargado después
-- con uno de estos códigos también queda con ese nombre. updated_at se mueve.

alter table public.rms_contacts drop constraint if exists rms_contacts_country_iso;

update public.rms_contacts
set country = case country
  when 'DE' then 'Alemania'
  when 'AR' then 'Argentina'
  when 'AT' then 'Austria'
  when 'BE' then 'Bélgica'
  when 'BJ' then 'Benín'
  when 'BR' then 'Brasil'
  when 'CA' then 'Canadá'
  when 'CO' then 'Colombia'
  when 'EG' then 'Egipto'
  when 'ES' then 'España'
  when 'US' then 'Estados Unidos'
  when 'IN' then 'India'
  when 'MA' then 'Marruecos'
  when 'MX' then 'México'
  when 'NO' then 'Noruega'
  when 'NL' then 'Países Bajos'
  when 'PA' then 'Panamá'
  when 'GB' then 'Reino Unido'
  when 'ZA' then 'Sudáfrica'
  when 'SE' then 'Suecia'
  when 'CH' then 'Suiza'
  else country
end
where country in (
  'DE', 'AR', 'AT', 'BE', 'BJ', 'BR', 'CA', 'CO', 'EG', 'ES', 'US',
  'IN', 'MA', 'MX', 'NO', 'NL', 'PA', 'GB', 'ZA', 'SE', 'CH'
);
