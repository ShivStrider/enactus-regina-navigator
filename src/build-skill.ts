// Builds a shareable Agent Skill (SKILL.md + references/) from a content bundle, plus a .zip for upload.
// The bundle goes through importContent first, so the skill gets the same validation and secret checks as the server.
import {mkdirSync,rmSync,writeFileSync,readdirSync,readFileSync} from "node:fs";
import {join,relative} from "node:path";
import {zipSync} from "fflate";
import {openDatabase,migrate,type Db} from "./storage/database.js";
import {importContent} from "./content.js";
import {getProfileValue} from "./profile.js";

export const SKILL_NAME="enactus-regina-navigator";

const SKILL_DESCRIPTION="Enactus Regina knowledge base and assistant guide (University of Regina social entrepreneurship chapter): current projects (ElevateXP, Nuturaa, Charis, Rootspeak, Regrounds), Regionals and Nationals planning, travel funding and reimbursement, sponsorship packages, code of conduct and membership rules, events, judging rubrics, and how the chapter communicates. Use this skill whenever the user asks anything about Enactus Regina, its ventures, chapter processes, competitions, funding, sponsors or ElevateXP, or wants to draft Enactus communications, plans or proposals, even if they only mention one of the projects or a chapter process without saying Enactus.";

interface Doc {id:string;title:string;category:string;status:string;source_uri:string|null;body:string}
interface Row {[key:string]:string|null}

const longDate=(iso:string)=>new Date(iso.slice(0,10)+"T12:00:00Z").toLocaleDateString("en-CA",{year:"numeric",month:"long",day:"numeric",timeZone:"UTC"});
// Table cells cannot contain pipes or line breaks.
const cell=(v:string|null)=>(v??"").replace(/\|/g,"/").replace(/\s*\n\s*/g," ");
function table(headers:string[],rows:(string|null)[][]):string {
  return ["| "+headers.join(" | ")+" |","|"+headers.map(()=>"---").join("|")+"|",...rows.map(r=>"| "+r.map(cell).join(" | ")+" |")].join("\n");
}

function referenceFile(d:Doc):string {
  const status=d.status==="historical"?"historical (describes a past year; do not present it as current)":"current";
  return `# ${d.title}\n\nStatus: ${status}. Category: ${d.category}. Source: ${d.source_uri??"not recorded"}.\n\n${d.body.trim()}\n`;
}

function recordsFile(db:Db,asOf:string):string {
  const all=(sql:string)=>db.prepare(sql).all() as Row[];
  const projects=all("SELECT name,status,summary,source_uri FROM projects ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'inactive' THEN 1 ELSE 2 END,name COLLATE NOCASE");
  const events=all("SELECT title,starts_at,location,summary FROM events ORDER BY starts_at");
  const actions=all("SELECT title,description,status,due_at FROM action_items ORDER BY due_at IS NULL,due_at");
  const upcoming=events.filter(e=>(e.starts_at??"")>=asOf);
  const past=events.filter(e=>(e.starts_at??"")<asOf).reverse();
  const eventRows=(rows:Row[])=>rows.map(e=>[e.starts_at?longDate(e.starts_at):"Date not set",e.title,e.location??"Not set",e.summary]);
  return [
    "# Enactus Regina records",
    `Snapshot taken ${longDate(asOf)}. "Upcoming" and "past" are relative to that date: compare with today's date before calling anything upcoming.`,
    "## Projects",table(["Project","Status","Summary","Source"],projects.map(p=>[p.name,p.status,p.summary,p.source_uri])),
    "## Upcoming events (as of the snapshot)",upcoming.length?table(["Date","Event","Location","Notes"],eventRows(upcoming)):"None recorded.",
    "## Past events",table(["Date","Event","Location","Notes"],eventRows(past)),
    "## Open action items",table(["Due","Action","Details","Status"],actions.map(a=>[a.due_at?longDate(a.due_at):"No date",a.title,a.description,a.status]))
  ].join("\n\n")+"\n";
}

function skillFile(db:Db,docs:Doc[],asOf:string):string {
  const instructions=getProfileValue(db,"instructions")?.trim();
  const starters=(db.prepare("SELECT text FROM prompts ORDER BY name").all() as {text:string}[]).map(p=>"- "+p.text);
  const index=table(["File","Document","Status","Category"],docs.map(d=>[`references/${d.id}.md`,d.title,d.status,d.category]));
  return `---
name: ${SKILL_NAME}
description: ${JSON.stringify(SKILL_DESCRIPTION)}
---

# Enactus Regina Navigator

This skill is a guide to Enactus Regina for its members and executives. Its knowledge is a snapshot taken on ${longDate(asOf)}. Everything you need is in the reference files listed below; read the relevant ones before answering, because the details (dates, amounts, rules, project status) matter and change from year to year.

## How to answer

Start from the index below, open the one to three files that fit the question, and answer from them. Name the document you relied on so the member can check it. For lists of projects, events and action items, read \`references/records.md\`.

The chapter changes every academic year, so treat time carefully. Prefer documents marked current. Historical documents describe 2025-26 or earlier: use them for background and precedent, and say so when an answer depends on them (for example, last year's travel subsidy terms or sponsorship tiers). The snapshot date above is not today's date, so compare event dates and deadlines with today's date before calling anything upcoming, and mention that information may have changed since the snapshot when it matters.

Several figures conflict between sources (ElevateXP Cohort 1 money raised versus revenue versus seed funding, the ElevateXP Day 2027 venue, Nationals 2026 end dates). When a question touches one of these, give the figures with their sources instead of picking one, because quoting the wrong number to a sponsor or judge is worse than flagging the uncertainty.

If the answer is not in the reference files, say that plainly and suggest which executive role to ask (the President, the Co-VPs Projects, Internal, Corporate Relations, Marketing, Events or the Secretary). Never fill gaps with guesses about people, dates, amounts or partners.

## Privacy and sharing

This content is internal to Enactus Regina. Do not name Nuturaa's food bank pilot partner; say "a food bank pilot". Do not name a team member's employer in outreach. Do not add personal contact details or private information about members. When drafting anything for people outside the chapter (sponsors, partners, media), leave out internal matters such as project restructuring, open legal questions and unconfirmed sponsor leads, and check the communication guidelines first.

## The original Navigator instructions

These are the instructions from the Enactus Regina Navigator custom GPT. Follow them, reading "uploaded files" as the reference files in this skill.

> ${(instructions??"No original instructions were supplied.").replace(/\n/g,"\n> ")}

## Reference index

${index}

## Example requests

${starters.join("\n")}
`;
}

export interface BuildResult {skillDir:string;zipPath:string;files:number}

export function buildSkill(contentDir:string,outDir:string,asOf:string):BuildResult {
  const db=openDatabase(":memory:");
  try{
    migrate(db);
    importContent(db,contentDir);
    const docs=db.prepare("SELECT id,title,category,status,source_uri,body FROM knowledge_documents WHERE visibility='approved' ORDER BY status='historical',category,title COLLATE NOCASE").all() as Doc[];
    const skillDir=join(outDir,SKILL_NAME);
    rmSync(skillDir,{recursive:true,force:true});
    mkdirSync(join(skillDir,"references"),{recursive:true});
    writeFileSync(join(skillDir,"SKILL.md"),skillFile(db,docs,asOf));
    writeFileSync(join(skillDir,"references","records.md"),recordsFile(db,asOf));
    for(const d of docs)writeFileSync(join(skillDir,"references",d.id+".md"),referenceFile(d));
    // The zip holds the skill folder at its root, the layout skill uploads expect.
    const entries:Record<string,Uint8Array>={};
    const walk=(dir:string)=>{for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())walk(p);else entries[relative(outDir,p).split("\\").join("/")]=readFileSync(p);}};
    walk(skillDir);
    const zipPath=join(outDir,SKILL_NAME+".zip");
    writeFileSync(zipPath,zipSync(entries,{level:9}));
    return {skillDir,zipPath,files:Object.keys(entries).length};
  }finally{db.close();}
}

