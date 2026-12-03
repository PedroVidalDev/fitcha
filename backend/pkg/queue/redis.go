package queue

import (
	"context"
	"time"

	"github.com/redis/go-redis/v9"
)

func NewRedisClientFromEnv() *redis.Client {
	opt := RedisClientOptFromEnv()
	return redis.NewClient(&redis.Options{
		Addr:     opt.Addr,
		Password: opt.Password,
		DB:       opt.DB,
	})
}

func IsRedisAvailable(client *redis.Client) bool {
	if client == nil {
		return false
	}

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	return client.Ping(ctx).Err() == nil
}
