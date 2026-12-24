# Sakura Portfolio (Vite + Supabase)

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env` and fill in your Supabase URL and **anon** key (never the service_role key).
3. `npm run dev`, then open the printed address. Admin: `/admin.html`.

## Database (run in Supabase SQL Editor, in order)
1. `database/schema.sql`
2. `database/migrations/001_hardening.sql`
3. Create your admin user (Authentication > Users), turn off signups, then:
   `insert into admins select id from auth.users where email = 'you@example.com';`

## Contact form (required for it to work)
Visitors no longer write to the database directly. Deploy the Edge Function:
```
npm i -g supabase && supabase login && supabase link --project-ref YOUR_REF
supabase functions deploy contact-submit
supabase secrets set SITE_ORIGIN=https://your-site.vercel.app IP_SALT=any-long-random-string
```
Rate limit: 5 messages/hour per visitor, 100/hour overall. The visitor IP comes from a request header, so treat this as strong spam reduction, not a guarantee.

## Deploy (Vercel)
Import the GitHub repo. Add env vars `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Build: `npm run build`, output: `dist`. `vercel.json` adds the security headers and CSP, and `/admin` works through `cleanUrls`.

## Status
Verified: `npm run build` succeeds, and the built pages contain no inline scripts.
NOT verified (needs your Supabase project): login, CRUD, uploads, contact function, RLS behavior, CSP in a real browser.
