CREATE TABLE IF NOT EXISTS tb_workout_parties (
    id VARCHAR(16) PRIMARY KEY,
    code VARCHAR(8) NOT NULL UNIQUE,
    host_user_id BIGINT NOT NULL REFERENCES tb_users(id) ON DELETE CASCADE,
    host_workout_id BIGINT NULL REFERENCES tb_workouts(id) ON DELETE SET NULL,
    workout_title VARCHAR(120) NOT NULL DEFAULT '',
    exercises_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    status VARCHAR(20) NOT NULL DEFAULT 'lobby',
    max_members INT NOT NULL DEFAULT 6,
    started_at TIMESTAMPTZ NULL,
    ended_at TIMESTAMPTZ NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tb_workout_parties_status_expires
    ON tb_workout_parties (status, expires_at);

CREATE INDEX IF NOT EXISTS idx_tb_workout_parties_host
    ON tb_workout_parties (host_user_id);

CREATE TABLE IF NOT EXISTS tb_workout_party_members (
    id BIGSERIAL PRIMARY KEY,
    party_id VARCHAR(16) NOT NULL REFERENCES tb_workout_parties(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES tb_users(id) ON DELETE CASCADE,
    role VARCHAR(16) NOT NULL DEFAULT 'member',
    status VARCHAR(20) NOT NULL DEFAULT 'joined',
    summary_volume DOUBLE PRECISION NOT NULL DEFAULT 0,
    summary_sets INT NOT NULL DEFAULT 0,
    summary_duration_seconds INT NOT NULL DEFAULT 0,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ NULL,
    left_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tb_workout_party_members_party_user
    ON tb_workout_party_members (party_id, user_id);

CREATE INDEX IF NOT EXISTS idx_tb_workout_party_members_user_status
    ON tb_workout_party_members (user_id, status);

CREATE TABLE IF NOT EXISTS tb_workout_party_invites (
    id VARCHAR(16) PRIMARY KEY,
    party_id VARCHAR(16) NOT NULL REFERENCES tb_workout_parties(id) ON DELETE CASCADE,
    inviter_user_id BIGINT NOT NULL REFERENCES tb_users(id) ON DELETE CASCADE,
    invitee_user_id BIGINT NOT NULL REFERENCES tb_users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tb_workout_party_invites_invitee_status
    ON tb_workout_party_invites (invitee_user_id, status, expires_at);

CREATE INDEX IF NOT EXISTS idx_tb_workout_party_invites_party_invitee
    ON tb_workout_party_invites (party_id, invitee_user_id);
