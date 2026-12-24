-- Run in Supabase SQL Editor AFTER database/schema.sql.
-- 1. Stop visitors from listing the storage bucket (public URLs keep working).
drop policy if exists "public read files" on storage.objects;
-- 2. Contact messages are now inserted ONLY by the contact-submit Edge Function (service role).
drop policy if exists "public contact insert" on contact_messages;
alter table contact_messages add column if not exists ip_hash text;
alter table contact_messages add column if not exists is_read boolean default false;
create index if not exists contact_ip_time on contact_messages (ip_hash, created_at);
create index if not exists projects_pub on projects (visible, sort);
-- 3. Database-level URL validation (defense in depth).
alter table projects add constraint projects_urls_https check (
  (github_url is null or github_url ~* '^https?://') and (live_url is null or live_url ~* '^https?://')
  and (cover_url is null or cover_url ~* '^https?://'));
alter table certifications add constraint cert_urls_https check (
  (link_url is null or link_url ~* '^https?://') and (image_url is null or image_url ~* '^https?://'));
alter table social_links add constraint social_url_ok check (url ~* '^(https?://|mailto:)');
