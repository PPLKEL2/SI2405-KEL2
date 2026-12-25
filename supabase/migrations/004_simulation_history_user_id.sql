-- Tambah kolom user_id pada simulation_history untuk pemisahan riwayat per pengguna
alter table public.simulation_history
  add column if not exists user_id text;

create index if not exists simulation_history_user_idx
  on public.simulation_history (user_id, created_at desc);
