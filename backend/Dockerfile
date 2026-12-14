# syntax=docker/dockerfile:1
FROM golang:1.25-alpine AS builder

WORKDIR /app

ENV GOMAXPROCS=1
ENV GOGC=25
ENV GOMEMLIMIT=260MiB

COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download

COPY . .

RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=linux go build -p 1 -gcflags="github.com/ugorji/go/codec=-N -l" -ldflags="-s -w" -o api ./cmd/api/main.go && \
    CGO_ENABLED=0 GOOS=linux go build -p 1 -gcflags="github.com/ugorji/go/codec=-N -l" -ldflags="-s -w" -o worker ./cmd/worker/main.go

FROM alpine:3.22

WORKDIR /app

RUN addgroup -S fitcha && adduser -S -G fitcha -h /app fitcha
RUN mkdir -p /app/uploads/machines /app/uploads/avatars && chown -R fitcha:fitcha /app/uploads

COPY --from=builder --chown=fitcha:fitcha /app/api .
COPY --from=builder --chown=fitcha:fitcha /app/worker .

EXPOSE 8080

USER fitcha

CMD ["./api"]
