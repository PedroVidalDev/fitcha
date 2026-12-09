DROP INDEX IF EXISTS idx_tb_workouts_folder_id;
ALTER TABLE tb_workouts DROP COLUMN IF EXISTS folder_id;
DROP TABLE IF EXISTS tb_workout_folders;
