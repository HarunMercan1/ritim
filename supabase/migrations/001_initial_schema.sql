-- Ritim — Initial Supabase Schema & Row Level Security
-- Bu dosyayı Supabase SQL Editor içinde çalıştırarak tüm tabloları ve güvenlik kurallarını kurabilirsin.

create extension if not exists pgcrypto;

-- 1. Modüller
create table if not exists public.modules (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  icon text not null default 'sparkles',
  color text not null default 'gold',
  enabled boolean not null default true,
  sort_order integer not null default 0,
  is_custom boolean not null default false,
  template text,
  description text,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 2. İlaçlar
create table if not exists public.medications (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  dosage text not null,
  slots jsonb not null default '[]'::jsonb,
  days_of_week integer[] not null default '{0,1,2,3,4,5,6}',
  stock_count integer,
  low_stock_threshold integer default 5,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3. İlaç Alım Geçmişi
create table if not exists public.medication_logs (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  medication_id text not null,
  slot_id text not null,
  log_date date not null,
  taken_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 4. Yaklaşan Tarihler
create table if not exists public.deadlines (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  due_date date not null,
  due_time text,
  category text not null default 'Kişisel',
  recurrence text not null default 'none',
  remind_days_before integer not null default 3,
  notes text,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 5. Görevler
create table if not exists public.tasks (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  priority text not null default 'normal',
  due_date date,
  category text,
  notes text,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 6. Notlar
create table if not exists public.notes (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  content text not null default '',
  checklist jsonb,
  pinned boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 7. Özel Modül Kayıtları
create table if not exists public.custom_items (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  module_id text not null,
  title text not null,
  subtitle text,
  due_date date,
  completed boolean not null default false,
  completed_dates text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 8. Telegram Bot Ayarları
create table if not exists public.telegram_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  bot_token text not null default '',
  chat_id text not null default '',
  morning_summary_time text not null default '09:00',
  remind_medications boolean not null default true,
  remind_deadlines boolean not null default true,
  timezone text not null default 'Europe/Istanbul',
  updated_at timestamptz not null default now()
);

-- Row Level Security (RLS)
alter table public.modules enable row level security;
alter table public.medications enable row level security;
alter table public.medication_logs enable row level security;
alter table public.deadlines enable row level security;
alter table public.tasks enable row level security;
alter table public.notes enable row level security;
alter table public.custom_items enable row level security;
alter table public.telegram_settings enable row level security;

create policy "modules_owner_all" on public.modules for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "medications_owner_all" on public.medications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "medication_logs_owner_all" on public.medication_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "deadlines_owner_all" on public.deadlines for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tasks_owner_all" on public.tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notes_owner_all" on public.notes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "custom_items_owner_all" on public.custom_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "telegram_settings_owner_all" on public.telegram_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Otomatik Telegram Hatırlatıcı Cron Kurulumu (Edge Function deploy ettikten sonra çalıştır):
-- select extension pg_cron;
-- select extension pg_net;
-- select cron.schedule(
--   'ritim-telegram-reminder',
--   '*/15 * * * *',
--   $$
--   select net.http_post(
--     url := 'https://<PROJECT_REF>.supabase.co/functions/v1/telegram-reminder',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer <SERVICE_ROLE_OR_CRON_SECRET>'
--     ),
--     body := '{}'::jsonb
--   );
--   $$
-- );
