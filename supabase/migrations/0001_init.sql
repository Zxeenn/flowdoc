-- FlowDoc initial schema, RLS and storage policies.
create extension if not exists "pgcrypto";

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text check (char_length(display_name) <= 120),
  company_name text check (char_length(company_name) <= 120),
  accent_color text not null default '#1d4ed8' check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  footer_text text check (char_length(footer_text) <= 200),
  created_at timestamptz not null default now()
);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 500),
  schema_json jsonb not null,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_system and user_id is null) or (not is_system and user_id is not null))
);
create trigger templates_updated before update on public.templates
  for each row execute function public.set_updated_at();

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid not null references public.templates(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 160),
  values_json jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','ready','generated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index documents_user_idx on public.documents(user_id, updated_at desc);
create trigger documents_updated before update on public.documents
  for each row execute function public.set_updated_at();

create table public.pdf_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  storage_path text not null,
  status text not null default 'complete' check (status in ('complete','failed')),
  created_at timestamptz not null default now()
);
create index pdf_exports_user_idx on public.pdf_exports(user_id, created_at desc);

-- Billing (optional, Stripe TEST MODE only; unvalidated for production)
create table public.credits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 5 check (balance >= 0),
  stripe_customer_id text,
  updated_at timestamptz not null default now()
);
create table public.stripe_events (
  id text primary key,
  created_at timestamptz not null default now()
);

-- ---------- new-user bootstrap ----------
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, display_name)
    values (new.id, new.email, split_part(coalesce(new.email, ''), '@', 1));
  insert into public.credits (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- credit functions ----------
create function public.consume_credit() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.credits set balance = balance - 1, updated_at = now()
   where user_id = auth.uid() and balance > 0;
  return found;
end $$;
revoke all on function public.consume_credit() from public, anon;
grant execute on function public.consume_credit() to authenticated;

-- Idempotent credit grant; callable only with the service role (Stripe webhook).
create function public.apply_credit_purchase(p_event_id text, p_user uuid, p_amount integer, p_customer text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into public.stripe_events (id) values (p_event_id) on conflict do nothing;
  if not found then return false; end if;
  insert into public.credits (user_id, balance, stripe_customer_id)
    values (p_user, p_amount, p_customer)
    on conflict (user_id) do update
      set balance = public.credits.balance + p_amount,
          stripe_customer_id = coalesce(excluded.stripe_customer_id, public.credits.stripe_customer_id),
          updated_at = now();
  return true;
end $$;
revoke all on function public.apply_credit_purchase(text, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.apply_credit_purchase(text, uuid, integer, text) to service_role;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.templates enable row level security;
alter table public.documents enable row level security;
alter table public.pdf_exports enable row level security;
alter table public.credits enable row level security;
alter table public.stripe_events enable row level security;  -- no policies: service role only

create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- System templates are readable by everyone signed in and are read-only.
create policy templates_select on public.templates for select to authenticated
  using (is_system or user_id = auth.uid());
create policy templates_insert_own on public.templates for insert to authenticated
  with check (user_id = auth.uid() and not is_system);
create policy templates_update_own on public.templates for update to authenticated
  using (user_id = auth.uid() and not is_system)
  with check (user_id = auth.uid() and not is_system);
create policy templates_delete_own on public.templates for delete to authenticated
  using (user_id = auth.uid() and not is_system);

create policy documents_select_own on public.documents for select to authenticated using (user_id = auth.uid());
create policy documents_insert_own on public.documents for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.templates t where t.id = template_id));
create policy documents_update_own on public.documents for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.templates t where t.id = template_id));
create policy documents_delete_own on public.documents for delete to authenticated using (user_id = auth.uid());

create policy exports_select_own on public.pdf_exports for select to authenticated using (user_id = auth.uid());
create policy exports_insert_own on public.pdf_exports for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.documents d where d.id = document_id and d.user_id = auth.uid()));

create policy credits_select_own on public.credits for select to authenticated using (user_id = auth.uid());

-- ---------- Storage: private bucket, objects under "<user_id>/..." ----------
insert into storage.buckets (id, name, public) values ('pdfs', 'pdfs', false) on conflict (id) do nothing;

create policy pdfs_select_own on storage.objects for select to authenticated
  using (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy pdfs_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy pdfs_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);
