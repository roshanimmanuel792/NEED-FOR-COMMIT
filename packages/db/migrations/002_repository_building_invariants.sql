-- One persistent building per repository. NULL starter buildings remain unrestricted.
CREATE UNIQUE INDEX IF NOT EXISTS buildings_repository_unique
  ON buildings (repository_id)
  WHERE repository_id IS NOT NULL;
