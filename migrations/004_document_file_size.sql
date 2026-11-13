-- migrations/004_document_file_size.sql
-- Add file_size column (bytes) to documents table.
-- Safe to run multiple times (idempotent via IF NOT EXISTS).

ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_size INTEGER;
