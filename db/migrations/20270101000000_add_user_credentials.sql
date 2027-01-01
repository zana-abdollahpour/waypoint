-- Password-based auth for users: identify by email, store bcrypt hashes.
-- Passwords are hashed with bcryptjs (cost 10); plaintext never reaches the DB.

alter table public.users
  add column email text,
  add column password_hash text;
