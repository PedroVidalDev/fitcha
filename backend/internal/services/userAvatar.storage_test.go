package services

import (
	"bytes"
	"mime/multipart"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func createTestFileHeader(t *testing.T, fieldName, filename string, content []byte) *multipart.FileHeader {
	t.Helper()

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile(fieldName, filename)
	if err != nil {
		t.Fatalf("failed to create form file: %v", err)
	}
	if _, err := part.Write(content); err != nil {
		t.Fatalf("failed to write form file: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("failed to close writer: %v", err)
	}

	req := httptest.NewRequest("POST", "/me/avatar", &body)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	if err := req.ParseMultipartForm(10 << 20); err != nil {
		t.Fatalf("failed to parse multipart form: %v", err)
	}

	_, header, err := req.FormFile(fieldName)
	if err != nil {
		t.Fatalf("failed to read form file: %v", err)
	}
	return header
}

func TestUserAvatarStorageSaveAndDelete(t *testing.T) {
	storage, err := NewUserAvatarStorage(t.TempDir())
	if err != nil {
		t.Fatalf("NewUserAvatarStorage failed: %v", err)
	}

	// Minimal valid PNG header bytes recognized by http.DetectContentType
	pngBytes := []byte{
		0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
		0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
	}
	header := createTestFileHeader(t, "photo", "avatar.png", pngBytes)

	relativeURL, err := storage.Save(42, header)
	if err != nil {
		t.Fatalf("Save failed: %v", err)
	}

	if !strings.HasPrefix(relativeURL, "/uploads/avatars/user-42-") || !strings.HasSuffix(relativeURL, ".png") {
		t.Fatalf("unexpected relative URL: %s", relativeURL)
	}

	filename := filepath.Base(relativeURL)
	savedPath := filepath.Join(storage.RootDir(), filename)
	if _, err := os.Stat(savedPath); err != nil {
		t.Fatalf("expected file to exist on disk: %v", err)
	}

	// Deleting with wrong userID must NOT delete the file.
	storage.DeleteByURL(99, "https://api.example.com"+relativeURL)
	if _, err := os.Stat(savedPath); err != nil {
		t.Fatalf("file should not be deleted by another user: %v", err)
	}

	// Deleting with owning userID removes the file.
	storage.DeleteByURL(42, "https://api.example.com"+relativeURL)
	if _, err := os.Stat(savedPath); !os.IsNotExist(err) {
		t.Fatalf("expected file to be deleted, got err=%v", err)
	}
}

func TestUserAvatarStorageRejectsInvalidType(t *testing.T) {
	storage, err := NewUserAvatarStorage(t.TempDir())
	if err != nil {
		t.Fatalf("NewUserAvatarStorage failed: %v", err)
	}

	header := createTestFileHeader(t, "photo", "notes.txt", []byte("plain text file content"))
	if _, err := storage.Save(7, header); err == nil {
		t.Fatal("expected error for non-image upload")
	}
}
