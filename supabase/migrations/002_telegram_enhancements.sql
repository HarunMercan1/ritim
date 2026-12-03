-- Ritim: Enhanced Telegram notifications (instant action + evening daily report)
alter table public.telegram_settings
  add column if not exists notify_on_action boolean not null default true,
  add column if not exists evening_report_enabled boolean not null default true,
  add column if not exists evening_report_time text not null default '21:30';
