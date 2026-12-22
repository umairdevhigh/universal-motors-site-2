# Universal Motors Portal — Supabase setup

This portal uses Supabase Free for PostgreSQL, Auth and private file storage. No paid plan or automatic upgrade is required by the application. Supabase currently lists the Free plan at $0, with 500 MB database, 1 GB storage and 50,000 monthly active users; projects may pause after a week of inactivity. Check current limits before launch.

## 1. Create a free project
1. Create a Supabase account and a new project on the Free plan.
2. Do not add billing details or upgrade.
3. In SQL Editor, run `migrations/202612220001_portal_schema.sql`.
4. Copy the Project URL and publishable/anon key from Project Settings → API.

## 2. Configure the app
Add these to Vercel Project → Settings → Environment Variables (Preview first):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Never expose a service-role key in browser code. The portal uses authenticated Supabase sessions and Row Level Security.

## 3. Username/password login without verification email
This implementation uses the username as the login identity. Internally, it maps the username to a reserved, non-deliverable `@accounts.invalid` identity for Supabase Auth. The user's contact email is stored separately and is optional. In Supabase Authentication → Providers → Email, disable **Confirm email** so sign-up returns a usable session without sending a verification email. Do not use the contact email as the login username.

Important trade-off: because no real email verification or recovery flow is configured, users cannot recover a forgotten password by email. Admin-assisted recovery must be handled securely. Do not add a public password reset endpoint that relies on the synthetic address.

## 4. Promote the first administrator
1. Register the trusted administrator account through the normal signup flow.
2. Find its UUID in Authentication → Users.
3. Run the commented SQL promotion statement from the migration, replacing the placeholder UUID.
4. Admin role cannot be selected or assigned from public signup.

## 5. Security and launch checks
- Keep the `portal-private` storage bucket private.
- Confirm email verification is enabled and set the correct Site URL / redirect URLs.
- Configure SMTP before opening registration to the public.
- Test customer-vs-customer, dealer-vs-dealer and customer-vs-dealer access boundaries.
- Test signed document access, file type/size limits and account recovery.
- Configure backups/export procedures; Free plan does not include automatic backups and projects can pause after inactivity.
- Never store private CAP, ownership or verification documents in public buckets.

The existing public site and current admin dashboard are not replaced by this migration. The portal application routes are enabled only after the app environment is configured.
