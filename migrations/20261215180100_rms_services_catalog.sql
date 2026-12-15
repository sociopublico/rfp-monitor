-- migrate: up
-- Nombres nuevos del catálogo. Los tres que ya estaban (Editorial, Narrative & Scrollytelling, Website & AI) no se tocan.

insert into public.rms_services (name)
values
  ('MEL'),
  ('Web'),
  ('Data visualization'),
  ('Communication strategy'),
  ('Design'),
  ('Event'),
  ('Capacity building'),
  ('Video'),
  ('Scrollytelling'),
  ('Infographic'),
  ('Publication design'),
  ('Presentation design'),
  ('Visual identity & branding'),
  ('Social media management'),
  ('Social media assets'),
  ('Event communication strategy'),
  ('Narrative development'),
  ('AI agent creation'),
  ('RAG')
on conflict (name) do nothing;

notify pgrst, 'reload schema';

-- migrate: down
-- Borra solo estos nombres. Si una propuesta los tenía, el vínculo se va con el servicio.
delete from public.rms_services
where name in (
  'MEL',
  'Web',
  'Data visualization',
  'Communication strategy',
  'Design',
  'Event',
  'Capacity building',
  'Video',
  'Scrollytelling',
  'Infographic',
  'Publication design',
  'Presentation design',
  'Visual identity & branding',
  'Social media management',
  'Social media assets',
  'Event communication strategy',
  'Narrative development',
  'AI agent creation',
  'RAG'
);

notify pgrst, 'reload schema';
