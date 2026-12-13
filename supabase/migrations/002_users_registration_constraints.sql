-- PBI 15 (Registrasi Akun): tambahan constraint pada tabel users.
-- Jalankan di SQL Editor HANYA jika Anda sudah menjalankan schema.sql versi lama.
-- (Instalasi baru dari schema.sql terbaru sudah memuat constraint ini.) Aman dijalankan ulang.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'users_email_lowercase_chk') then
    alter table public.users add constraint users_email_lowercase_chk check (email = lower(email));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'users_email_format_chk') then
    alter table public.users add constraint users_email_format_chk
      check (email ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'users_name_length_chk') then
    alter table public.users add constraint users_name_length_chk check (char_length(name) between 2 and 100);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'users_password_hash_chk') then
    alter table public.users add constraint users_password_hash_chk check (password_hash like 'scrypt$%');
  end if;
end $$;
create unique index if not exists users_email_lower_uidx on public.users (lower(email));
