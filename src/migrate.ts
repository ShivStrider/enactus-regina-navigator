import {openDatabase,migrate} from "./storage/database.js";
const db=openDatabase();
try { migrate(db); process.stdout.write("Database migrations are up to date.\n"); } finally { db.close(); }
