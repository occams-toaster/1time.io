package main

import "testing"

// GenNet fork (GENNET.md): files up to 25 MB on every upload path.
func TestGenNetFileCap(t *testing.T) {
	if maxFileSize != 25*1024*1024-64*1024 {
		t.Fatalf("maxFileSize = %d, want 25 MiB minus the 64 KiB reserve", maxFileSize)
	}
	if maxFileUploadBodyBytes != 25*1024*1024 {
		t.Fatalf("maxFileUploadBodyBytes = %d, want 25 MiB", maxFileUploadBodyBytes)
	}
	if maxFileChunks != 7 {
		t.Fatalf("maxFileChunks = %d, want 7", maxFileChunks)
	}
}
