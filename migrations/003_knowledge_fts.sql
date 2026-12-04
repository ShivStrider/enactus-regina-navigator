-- Ranked full-text search over knowledge documents, kept in sync by triggers.
CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(title, body, category, content='knowledge_documents', content_rowid='rowid', tokenize='porter unicode61');
INSERT INTO knowledge_fts(knowledge_fts) VALUES ('rebuild');
CREATE TRIGGER IF NOT EXISTS knowledge_ai AFTER INSERT ON knowledge_documents BEGIN
  INSERT INTO knowledge_fts(rowid,title,body,category) VALUES (new.rowid,new.title,new.body,new.category);
END;
CREATE TRIGGER IF NOT EXISTS knowledge_ad AFTER DELETE ON knowledge_documents BEGIN
  INSERT INTO knowledge_fts(knowledge_fts,rowid,title,body,category) VALUES ('delete',old.rowid,old.title,old.body,old.category);
END;
CREATE TRIGGER IF NOT EXISTS knowledge_au AFTER UPDATE ON knowledge_documents BEGIN
  INSERT INTO knowledge_fts(knowledge_fts,rowid,title,body,category) VALUES ('delete',old.rowid,old.title,old.body,old.category);
  INSERT INTO knowledge_fts(rowid,title,body,category) VALUES (new.rowid,new.title,new.body,new.category);
END;
