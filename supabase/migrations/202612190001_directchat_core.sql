-- Universal Motors DirectChat core schema
-- PostgreSQL / Supabase. Apply only after reviewing the target project and backup.
create extension if not exists pgcrypto;
create schema if not exists directchat;

create type directchat.actor_type as enum ('customer','ai','agent','admin','system');
create type directchat.conversation_state as enum ('ai_controlled','awaiting_admin_allocation','awaiting_agent_acceptance','assigned_human','shared','waiting_customer','resolved','closed','reopened');
create type directchat.ticket_status as enum ('pending','awaiting_assignment','assigned','in_progress','resolved','closed','cancelled');
create type directchat.agent_status as enum ('available','busy','offline','away','break','inactive');
create type directchat.knowledge_status as enum ('draft','processing','validated','published','failed','rolled_back');
create type directchat.job_status as enum ('queued','processing','partially_completed','completed','failed','cancelled');
create type directchat.lead_stage as enum ('new','engaged','requirements_identified','vehicle_shortlisted','high_intent','quotation_requested','human_follow_up','converted','lost','unqualified');

create table directchat.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text,
  role text not null check (role in ('super_admin','supervisor','agent','auditor')),
  active boolean not null default true,
  mfa_required boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table directchat.agents (
  user_id uuid primary key references directchat.profiles(id) on delete cascade,
  status directchat.agent_status not null default 'offline',
  max_concurrent_conversations integer not null default 1 check (max_concurrent_conversations between 1 and 20),
  active_conversations integer not null default 0 check (active_conversations >= 0),
  last_heartbeat_at timestamptz,
  accepts_tickets boolean not null default true,
  skills text[] not null default '{}',
  languages text[] not null default '{}'
);

create table directchat.customer_profiles (
  id uuid primary key default gen_random_uuid(),
  display_name text,
  phone text,
  email text,
  destination_country text,
  destination_location text,
  preferred_language text,
  preferred_contact_method text,
  service_contact_consent boolean not null default false,
  marketing_consent boolean not null default false,
  consent_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table directchat.conversations (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique default ('CHAT-' || upper(substr(encode(gen_random_bytes(8),'hex'),1,12))),
  customer_id uuid references directchat.customer_profiles(id) on delete set null,
  state directchat.conversation_state not null default 'ai_controlled',
  language text not null default 'en',
  primary_agent_id uuid references directchat.profiles(id) on delete set null,
  subject text,
  summary text,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
create index conversations_state_last_message_idx on directchat.conversations(state,last_message_at desc);

create table directchat.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references directchat.conversations(id) on delete cascade,
  sender_id uuid,
  sender_type directchat.actor_type not null,
  content text not null check (length(content) between 1 and 20000),
  client_message_id text,
  delivery_status text not null default 'persisted' check (delivery_status in ('persisted','sent','delivered','failed')),
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique(conversation_id, client_message_id)
);
create index messages_conversation_created_idx on directchat.messages(conversation_id,created_at);

create table directchat.conversation_events (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references directchat.conversations(id) on delete cascade,
  actor_id uuid,
  event_type text not null,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index conversation_events_conversation_created_idx on directchat.conversation_events(conversation_id,created_at);

create table directchat.tickets (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique default ('TKT-' || upper(substr(encode(gen_random_bytes(8),'hex'),1,12))),
  conversation_id uuid not null references directchat.conversations(id) on delete restrict,
  status directchat.ticket_status not null default 'pending',
  reason text not null,
  ai_summary text,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  customer_language text not null default 'en',
  admin_allocation_deadline timestamptz,
  assigned_agent_id uuid references directchat.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  first_response_at timestamptz,
  resolved_at timestamptz,
  closed_at timestamptz
);
create index tickets_queue_idx on directchat.tickets(status,priority,created_at);

create table directchat.ticket_assignments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references directchat.tickets(id) on delete cascade,
  agent_id uuid not null references directchat.profiles(id) on delete restrict,
  assigned_by uuid,
  assignment_type text not null check (assignment_type in ('admin','automatic','reassignment')),
  accepted_at timestamptz,
  first_response_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_active_assignment_per_ticket on directchat.ticket_assignments(ticket_id) where ended_at is null;

create table directchat.conversation_collaborators (
  conversation_id uuid not null references directchat.conversations(id) on delete cascade,
  agent_id uuid not null references directchat.profiles(id) on delete cascade,
  invited_by uuid not null references directchat.profiles(id),
  permissions text[] not null default '{view}',
  status text not null default 'invited' check (status in ('invited','accepted','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(conversation_id,agent_id)
);

create table directchat.leads (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references directchat.customer_profiles(id) on delete set null,
  conversation_id uuid references directchat.conversations(id) on delete set null,
  stage directchat.lead_stage not null default 'new',
  score integer not null default 0 check (score between 0 and 100),
  destination_country text,
  vehicle_category text,
  make text,
  model text,
  budget_amount numeric(14,2),
  budget_currency char(3),
  budget_type text,
  intended_usage text,
  requirements jsonb not null default '{}',
  purchase_timeline text,
  source text not null default 'directchat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_stage_created_idx on directchat.leads(stage,created_at desc);

create table directchat.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  source_type text not null check (source_type in ('website','database','document','regulatory','api')),
  locator text not null,
  country_code char(2),
  language_code text,
  category text not null,
  enabled boolean not null default true,
  approval_required boolean not null default true,
  config jsonb not null default '{}',
  created_by uuid references directchat.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table directchat.knowledge_versions (
  id uuid primary key default gen_random_uuid(),
  version_number bigint generated always as identity unique,
  status directchat.knowledge_status not null default 'draft',
  source_manifest jsonb not null default '{}',
  validation_report jsonb not null default '{}',
  record_counts jsonb not null default '{}',
  previous_version_id uuid references directchat.knowledge_versions(id),
  initiated_by uuid,
  created_at timestamptz not null default now(),
  published_at timestamptz
);
create table directchat.knowledge_active_version (
  singleton boolean primary key default true check(singleton),
  version_id uuid references directchat.knowledge_versions(id),
  updated_at timestamptz not null default now()
);
insert into directchat.knowledge_active_version(singleton,version_id) values(true,null) on conflict(singleton) do nothing;

create table directchat.training_jobs (
  id uuid primary key default gen_random_uuid(),
  status directchat.job_status not null default 'queued',
  job_type text not null check(job_type in ('full_refresh','incremental_sync','regulatory_check')),
  stage text not null default 'job_initiated',
  progress jsonb not null default '{}',
  counters jsonb not null default '{}',
  error_summary text,
  requested_by uuid,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_active_full_refresh on directchat.training_jobs(job_type) where job_type='full_refresh' and status in ('queued','processing','partially_completed');

create table directchat.knowledge_records (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references directchat.knowledge_versions(id) on delete cascade,
  source_id uuid not null references directchat.knowledge_sources(id),
  external_key text not null,
  title text not null,
  body text not null,
  category text not null,
  country_code char(2),
  language_code text,
  source_url text,
  source_version text,
  effective_at timestamptz,
  verified_at timestamptz,
  approval_status text not null default 'pending' check(approval_status in ('pending','approved','rejected')),
  content_hash text not null,
  metadata jsonb not null default '{}',
  unique(version_id,source_id,external_key)
);
create index knowledge_records_lookup_idx on directchat.knowledge_records(version_id,category,country_code,language_code);

create table directchat.email_recipients (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  verified_at timestamptz,
  active boolean not null default false,
  created_by uuid references directchat.profiles(id),
  created_at timestamptz not null default now()
);
create table directchat.archive_jobs (
  id uuid primary key default gen_random_uuid(),
  archive_month date not null unique,
  status text not null default 'scheduled',
  conversation_count bigint not null default 0,
  message_count bigint not null default 0,
  file_size_bytes bigint,
  checksum_sha256 text,
  storage_path text,
  download_expires_at timestamptz,
  generated_at timestamptz,
  completed_at timestamptz,
  error_summary text,
  created_at timestamptz not null default now()
);
create table directchat.email_deliveries (
  id uuid primary key default gen_random_uuid(),
  archive_job_id uuid not null references directchat.archive_jobs(id) on delete restrict,
  recipient_id uuid references directchat.email_recipients(id) on delete set null,
  recipient_email text not null,
  provider_message_id text,
  status text not null default 'queued',
  attempts integer not null default 0,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create table directchat.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  resource_type text not null,
  resource_id text,
  reason text,
  before_state jsonb,
  after_state jsonb,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on directchat.audit_logs(created_at desc);

create table directchat.system_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

-- No client-side access is granted by default. Application server uses a
-- narrowly scoped service role and must enforce role/resource checks itself.
alter table directchat.profiles enable row level security;
alter table directchat.agents enable row level security;
alter table directchat.customer_profiles enable row level security;
alter table directchat.conversations enable row level security;
alter table directchat.messages enable row level security;
alter table directchat.conversation_events enable row level security;
alter table directchat.tickets enable row level security;
alter table directchat.ticket_assignments enable row level security;
alter table directchat.conversation_collaborators enable row level security;
alter table directchat.leads enable row level security;
alter table directchat.knowledge_sources enable row level security;
alter table directchat.knowledge_versions enable row level security;
alter table directchat.knowledge_active_version enable row level security;
alter table directchat.training_jobs enable row level security;
alter table directchat.knowledge_records enable row level security;
alter table directchat.email_recipients enable row level security;
alter table directchat.archive_jobs enable row level security;
alter table directchat.email_deliveries enable row level security;
alter table directchat.audit_logs enable row level security;
alter table directchat.system_settings enable row level security;

comment on schema directchat is 'Universal Motors DirectChat. Access only through authenticated, authorization-checked server APIs.';
