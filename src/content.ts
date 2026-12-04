import {existsSync,readdirSync,readFileSync} from "node:fs";
import {basename,join} from "node:path";
import {z} from "zod";
import type {Db} from "./storage/database.js";

// Content bundle layout (every part optional):
//   profile.json                 custom GPT name, description, instructions, conversation starters, actions
//   knowledge/*.md               one approved document per file, with a front-matter header
//   records/initiatives.json     arrays of records matching the tables in migrations/
//   records/projects.json
//   records/events.json
//   records/action_items.json

const id=z.string().trim().min(1).max(100).regex(/^[a-z0-9][a-z0-9._-]*$/,"ids must be lowercase letters, digits, '.', '_' or '-'");
const text=(max:number)=>z.string().trim().max(max);
const optionalText=(max:number)=>z.string().trim().max(max).nullish().transform(v=>v||null);
const isoDate=z.string().trim().regex(/^\d{4}-\d{2}-\d{2}([T ][\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/,"use ISO 8601, e.g. 2026-03-14 or 2026-03-14T18:00:00-06:00").nullish().transform(v=>v||null);

export const profileSchema=z.object({
  name:text(200).optional(),
  description:text(2000).optional(),
  instructions:text(50_000).optional(),
  conversation_starters:z.array(text(500).min(1)).max(20).optional().default([]),
  actions:z.array(z.object({name:text(200),description:text(2000).optional(),openapi_schema_url:optionalText(1000),notes:text(2000).optional()})).optional().default([]),
  source_notes:text(5000).optional()
}).strict();

const schemas={
  initiatives:z.array(z.object({id,name:text(300).min(1),summary:text(10_000).min(1),status:text(50).optional().default("active"),source_uri:optionalText(1000)}).strict()),
  projects:z.array(z.object({id,initiative_id:id.nullish().transform(v=>v??null),name:text(300).min(1),summary:text(10_000).min(1),status:text(50).optional().default("active"),source_uri:optionalText(1000)}).strict()),
  events:z.array(z.object({id,title:text(300).min(1),starts_at:isoDate,location:optionalText(300),summary:text(10_000).optional().default(""),source_uri:optionalText(1000)}).strict()),
  action_items:z.array(z.object({id,title:text(300).min(1),description:text(10_000).optional().default(""),status:text(50).optional().default("open"),due_at:isoDate,source_uri:optionalText(1000)}).strict())
} as const;
type RecordTable=keyof typeof schemas;
const RECORD_TABLES=Object.keys(schemas) as RecordTable[];

const docSchema=z.object({id,title:text(300).min(1),category:text(100).optional().default("general"),source_uri:optionalText(1000),visibility:z.enum(["approved","draft"]).optional().default("approved"),status:z.enum(["current","historical"]).optional().default("current"),body:text(200_000).min(1)});

// Minimal front-matter parser: a leading '---' block of `key: value` lines.
export function parseFrontMatter(raw:string):{meta:Record<string,string>;body:string} {
  const m=/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw.replace(/^﻿/,""));
  if(!m)return {meta:{},body:raw};
  const meta:Record<string,string>={};
  for(const line of m[1].split(/\r?\n/)){
    const kv=/^\s*([A-Za-z_][\w-]*)\s*:\s*(.*?)\s*$/.exec(line);
    if(kv)meta[kv[1]]=kv[2].replace(/^(["'])(.*)\1$/,"$2");
  }
  return {meta,body:m[2]};
}

const SECRET_PATTERNS:[string,RegExp][]=[
  ["private key block",/-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["API key or token",/\b(sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|xox[abpr]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35})\b/],
  ["password assignment",/\bpass(word|wd)?\s*[:=]\s*\S+/i]
];
const CONTACT_PATTERNS:[string,RegExp][]=[
  ["email address",/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/],
  ["phone number",/(?<!\d)(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?!\d)/]
];

export interface ImportOptions {replace?:boolean;allowContactInfo?:boolean;dryRun?:boolean}
export interface ImportReport {profile:boolean;prompts:number;knowledge_documents:number;initiatives:number;projects:number;events:number;action_items:number;warnings:string[];dryRun:boolean}

export class ContentError extends Error { constructor(public problems:string[]){super("Content bundle rejected:\n - "+problems.join("\n - "));} }

function readJson(path:string):unknown { try{return JSON.parse(readFileSync(path,"utf8"));}catch(e){throw new ContentError([basename(path)+": invalid JSON ("+(e as Error).message+")"]);} }
function zodProblems(where:string,err:z.ZodError):string[] { return err.issues.map(i=>where+(i.path.length?" ["+i.path.join(".")+"]":"")+": "+i.message); }
function slug(s:string):string { return s.toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"").slice(0,48)||"starter"; }

export function importContent(db:Db,dir:string,opts:ImportOptions={}):ImportReport {
  if(!existsSync(dir))throw new ContentError(["directory not found: "+dir]);
  const problems:string[]=[];const warnings:string[]=[];
  const scan=(where:string,value:string)=>{
    for(const [label,re] of SECRET_PATTERNS)if(re.test(value))problems.push(where+": looks like it contains a "+label+"; remove it before importing");
    for(const [label,re] of CONTACT_PATTERNS)if(re.test(value))(opts.allowContactInfo?warnings:problems).push(where+": contains an "+label+(opts.allowContactInfo?"":" (re-run with --allow-contact-info only if it is an approved, public organizational contact)"));
  };

  let profile:z.infer<typeof profileSchema>|undefined;
  const profilePath=join(dir,"profile.json");
  if(existsSync(profilePath)){
    const parsed=profileSchema.safeParse(readJson(profilePath));
    if(parsed.success){profile=parsed.data;scan("profile.json",JSON.stringify(profile));}
    else problems.push(...zodProblems("profile.json",parsed.error));
  }

  const docs:z.infer<typeof docSchema>[]=[];
  const knowledgeDir=join(dir,"knowledge");
  if(existsSync(knowledgeDir)){
    for(const file of readdirSync(knowledgeDir).filter(f=>f.endsWith(".md")).sort()){
      const {meta,body}=parseFrontMatter(readFileSync(join(knowledgeDir,file),"utf8"));
      const parsed=docSchema.safeParse({...meta,id:meta.id??file.replace(/\.md$/,""),body});
      if(parsed.success){docs.push(parsed.data);scan("knowledge/"+file,body+" "+JSON.stringify(meta));}
      else problems.push(...zodProblems("knowledge/"+file,parsed.error));
    }
  }

  const records:Partial<Record<RecordTable,Record<string,unknown>[]>>={};
  for(const table of RECORD_TABLES){
    const path=join(dir,"records",table+".json");
    if(!existsSync(path))continue;
    const parsed=schemas[table].safeParse(readJson(path));
    if(!parsed.success){problems.push(...zodProblems("records/"+table+".json",parsed.error));continue;}
    const rows=parsed.data as Record<string,unknown>[];
    const seen=new Set<string>();
    for(const r of rows){if(seen.has(r.id as string))problems.push("records/"+table+".json: duplicate id "+r.id);seen.add(r.id as string);}
    scan("records/"+table+".json",JSON.stringify(rows));
    records[table]=rows;
  }
  if(records.projects){
    const known=new Set((records.initiatives??[]).map(r=>r.id as string));
    if(!opts.replace)for(const r of db.prepare("SELECT id FROM initiatives").all() as {id:string}[])known.add(r.id);
    for(const p of records.projects)if(p.initiative_id&&!known.has(p.initiative_id as string))problems.push("records/projects.json: project "+p.id+" references unknown initiative "+p.initiative_id);
  }
  const ids=new Set<string>();
  for(const d of docs){if(ids.has(d.id))problems.push("knowledge: duplicate document id "+d.id);ids.add(d.id);}

  if(problems.length)throw new ContentError(problems);

  const starters=profile?.conversation_starters??[];
  const report:ImportReport={profile:!!profile,prompts:starters.length,knowledge_documents:docs.length,initiatives:records.initiatives?.length??0,projects:records.projects?.length??0,events:records.events?.length??0,action_items:records.action_items?.length??0,warnings,dryRun:!!opts.dryRun};
  if(profile?.actions.length)warnings.push("profile.json lists "+profile.actions.length+" GPT Action(s); these are stored for reference only and must be re-implemented as MCP tools (see docs/CHATGPT_EXPORT.md)");
  if(opts.dryRun)return report;

  db.transaction(()=>{
    if(opts.replace){
      for(const t of ["projects","initiatives","events","action_items","knowledge_documents","prompts","assistant_profile"])db.exec("DELETE FROM "+t);
    }
    if(profile){
      const put=db.prepare("INSERT INTO assistant_profile(key,value,updated_at) VALUES (?,?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at");
      for(const key of ["name","description","instructions","source_notes"] as const){const v=profile[key];if(v)put.run(key,v);}
      put.run("actions",JSON.stringify(profile.actions));
      db.exec("DELETE FROM prompts WHERE name LIKE 'starter_%'");
      const ins=db.prepare("INSERT INTO prompts(name,title,description,text) VALUES (?,?,?,?)");
      starters.forEach((s,i)=>ins.run("starter_"+String(i+1).padStart(2,"0")+"_"+slug(s),s.length>80?s.slice(0,77)+"...":s,"Conversation starter from the original custom GPT",s));
    }
    const upsertDoc=db.prepare("INSERT INTO knowledge_documents(id,title,body,category,source_uri,visibility,status,updated_at) VALUES (@id,@title,@body,@category,@source_uri,@visibility,@status,CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET title=excluded.title,body=excluded.body,category=excluded.category,source_uri=excluded.source_uri,visibility=excluded.visibility,status=excluded.status,updated_at=excluded.updated_at");
    for(const d of docs)upsertDoc.run(d);
    for(const table of RECORD_TABLES){
      const rows=records[table];if(!rows?.length)continue;
      const cols=Object.keys(rows[0]);
      const stmt=db.prepare("INSERT INTO "+table+"("+cols.join(",")+",updated_at) VALUES ("+cols.map(c=>"@"+c).join(",")+",CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET "+cols.filter(c=>c!=="id").map(c=>c+"=excluded."+c).join(",")+",updated_at=excluded.updated_at");
      for(const r of rows)stmt.run(r);
    }
  })();
  return report;
}
