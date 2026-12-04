-- 'current' or 'historical', so past years' material can be kept without being mistaken for current information.
ALTER TABLE knowledge_documents ADD COLUMN status TEXT NOT NULL DEFAULT 'current';
CREATE INDEX IF NOT EXISTS idx_documents_status ON knowledge_documents(status);
