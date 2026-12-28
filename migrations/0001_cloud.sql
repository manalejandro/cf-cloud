CREATE TABLE users (
 id TEXT PRIMARY KEY NOT NULL, username TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, verifier TEXT NOT NULL,
 iterations INTEGER NOT NULL CHECK(iterations = 600000)
);
CREATE TRIGGER user_cap BEFORE INSERT ON users WHEN (SELECT count(*) FROM users)>=500 BEGIN SELECT RAISE(ABORT,'account_limit'); END;
CREATE TABLE sessions (digest TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE INDEX sessions_owner ON sessions(owner,expires DESC);
CREATE TRIGGER session_cap AFTER INSERT ON sessions BEGIN DELETE FROM sessions WHERE owner=NEW.owner AND digest NOT IN(SELECT digest FROM sessions WHERE owner=NEW.owner ORDER BY expires DESC,rowid DESC LIMIT 8); END;
CREATE TABLE auth_windows(slot INTEGER PRIMARY KEY, bucket INTEGER NOT NULL, hits INTEGER NOT NULL);
CREATE TABLE entries (
 id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL REFERENCES users(id), parent TEXT REFERENCES entries(id),
 name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN('file','folder')), size INTEGER NOT NULL CHECK(size BETWEEN 0 AND 20971520),
 state TEXT NOT NULL CHECK(state IN('pending','ready','deleting')), createdAt TEXT NOT NULL
);
CREATE UNIQUE INDEX entry_name ON entries(owner,ifnull(parent,''),name);
CREATE INDEX entry_parent ON entries(owner,parent,state);
CREATE INDEX entry_child ON entries(parent);
CREATE TRIGGER valid_parent BEFORE INSERT ON entries WHEN NEW.parent IS NOT NULL AND NOT EXISTS(SELECT 1 FROM entries WHERE id=NEW.parent AND owner=NEW.owner AND kind='folder' AND state='ready') BEGIN SELECT RAISE(ABORT,'parent_not_found'); END;
CREATE TABLE meter (owner TEXT PRIMARY KEY NOT NULL, used INTEGER NOT NULL CHECK(used>=0), items INTEGER NOT NULL CHECK(items>=0));
CREATE TRIGGER reserve_entry BEFORE INSERT ON entries BEGIN
 INSERT OR IGNORE INTO meter VALUES('*',0,0);
 INSERT OR IGNORE INTO meter VALUES(NEW.owner,0,0);
 SELECT CASE WHEN EXISTS(SELECT 1 FROM meter WHERE owner='*' AND (used+NEW.size>10737418240 OR items>=100000)) THEN RAISE(ABORT,'service_quota') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM meter WHERE owner=NEW.owner AND (used+NEW.size>268435456 OR items>=1000)) THEN RAISE(ABORT,'user_quota') END;
 UPDATE meter SET used=used+NEW.size,items=items+1 WHERE owner IN('*',NEW.owner);
END;
CREATE TRIGGER release_entry AFTER DELETE ON entries BEGIN UPDATE meter SET used=used-OLD.size,items=items-1 WHERE owner IN('*',OLD.owner); END;
