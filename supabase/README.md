# Universal Motors Portal — Supabase setup

The portal uses Supabase Auth, PostgreSQL and private Storage. The application does not require a paid Vercel service or a paid Supabase plan. Keep the Supabase project on Free and do not enable paid upgrades. Free-plan quotas and SMTP delivery limits apply; check the provider's current limits before public launch.

## 1. Database and app connection
1. The portal schema migration has already been applied to the connected Supabase project.
2. Vercel Preview has `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` configured.
3. Never expose a Supabase service-role key in browser code.

## 2. Email verification (new accounts)
New registrations use the user's real email as the Supabase Auth identity. The username remains a unique public account handle. Signup sends a verification link; users must verify before signing in. Password recovery sends a Supabase recovery link to that same email.

In Supabase Dashboard → Authentication → Providers → Email:
- Keep the Email provider enabled.
- Turn **Confirm email ON**.
- Set the Supabase Auth Site URL to `https://universal-motors-site-2.vercel.app` for the production site, and add the active Vercel preview URL plus `https://universal-motors-site-2.vercel.app/portal` to the allowed redirect URLs while testing. Replace/add the canonical domain when the portal is launched there.
- Supabase's built-in email service is intended for limited testing and may restrict recipients/rate. For public production signup, configure a supported SMTP sender. Prefer a genuinely free tier; do not enable a paid plan or incur charges without explicit approval.

The app uses `/portal` as the email confirmation and password recovery return route. A recovery link opens the set-new-password screen.

## 3. Existing username-only accounts
Older accounts were created with reserved `@accounts.invalid` Auth identities. They cannot receive verification or recovery emails in that state. They can still sign in using their old username and password, add a real contact email in Profile, save it, then choose **Verify email & upgrade account**. Supabase sends a change-email confirmation link. After confirming, they can sign in with the verified email. Do not delete or recreate existing accounts as a shortcut.

New accounts sign in with their verified email and password; username remains their unique portal handle. Admin sign-in follows the same rule, with legacy username fallback during migration.

## 4. First administrator
Register the trusted administrator through normal signup, verify the email, then use the SQL promotion statement in the migration with that user's Auth UUID. Admin cannot be selected during public signup. Never expose role promotion to public clients.

## 5. Security and launch checks
- Keep `portal-private` storage private.
- Test signup, verification, duplicate username/email, email change, sign-in, forgot-password, recovery and logout.
- Test customer/dealer/admin row-level access boundaries and private document permissions.
- Configure a verified SMTP sender before public launch; default Supabase email delivery is not a production mailing service.
- Set the exact production and preview redirect allow-list entries; do not use broad wildcard redirects in production.
- Configure backup/export procedures. Free-plan availability, quotas and inactivity pausing are controlled by Supabase.
- Never store CAP, ownership or verification documents in public buckets.
