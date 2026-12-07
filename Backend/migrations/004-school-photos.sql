ALTER TABLE gradbridge.users
  ADD COLUMN school_photo bytea,
  ADD COLUMN school_photo_type text,
  ADD CONSTRAINT school_photo_valid CHECK (
    (school_photo IS NULL AND school_photo_type IS NULL) OR (
      role = 'school'
      AND school_photo IS NOT NULL AND school_photo_type IS NOT NULL
      AND school_photo_type IN ('image/jpeg', 'image/png', 'image/webp')
      AND octet_length(school_photo) BETWEEN 1 AND 2097152
    )
  );
