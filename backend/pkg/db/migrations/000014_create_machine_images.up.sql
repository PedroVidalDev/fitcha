CREATE TABLE IF NOT EXISTS tb_machine_images (
    id bigserial PRIMARY KEY,
    machine_id varchar(16) NOT NULL REFERENCES tb_machines(id) ON DELETE CASCADE,
    url text NOT NULL,
    position integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_machine_images_machine_position
ON tb_machine_images (machine_id, position);
