ALTER TABLE tb_machines
ADD COLUMN IF NOT EXISTS instructions jsonb NOT NULL DEFAULT '[]'::jsonb;
