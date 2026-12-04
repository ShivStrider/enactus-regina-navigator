import {resolve} from "node:path";
import {openDatabase,migrate} from "./storage/database.js";
import {ContentError,importContent} from "./content.js";

const args=process.argv.slice(2);
const dir=args.find(a=>!a.startsWith("--"));
if(!dir||args.includes("--help")){
  process.stdout.write("Usage: npm run content:import -- <content-dir> [--dry-run] [--replace] [--allow-contact-info]\n");
  process.exit(dir?0:1);
}
const db=openDatabase();
try{
  migrate(db);
  const report=importContent(db,resolve(dir),{dryRun:args.includes("--dry-run"),replace:args.includes("--replace"),allowContactInfo:args.includes("--allow-contact-info")});
  process.stdout.write(JSON.stringify(report,null,2)+"\n");
  if(!report.dryRun)process.stdout.write("Imported. Restart any running Navigator server so clients pick up new instructions and prompts.\n");
}catch(e){
  process.stderr.write((e instanceof ContentError?e.message:"Import failed: "+(e as Error).message)+"\n");
  process.exitCode=1;
}finally{db.close();}
