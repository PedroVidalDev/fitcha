package services

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"mime/multipart"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

const (
	maxUserAvatarSize    = 5 << 20
	userAvatarURLPrefix  = "/uploads/avatars/"
)

type UserAvatarStorage struct {
	rootDir string
}

func NewUserAvatarStorage(rootDir string) (*UserAvatarStorage, error) {
	rootDir = strings.TrimSpace(rootDir)
	if rootDir == "" {
		rootDir = filepath.Join("uploads", "avatars")
	}

	absoluteDir, err := filepath.Abs(rootDir)
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(absoluteDir, 0o755); err != nil {
		return nil, err
	}

	return &UserAvatarStorage{rootDir: absoluteDir}, nil
}

func (s *UserAvatarStorage) RootDir() string {
	return s.rootDir
}

func (s *UserAvatarStorage) Save(userID uint, fileHeader *multipart.FileHeader) (string, error) {
	if userID == 0 {
		return "", errors.New("usuario invalido")
	}
	if fileHeader == nil || fileHeader.Size <= 0 {
		return "", errors.New("foto nao informada")
	}
	if fileHeader.Size > maxUserAvatarSize {
		return "", errors.New("a foto deve ter no maximo 5 MB")
	}

	source, err := fileHeader.Open()
	if err != nil {
		return "", err
	}
	defer source.Close()

	header := make([]byte, 512)
	readCount, readErr := io.ReadFull(source, header)
	if readErr != nil && !errors.Is(readErr, io.ErrUnexpectedEOF) {
		return "", readErr
	}
	header = header[:readCount]

	extension, err := detectImageExtension(http.DetectContentType(header))
	if err != nil {
		return "", err
	}

	randomValue := make([]byte, 16)
	if _, err := rand.Read(randomValue); err != nil {
		return "", err
	}

	filename := userAvatarPrefix(userID) + hex.EncodeToString(randomValue) + extension
	destinationPath := filepath.Join(s.rootDir, filename)
	destination, err := os.OpenFile(destinationPath, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
	if err != nil {
		return "", err
	}

	reader := io.MultiReader(bytes.NewReader(header), source)
	written, copyErr := io.Copy(destination, io.LimitReader(reader, maxUserAvatarSize+1))
	closeErr := destination.Close()
	if copyErr != nil || closeErr != nil || written > maxUserAvatarSize {
		_ = os.Remove(destinationPath)
		if copyErr != nil {
			return "", copyErr
		}
		if closeErr != nil {
			return "", closeErr
		}
		return "", errors.New("a foto deve ter no maximo 5 MB")
	}

	return userAvatarURLPrefix + filename, nil
}

func (s *UserAvatarStorage) DeleteByURL(userID uint, avatarURL string) {
	if userID == 0 {
		return
	}

	parsedURL, err := url.Parse(strings.TrimSpace(avatarURL))
	if err != nil || !strings.HasPrefix(parsedURL.Path, userAvatarURLPrefix) {
		return
	}

	filename := filepath.Base(parsedURL.Path)
	if filename == "." ||
		filename == string(filepath.Separator) ||
		filename == "" ||
		!strings.HasPrefix(filename, userAvatarPrefix(userID)) {
		return
	}

	_ = os.Remove(filepath.Join(s.rootDir, filename))
}

func userAvatarPrefix(userID uint) string {
	return "user-" + strconv.FormatUint(uint64(userID), 10) + "-"
}

func detectImageExtension(contentType string) (string, error) {
	switch contentType {
	case "image/jpeg":
		return ".jpg", nil
	case "image/png":
		return ".png", nil
	case "image/webp":
		return ".webp", nil
	default:
		return "", errors.New("formato de foto invalido; use JPG, PNG ou WebP")
	}
}
