DROP INDEX IF EXISTS idx_tb_users_google_id;

ALTER TABLE tb_users
    DROP COLUMN IF EXISTS google_id;
