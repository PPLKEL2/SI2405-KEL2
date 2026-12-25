-- =====================================================================
-- MobilitiQ — Skema database Supabase (PostgreSQL)
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query -> tempel -> Run.
-- Aman dijalankan berulang kali (IF NOT EXISTS).
-- =====================================================================

-- 1. Pengguna (akun USER / MITRA / SUPERADMIN) ------------------------
create table if not exists public.users (
  id                text primary key,
  email             text not null,
  name              text not null,
  role              text not null check (role in ('USER','MITRA','SUPERADMIN')),
  organization_name text,
  city              text,
  home_power_va     integer check (home_power_va is null or home_power_va > 0),
  password_hash     text not null,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  constraint users_email_lowercase_chk check (email = lower(email)),
  constraint users_email_format_chk    check (email ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$'),
  constraint users_name_length_chk     check (char_length(name) between 2 and 100),
  constraint users_password_hash_chk   check (password_hash like 'scrypt$%')
);
-- Email unik tanpa membedakan huruf besar/kecil (pengaman terakhir terhadap pendaftaran ganda)
create unique index if not exists users_email_lower_uidx on public.users (lower(email));

-- 2. Katalog kendaraan listrik (dikelola admin mitra/dealer) ----------
create table if not exists public.ev_models (
  id                       text primary key,
  brand                    text not null,
  model_name               text not null,
  category                 text not null check (category in ('Motor','Mobil')),
  otr_price_idr            numeric not null check (otr_price_idr > 0),
  battery_kwh              numeric not null check (battery_kwh > 0),
  consumption_kwh100km     numeric not null check (consumption_kwh100km > 0),
  wltp_range_km            numeric not null check (wltp_range_km > 0),
  motor_power_kw           numeric not null check (motor_power_kw > 0),
  charger_type             text not null,
  ac_charger_kw            numeric not null default 0 check (ac_charger_kw >= 0),
  dc_charger_kw            numeric not null default 0 check (dc_charger_kw >= 0),
  warranty_label           text not null,
  promo_label              text,
  service_cost_per_km_idr  numeric not null default 0,
  comparable_ice_name      text,
  comparable_ice_price_idr numeric,
  is_active                boolean not null default true,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create index if not exists ev_models_active_idx on public.ev_models (is_active, category);

-- 3. Fasilitas EV (showroom, SPKLU, SPBKLU) ---------------------------
create table if not exists public.facilities (
  id              bigint primary key,
  name            text not null,
  category        text not null check (category in ('Showroom','SPKLU','SPBKLU')),
  city            text not null,
  address         text not null,
  latitude        double precision not null check (latitude between -90 and 90),
  longitude       double precision not null check (longitude between -180 and 180),
  operating_hours text not null,
  contact         text not null,
  power_spec      text not null default '',
  operator        text not null default '',
  owner_mitra_id  text,
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
-- Untuk database yang dibuat dari schema.sql versi lama:
alter table public.facilities add column if not exists owner_mitra_id text;
create index if not exists facilities_city_cat_idx on public.facilities (city, category);

-- 4. Tarif layanan fasilitas (charging / swap baterai) ----------------
create table if not exists public.facility_service_tariffs (
  id            bigint primary key,
  facility_id   bigint not null references public.facilities(id) on delete cascade,
  service_type  text not null check (service_type in ('CHARGING','SWAP')),
  unit          text not null check (unit in ('kWh','transaksi')),
  price_idr     numeric not null check (price_idr >= 0),
  valid_from    date not null,
  valid_until   date,
  updated_at    timestamptz not null default now()
);
create index if not exists service_tariffs_facility_idx on public.facility_service_tariffs (facility_id);

-- 5. Tarif energi (PLN, SPKLU, BBM) — dikelola superadmin -------------
create table if not exists public.energy_tariffs (
  id              text primary key,
  code            text not null unique,
  name            text not null,
  category        text not null check (category in ('PLN_HOME','SPKLU','BBM')),
  price_per_unit  numeric not null check (price_per_unit >= 0),
  unit            text not null check (unit in ('Rp/kWh','Rp/liter','Rp/kVA')),
  valid_from      date not null,
  valid_to        date,
  is_active       boolean not null default true,
  notes           text,
  source_label    text,
  updated_at      timestamptz not null default now(),
  updated_by      text not null
);

-- 6. Riwayat perubahan tarif energi (audit log, tanpa FK agar riwayat tetap ada) --
create table if not exists public.energy_tariff_histories (
  id               text primary key,
  tariff_id        text not null,
  tariff_code      text not null,
  tariff_name      text not null,
  category         text not null,
  action           text not null check (action in ('CREATE','UPDATE_PRICE','UPDATE_PERIOD','UPDATE_ALL','STATUS_CHANGE')),
  old_price        numeric,
  new_price        numeric not null,
  old_unit         text,
  new_unit         text not null,
  old_valid_from   date,
  new_valid_from   date not null,
  old_valid_to     date,
  new_valid_to     date,
  old_is_active    boolean,
  new_is_active    boolean not null,
  changed_by       text not null,
  reason           text not null default '',
  changed_at       timestamptz not null default now()
);
create index if not exists tariff_histories_tariff_idx on public.energy_tariff_histories (tariff_id, changed_at desc);

-- 7. Kebijakan insentif & pajak EV — dikelola superadmin --------------
create table if not exists public.ev_incentive_policies (
  id                 text primary key,
  code               text not null unique,
  name               text not null,
  category           text not null check (category in ('TAX','CUSTOMS','INCENTIVE','SUBSIDY')),
  vehicle_type       text not null check (vehicle_type in ('Motor','Mobil','Semua')),
  value_type         text not null check (value_type in ('PERCENTAGE','FIXED_AMOUNT')),
  value              numeric not null check (value >= 0),
  calculation_basis  text not null,
  valid_from         date not null,
  valid_to           date,
  is_active          boolean not null default true,
  description        text,
  updated_at         timestamptz not null default now(),
  updated_by         text not null
);

-- 8. Status operasional fasilitas (SPKLU/SPBKLU/Showroom) -------------
create table if not exists public.facility_operational_statuses (
  id               bigint primary key,
  facility_id      bigint not null references public.facilities(id) on delete cascade,
  status           text not null,
  notes            text not null default '',
  updated_by       text not null,
  updated_by_name  text not null default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists facility_status_facility_idx on public.facility_operational_statuses (facility_id);

-- 9. Charger rumah (katalog produk home charger dari mitra) -----------
create table if not exists public.home_chargers (
  id                text primary key,
  owner_mitra_id    text not null,
  owner_mitra_name  text not null default '',
  brand             text not null,
  model_name        text not null,
  charger_power_kw  numeric not null check (charger_power_kw > 0),
  connector_type    text not null,
  device_price_idr  numeric not null check (device_price_idr >= 0),
  data_source       text not null default '',
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- 10. Rencana pembelian EV milik pengguna ------------------------------
create table if not exists public.ev_purchase_plans (
  id                    text primary key,
  user_id               text not null references public.users(id) on delete cascade,
  ev_model_id           text not null,
  ev_brand              text not null,
  ev_model_name         text not null,
  ev_otr_price_idr      numeric not null check (ev_otr_price_idr >= 0),
  plan_title            text not null,
  purchase_scheme       text not null,
  dp_percent            numeric,
  target_amount_idr     numeric not null,
  duration_months       integer not null,
  saved_fund_idr        numeric not null default 0,
  target_purchase_month text,
  status                text,
  notes                 text,
  is_completed          boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  completed_at          timestamptz
);
create index if not exists ev_purchase_plans_user_idx on public.ev_purchase_plans (user_id);

-- 11. Riwayat simulasi pengguna (input & hasil disimpan sebagai JSON) ----
create table if not exists public.simulation_history (
  id             text primary key,
  user_id        text,
  module         text not null,
  scenario_name  text not null,
  created_at     timestamptz not null default now(),
  inputs         jsonb not null default '{}'::jsonb,
  result         jsonb not null default '{}'::jsonb
);
create index if not exists simulation_history_created_idx on public.simulation_history (created_at desc);
create index if not exists simulation_history_user_idx on public.simulation_history (user_id, created_at desc);

-- 12. Keamanan ---------------------------------------------------------
-- Backend mengakses database memakai SERVICE ROLE KEY (melewati RLS).
-- RLS diaktifkan tanpa policy sehingga anon/public key TIDAK bisa membaca
-- atau menulis tabel apa pun secara langsung (termasuk password_hash).
alter table public.users                    enable row level security;
alter table public.ev_models                enable row level security;
alter table public.facilities               enable row level security;
alter table public.facility_service_tariffs enable row level security;
alter table public.energy_tariffs           enable row level security;
alter table public.energy_tariff_histories  enable row level security;
alter table public.ev_incentive_policies    enable row level security;
alter table public.facility_operational_statuses enable row level security;
alter table public.home_chargers             enable row level security;
alter table public.ev_purchase_plans         enable row level security;
alter table public.simulation_history        enable row level security;

-- 13. Hak akses untuk backend --------------------------------------------
-- Project Supabase baru tidak lagi memberi hak akses otomatis pada tabel buatan SQL Editor.
-- Tanpa ini backend gagal dengan "permission denied for table ...".
-- Hanya service_role (backend) yang diberi akses; anon/authenticated sengaja TIDAK diberi.
grant usage on schema public to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables    to service_role;
alter default privileges in schema public grant all on sequences to service_role;
