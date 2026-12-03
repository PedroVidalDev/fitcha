CREATE TABLE IF NOT EXISTS tb_user_friends (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES tb_users(id) ON DELETE CASCADE,
    friend_id BIGINT NOT NULL REFERENCES tb_users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_tb_user_friends_not_self CHECK (user_id <> friend_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tb_user_friends_pair
    ON tb_user_friends (user_id, friend_id);

CREATE INDEX IF NOT EXISTS idx_tb_user_friends_friend_id
    ON tb_user_friends (friend_id);
