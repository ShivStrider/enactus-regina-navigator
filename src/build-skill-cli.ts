import {resolve} from "node:path";
import {buildSkill} from "./build-skill.js";
import {ContentError} from "./content.js";

const args=process.argv.slice(2);
const contentDir=args.find(a=>!a.startsWith("--"));
const outDir=args.find(a=>a.startsWith("--out="))?.slice(6)??"dist-skill";
const asOf=args.find(a=>a.startsWith("--as-of="))?.slice(8)??new Date().toISOString().slice(0,10);
if(!contentDir){
  process.stderr.write("Usage: npm run skill:build -- <content-dir> [--out=dist-skill] [--as-of=YYYY-MM-DD]\n");
  process.exit(1);
}
try{
  const r=buildSkill(resolve(contentDir),resolve(outDir),asOf);
  process.stdout.write(`Built ${r.files} files.\nSkill folder: ${r.skillDir}\nUpload this zip: ${r.zipPath}\n`);
}catch(e){
  if(!(e instanceof ContentError))throw e;
  process.stderr.write(e.message+"\n");
  process.exitCode=1;
}
