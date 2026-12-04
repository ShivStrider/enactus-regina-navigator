import Database from "better-sqlite3";
import {mkdirSync,readdirSync,readFileSync} from "node:fs";
import {dirname,resolve} from "node:path";
import {config} from "../config.js";
export type Db=Database.Database;
export function openDatabase(path=config.databasePath):Db { const p=resolve(path); mkdirSync(dirname(p),{recursive:true}); const db=new Database(p); db.pragma("journal_mode = WAL"); db.pragma("foreign_keys = ON"); db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"); return db; }
export function migrate(db:Db,dir=resolve("migrations")):void { const done=new Set((db.prepare("SELECT name FROM schema_migrations").all() as {name:string}[]).map(x=>x.name)); for(const name of readdirSync(dir).filter(x=>x.endsWith(".sql")).sort()){if(done.has(name))continue; const sql=readFileSync(resolve(dir,name),"utf8"); db.transaction(()=>{db.exec(sql);db.prepare("INSERT INTO schema_migrations(name) VALUES (?)").run(name);})();} }
