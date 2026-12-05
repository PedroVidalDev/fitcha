CREATE TABLE IF NOT EXISTS tb_progress_analyses (
    id VARCHAR(16) PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES tb_users(id) ON DELETE CASCADE,
    score INT NOT NULL CHECK (score >= 0 AND score <= 100),
    status_key VARCHAR(24) NOT NULL,
    overview TEXT NOT NULL,
    strengths JSONB NOT NULL DEFAULT '[]'::jsonb,
    weaknesses JSONB NOT NULL DEFAULT '[]'::jsonb,
    tips JSONB NOT NULL DEFAULT '[]'::jsonb,
    metrics_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    used_free_quota BOOLEAN NOT NULL DEFAULT FALSE,
    locale VARCHAR(10) NOT NULL DEFAULT 'pt-BR',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tb_progress_analyses_user_created
    ON tb_progress_analyses (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tb_progress_analyses_user_free_created
    ON tb_progress_analyses (user_id, used_free_quota, created_at DESC);
