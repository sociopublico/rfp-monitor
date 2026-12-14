-- migrate: up
alter table public.rms_followups drop constraint rms_followups_task_type_check;

alter table public.rms_followups
  add constraint rms_followups_task_type_check
  check (
    task_type = any (array[
      'follow_up'::text,
      'send_proposal'::text,
      'prep_meeting'::text,
      'contact'::text,
      'review_document'::text,
      'send_email'::text,
      'other'::text
    ])
  );

-- migrate: down
-- Falla si ya hay un seguimiento con task_type = send_email.
alter table public.rms_followups drop constraint rms_followups_task_type_check;

alter table public.rms_followups
  add constraint rms_followups_task_type_check
  check (
    task_type = any (array[
      'follow_up'::text,
      'send_proposal'::text,
      'prep_meeting'::text,
      'contact'::text,
      'review_document'::text,
      'other'::text
    ])
  );
