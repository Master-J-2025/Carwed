alter table public.letters
  add column if not exists analysis text not null default '';
