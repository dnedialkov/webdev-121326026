-- Migration 003: support admin accounts and preserve events when an organizer is deleted.
-- Existing registrations could submit arbitrary roles before role assignment was removed.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_role_check'
      AND conrelid = 'users'::regclass
  ) THEN
    UPDATE users
    SET role = 'member'
    WHERE role NOT IN ('member', 'organizer');

    ALTER TABLE users
      ADD CONSTRAINT users_role_check
      CHECK (role IN ('member', 'organizer', 'admin'));
  END IF;
END
$$;

ALTER TABLE events
  DROP CONSTRAINT IF EXISTS events_organizer_id_fkey;

ALTER TABLE events
  ADD CONSTRAINT events_organizer_id_fkey
  FOREIGN KEY (organizer_id) REFERENCES users(id) ON DELETE SET NULL;

COMMIT;
