ALTER TABLE tb_users
    ADD COLUMN IF NOT EXISTS google_id VARCHAR(64);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tb_users_google_id
    ON tb_users (google_id)
    WHERE google_id IS NOT NULL AND google_id <> '';
