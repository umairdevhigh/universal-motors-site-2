# Universal Motors DirectChat — implementation baseline

## Architecture decisions

- Keep the existing Next.js 15 / React 19 App Router application and existing inventory, SEO and admin routes.
- Use Supabase-managed PostgreSQL as the durable system of record, with Row Level Security enabled on every DirectChat table. The application server must still enforce role and resource-level authorization; an LLM is never an authorization boundary.
- Use Supabase Auth for individual agent identities and invitations. Keep the current administrator login compatible during migration, then move privileged admin accounts to MFA-enforced managed identity before production.
- Use Supabase Realtime for message and presence updates, but persist each message before acknowledging delivery.
- Use a durable background worker/queue for training, incremental sync, monthly archives and email retries. Vercel request handlers must enqueue work and return; they must not run long jobs in a request.
- Use a model-provider adapter and server-only credentials. AI calls are disabled until a provider key and approved model are configured.
- Use structured live inventory queries for listings, price and availability. RAG is for approved company knowledge and documents, not the authority for rapidly changing inventory.
- Build knowledge versions off to the side; switch the active version atomically only after validation.
- Treat regulatory crawler discoveries as pending review. They never become approved company policy automatically.

## Deployment dependencies

The repository currently has no database, AI-provider, realtime or durable-queue client dependency configured. A connected Supabase project and its URL/keys are required before database migrations, auth and realtime can be activated. AI sales responses additionally require a selected model provider and server-side API key. Email delivery and durable scheduled jobs require configured providers/workers. No credentials are stored in this repository.

## Security boundaries

- Customer sessions are anonymous and scoped to a single conversation.
- Agents can read only conversations assigned to them or explicitly shared with accepted collaborator permissions.
- Admin actions are server-authorized and audited.
- Ticket acceptance must be a database transaction/atomic compare-and-set, not a browser-side race.
- Customer messages, uploaded files and retrieved pages are untrusted inputs.
- Private conversations, customer profiles, secrets and employee records are excluded from the business knowledge corpus.
- The initial SQL migration enables RLS but deliberately defines no broad client policies. Do not expose service-role credentials to browsers.

## Rollout sequence

1. Provision and connect Supabase; apply the schema migration in a non-production environment.
2. Implement and test auth, session revocation, RLS/resource authorization and audit logging.
3. Implement anonymous customer chat persistence and real-time delivery.
4. Add AI orchestration and authorized inventory/knowledge tools.
5. Add ticket routing, ten agent accounts, workspace isolation and collaboration.
6. Add knowledge refresh worker, immutable versions, validation and rollback.
7. Add admin operations, CRM, analytics and archive/email jobs.
8. Run the requirement traceability suite, security review, load tests, backup restoration and accessibility tests before production enablement.

## Honest initial status

This migration and architecture baseline are source artifacts, not proof that a live backend has been provisioned. Database execution, provider integrations, end-to-end tests and production launch remain blocked until the required external services are connected and configured.
