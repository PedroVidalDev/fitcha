ALTER TABLE tb_workout_folders
    DROP CONSTRAINT IF EXISTS chk_tb_workout_folders_no_self_parent;

DROP INDEX IF EXISTS idx_tb_workout_folders_parent_folder_id;

ALTER TABLE tb_workout_folders
    DROP COLUMN IF EXISTS parent_folder_id;
