// Server-only database installation and historical upgrades. SQL is kept as code, not external files.
export const schemaSteps: readonly (readonly string[])[] = [
  [
    "CREATE TABLE users (\n id TEXT PRIMARY KEY NOT NULL, username TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, verifier TEXT NOT NULL,\n iterations INTEGER NOT NULL CHECK(iterations = 600000)\n);",
    "CREATE TRIGGER user_cap BEFORE INSERT ON users WHEN (SELECT count(*) FROM users)>=500 BEGIN SELECT RAISE(ABORT,'account_limit'); END;",
    "CREATE TABLE sessions (digest TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);",
    "CREATE INDEX sessions_owner ON sessions(owner,expires DESC);",
    "CREATE TRIGGER session_cap AFTER INSERT ON sessions BEGIN DELETE FROM sessions WHERE owner=NEW.owner AND digest NOT IN(SELECT digest FROM sessions WHERE owner=NEW.owner ORDER BY expires DESC,rowid DESC LIMIT 8); END;",
    "CREATE TABLE auth_windows(slot INTEGER PRIMARY KEY, bucket INTEGER NOT NULL, hits INTEGER NOT NULL);",
    "CREATE TABLE entries (\n id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL REFERENCES users(id), parent TEXT REFERENCES entries(id),\n name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN('file','folder')), size INTEGER NOT NULL CHECK(size BETWEEN 0 AND 20971520),\n state TEXT NOT NULL CHECK(state IN('pending','ready','deleting')), createdAt TEXT NOT NULL\n);",
    "CREATE UNIQUE INDEX entry_name ON entries(owner,ifnull(parent,''),name);",
    "CREATE INDEX entry_parent ON entries(owner,parent,state);",
    "CREATE INDEX entry_child ON entries(parent);",
    "CREATE TRIGGER valid_parent BEFORE INSERT ON entries WHEN NEW.parent IS NOT NULL AND NOT EXISTS(SELECT 1 FROM entries WHERE id=NEW.parent AND owner=NEW.owner AND kind='folder' AND state='ready') BEGIN SELECT RAISE(ABORT,'parent_not_found'); END;",
    "CREATE TABLE meter (owner TEXT PRIMARY KEY NOT NULL, used INTEGER NOT NULL CHECK(used>=0), items INTEGER NOT NULL CHECK(items>=0));",
    "CREATE TRIGGER reserve_entry BEFORE INSERT ON entries BEGIN\n INSERT OR IGNORE INTO meter VALUES('*',0,0);\n INSERT OR IGNORE INTO meter VALUES(NEW.owner,0,0);\n SELECT CASE WHEN EXISTS(SELECT 1 FROM meter WHERE owner='*' AND (used+NEW.size>10737418240 OR items>=100000)) THEN RAISE(ABORT,'service_quota') END;\n SELECT CASE WHEN EXISTS(SELECT 1 FROM meter WHERE owner=NEW.owner AND (used+NEW.size>268435456 OR items>=1000)) THEN RAISE(ABORT,'user_quota') END;\n UPDATE meter SET used=used+NEW.size,items=items+1 WHERE owner IN('*',NEW.owner);\nEND;",
    "CREATE TRIGGER release_entry AFTER DELETE ON entries BEGIN UPDATE meter SET used=used-OLD.size,items=items-1 WHERE owner IN('*',OLD.owner); END;"
  ],
  [
    "ALTER TABLE users ADD COLUMN kdf TEXT NOT NULL DEFAULT 'pbkdf2-sha256-600000' CHECK(kdf IN ('pbkdf2-sha256-600000','scrypt-32768-8-3'));"
  ],
  [
    "ALTER TABLE users ADD COLUMN email TEXT;",
    "CREATE UNIQUE INDEX users_email_unique ON users(email) WHERE email IS NOT NULL;",
    "ALTER TABLE users ADD COLUMN verified_at INTEGER;",
    "ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('legacy','pending','approved','suspended'));",
    "ALTER TABLE users ADD COLUMN quota_bytes INTEGER CHECK(quota_bytes IS NULL OR quota_bytes>=0);",
    "ALTER TABLE users ADD COLUMN upload_bytes INTEGER CHECK(upload_bytes IS NULL OR upload_bytes>=0);",
    "ALTER TABLE users ADD COLUMN can_upload INTEGER CHECK(can_upload IS NULL OR can_upload IN(0,1));",
    "ALTER TABLE users ADD COLUMN can_delete INTEGER CHECK(can_delete IS NULL OR can_delete IN(0,1));",
    "UPDATE users SET status='legacy',quota_bytes=268435456 WHERE status='pending';",
    "DROP TRIGGER user_cap;",
    "CREATE TRIGGER user_cap BEFORE INSERT ON users WHEN NEW.id!='00000000-0000-4000-8000-000000000001' AND (SELECT count(*) FROM users WHERE id!='00000000-0000-4000-8000-000000000001')>=500 BEGIN SELECT RAISE(ABORT,'account_limit'); END;",
    "CREATE TABLE instance_settings(id INTEGER PRIMARY KEY CHECK(id=1),quota_bytes INTEGER NOT NULL CHECK(quota_bytes>=0),upload_bytes INTEGER NOT NULL CHECK(upload_bytes>=0),can_upload INTEGER NOT NULL CHECK(can_upload IN(0,1)),can_delete INTEGER NOT NULL CHECK(can_delete IN(0,1)));",
    "INSERT INTO instance_settings VALUES(1,100000000,20971520,1,1);",
    "CREATE TABLE email_tokens(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,email TEXT NOT NULL,digest TEXT UNIQUE NOT NULL,expires INTEGER NOT NULL);",
    "CREATE TABLE admin_audit(id INTEGER PRIMARY KEY AUTOINCREMENT,action TEXT NOT NULL,target TEXT NOT NULL,at INTEGER NOT NULL);",
    "ALTER TABLE entries ADD COLUMN size_bytes INTEGER CHECK(size_bytes IS NULL OR size_bytes>=0);",
    "DROP TRIGGER reserve_entry;",
    "DROP TRIGGER release_entry;",
    "CREATE TRIGGER reserve_entry BEFORE INSERT ON entries BEGIN\n INSERT OR IGNORE INTO meter VALUES('*',0,0);\n INSERT OR IGNORE INTO meter VALUES(NEW.owner,0,0);\n SELECT CASE WHEN NEW.owner!='00000000-0000-4000-8000-000000000001' AND NOT EXISTS(SELECT 1 FROM users u WHERE u.id=NEW.owner AND (u.status='legacy' OR (u.status='approved' AND u.verified_at IS NOT NULL))) THEN RAISE(ABORT,'permission_denied') END;\n SELECT CASE WHEN NEW.owner!='00000000-0000-4000-8000-000000000001' AND EXISTS(SELECT 1 FROM users u CROSS JOIN instance_settings s JOIN meter m ON m.owner=u.id WHERE u.id=NEW.owner AND (coalesce(u.can_upload,s.can_upload)=0 OR (NEW.kind='file' AND coalesce(NEW.size_bytes,NEW.size)>coalesce(u.upload_bytes,s.upload_bytes)) OR m.used+coalesce(NEW.size_bytes,NEW.size)>coalesce(u.quota_bytes,s.quota_bytes) OR m.items>=1000)) THEN RAISE(ABORT,'user_quota') END;\n UPDATE meter SET used=used+coalesce(NEW.size_bytes,NEW.size),items=items+1 WHERE owner IN('*',NEW.owner);\nEND;",
    "CREATE TRIGGER release_entry AFTER DELETE ON entries BEGIN UPDATE meter SET used=used-coalesce(OLD.size_bytes,OLD.size),items=items-1 WHERE owner IN('*',OLD.owner); END;",
    "CREATE TABLE shares(id TEXT PRIMARY KEY,digest TEXT UNIQUE NOT NULL,entry TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL,created INTEGER NOT NULL);",
    "CREATE INDEX shares_owner ON shares(owner,entry,expires);"
  ],
  [
    "ALTER TABLE users ADD COLUMN email_verification_method TEXT CHECK(email_verification_method IN('admin','link'));"
  ]
];
const releaseTrigger = "release_entry";
const auditTable = "admin_audit";

const ready = new WeakSet<D1Database>();

async function version(db: D1Database): Promise<number> {
 const [objects, users, entries] = await db.batch<{name:string}>([
 db.prepare("SELECT name FROM sqlite_master WHERE type IN ('table','index','trigger')"),
 db.prepare("PRAGMA table_info(users)"),
 db.prepare("PRAGMA table_info(entries)")
 ]);
 const names = new Set((objects.results ?? []).map(row => String(row.name)));
 const u = new Set((users.results ?? []).map(row => String(row.name)));
 const e = new Set((entries.results ?? []).map(row => String(row.name)));
 const base = ["users","sessions","auth_windows","entries","meter","user_cap","sessions_owner","session_cap","entry_name","entry_parent","entry_child","valid_parent","reserve_entry",releaseTrigger];
 const modern = ["instance_settings","email_tokens",auditTable,"shares","shares_owner","users_email_unique"];
 const modernUser = ["email","verified_at","status","quota_bytes","upload_bytes","can_upload","can_delete"];
 if (!names.has("users")) {
 if (base.some(name => names.has(name)) || modern.some(name => names.has(name))) throw new Error("Partial CF Cloud schema");
 return 0;
 }
 if (!base.every(name => names.has(name)) || !["id","username","salt","verifier"].every(name => u.has(name)) || !["id","owner","parent","name","kind","size","state","createdAt"].every(name => e.has(name))) throw new Error("Incomplete CF Cloud schema");
 const flags = [...modern.map(name => names.has(name)), ...modernUser.map(name => u.has(name)), e.has("size_bytes")];
 const method = u.has("email_verification_method");
 if (flags.some(Boolean) && (!flags.every(Boolean) || !u.has("kdf"))) throw new Error("Partial CF Cloud schema upgrade");
 if (method && !flags.every(Boolean)) throw new Error("Unexpected CF Cloud schema");
 return flags.every(Boolean) ? (method ? 4 : 3) : (u.has("kdf") ? 2 : 1);
}

// Each version is an atomic D1 batch. Never replay a legacy migration over newer data.
// A competing isolate may have completed the same step; only retry if the schema advanced.
export async function ensureSchema(db: D1Database): Promise<void> {
 if (ready.has(db)) return;
 let current = await version(db);
 while (current < schemaSteps.length) {
 try {
 await db.batch(schemaSteps[current].map(sql => db.prepare(sql)));
 } catch (error) {
 const observed = await version(db);
 if (observed <= current) throw error;
 current = observed;
 continue;
 }
 const observed = await version(db);
 if (observed <= current) throw new Error("CF Cloud schema did not advance");
 current = observed;
 }
 ready.add(db);
}
