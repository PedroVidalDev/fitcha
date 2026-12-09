CREATE TABLE IF NOT EXISTS tb_workout_folders (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES tb_users(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    position INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tb_workout_folders_user_id
    ON tb_workout_folders (user_id);

ALTER TABLE tb_workouts
    ADD COLUMN IF NOT EXISTS folder_id BIGINT REFERENCES tb_workout_folders(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tb_workouts_folder_id
    ON tb_workouts (folder_id);
