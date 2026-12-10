ALTER TABLE tb_workout_folders
    ADD COLUMN IF NOT EXISTS parent_folder_id BIGINT REFERENCES tb_workout_folders(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tb_workout_folders_parent_folder_id
    ON tb_workout_folders (parent_folder_id);

ALTER TABLE tb_workout_folders
    DROP CONSTRAINT IF EXISTS chk_tb_workout_folders_no_self_parent;

ALTER TABLE tb_workout_folders
    ADD CONSTRAINT chk_tb_workout_folders_no_self_parent
    CHECK (parent_folder_id IS NULL OR parent_folder_id <> id);
