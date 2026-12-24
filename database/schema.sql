-- Run this whole file once in Supabase: SQL Editor > New query > Run.
create extension if not exists pgcrypto;

create table admins (user_id uuid primary key references auth.users on delete cascade);
create function is_admin() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from admins where user_id = auth.uid()) $$;

create table profile (id int primary key default 1 check (id = 1), name text, tagline text, intro text,
  photo_url text, resume_url text, email text, updated_at timestamptz default now());
create table about (id int primary key default 1 check (id = 1), body text, updated_at timestamptz default now());
create table website_settings (key text primary key, value text);
create table social_links (id uuid primary key default gen_random_uuid(), label text not null, url text not null,
  sort int default 0, visible boolean default true);
create table skills (id uuid primary key default gen_random_uuid(), name text not null, category text, icon text,
  level text, sort int default 0, visible boolean default true);
create table projects (id uuid primary key default gen_random_uuid(), title text not null, summary text, details text,
  tech text, category text, github_url text, live_url text, status text, started date, finished date,
  featured boolean default false, cover_url text, sort int default 0, visible boolean default true,
  created_at timestamptz default now());
create table education (id uuid primary key default gen_random_uuid(), institution text not null, degree text,
  department text, duration text, grade text, details text, sort int default 0, visible boolean default true);
create table experience (id uuid primary key default gen_random_uuid(), organization text not null, position text,
  type text, duration text, description text, tech text, certificate_url text, sort int default 0,
  visible boolean default true);
create table certifications (id uuid primary key default gen_random_uuid(), title text not null, issuer text,
  kind text, date_text text, image_url text, link_url text, sort int default 0, visible boolean default true);
create table contact_messages (id uuid primary key default gen_random_uuid(), name text not null, email text not null,
  subject text, message text not null, created_at timestamptz default now());

-- Row Level Security
alter table admins enable row level security;
create policy "own admin row" on admins for select using (user_id = auth.uid());

do $$ declare t text; begin
  foreach t in array array['profile','about','website_settings','social_links','skills','projects','education',
                           'experience','certifications','contact_messages'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "admin all" on %I for all using (is_admin()) with check (is_admin())', t);
  end loop;
  foreach t in array array['profile','about','website_settings'] loop
    execute format('create policy "public read" on %I for select using (true)', t);
  end loop;
  foreach t in array array['social_links','skills','projects','education','experience','certifications'] loop
    execute format('create policy "public read published" on %I for select using (visible)', t);
  end loop;
end $$;

-- Visitors may only INSERT contact messages, and only valid ones.
create policy "public contact insert" on contact_messages for insert to anon, authenticated
  with check (length(name) between 1 and 100 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
              and length(coalesce(subject, '')) <= 150 and length(message) between 5 and 3000);

-- File storage: public read, admin-only write, 5 MB limit, images + PDF only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', true, 5242880,
        array['image/jpeg','image/png','image/webp','application/pdf']) on conflict do nothing;
create policy "public read files" on storage.objects for select using (bucket_id = 'portfolio');
create policy "admin write files" on storage.objects for all
  using (bucket_id = 'portfolio' and is_admin()) with check (bucket_id = 'portfolio' and is_admin());

insert into profile (id) values (1);
insert into about (id) values (1);

-- AFTER you create your admin user (Authentication > Users > Add user), run:
-- insert into admins select id from auth.users where email = 'YOUR_EMAIL_HERE';
