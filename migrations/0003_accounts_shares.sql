-- Preserve legacy accounts, identifiers, passwords and file ownership.
ALTER TABLE users ADD COLUMN email TEXT;
CREATE UNIQUE INDEX users_email_unique ON users(email) WHERE email IS NOT NULL;
ALTER TABLE users ADD COLUMN verified_at INTEGER;
ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('legacy','pending','approved','suspended'));
ALTER TABLE users ADD COLUMN quota_bytes INTEGER CHECK(quota_bytes IS NULL OR quota_bytes>=0);
ALTER TABLE users ADD COLUMN upload_bytes INTEGER CHECK(upload_bytes IS NULL OR upload_bytes>=0);
ALTER TABLE users ADD COLUMN can_upload INTEGER CHECK(can_upload IS NULL OR can_upload IN(0,1));
ALTER TABLE users ADD COLUMN can_delete INTEGER CHECK(can_delete IS NULL OR can_delete IN(0,1));
UPDATE users SET status='legacy',quota_bytes=268435456 WHERE status='pending';
DROP TRIGGER user_cap;
CREATE TRIGGER user_cap BEFORE INSERT ON users WHEN NEW.id!='00000000-0000-4000-8000-000000000001' AND (SELECT count(*) FROM users WHERE id!='00000000-0000-4000-8000-000000000001')>=500 BEGIN SELECT RAISE(ABORT,'account_limit'); END;
CREATE TABLE instance_settings(id INTEGER PRIMARY KEY CHECK(id=1),quota_bytes INTEGER NOT NULL CHECK(quota_bytes>=0),upload_bytes INTEGER NOT NULL CHECK(upload_bytes>=0),can_upload INTEGER NOT NULL CHECK(can_upload IN(0,1)),can_delete INTEGER NOT NULL CHECK(can_delete IN(0,1)));
INSERT INTO instance_settings VALUES(1,100000000,20971520,1,1);
CREATE TABLE email_tokens(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,email TEXT NOT NULL,digest TEXT UNIQUE NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE admin_audit(id INTEGER PRIMARY KEY AUTOINCREMENT,action TEXT NOT NULL,target TEXT NOT NULL,at INTEGER NOT NULL);
-- Keep original size column compatible while storing full lengths for new large files.
ALTER TABLE entries ADD COLUMN size_bytes INTEGER CHECK(size_bytes IS NULL OR size_bytes>=0);
DROP TRIGGER reserve_entry;
DROP TRIGGER release_entry;
CREATE TRIGGER reserve_entry BEFORE INSERT ON entries BEGIN
 INSERT OR IGNORE INTO meter VALUES('*',0,0);
 INSERT OR IGNORE INTO meter VALUES(NEW.owner,0,0);
 SELECT CASE WHEN NEW.owner!='00000000-0000-4000-8000-000000000001' AND NOT EXISTS(SELECT 1 FROM users u WHERE u.id=NEW.owner AND (u.status='legacy' OR (u.status='approved' AND u.verified_at IS NOT NULL))) THEN RAISE(ABORT,'permission_denied') END;
 SELECT CASE WHEN NEW.owner!='00000000-0000-4000-8000-000000000001' AND EXISTS(SELECT 1 FROM users u CROSS JOIN instance_settings s JOIN meter m ON m.owner=u.id WHERE u.id=NEW.owner AND (coalesce(u.can_upload,s.can_upload)=0 OR (NEW.kind='file' AND coalesce(NEW.size_bytes,NEW.size)>coalesce(u.upload_bytes,s.upload_bytes)) OR m.used+coalesce(NEW.size_bytes,NEW.size)>coalesce(u.quota_bytes,s.quota_bytes) OR m.items>=1000)) THEN RAISE(ABORT,'user_quota') END;
 UPDATE meter SET used=used+coalesce(NEW.size_bytes,NEW.size),items=items+1 WHERE owner IN('*',NEW.owner);
END;
CREATE TRIGGER release_entry AFTER DELETE ON entries BEGIN UPDATE meter SET used=used-coalesce(OLD.size_bytes,OLD.size),items=items-1 WHERE owner IN('*',OLD.owner); END;
CREATE TABLE shares(id TEXT PRIMARY KEY,digest TEXT UNIQUE NOT NULL,entry TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL,created INTEGER NOT NULL);
CREATE INDEX shares_owner ON shares(owner,entry,expires);
