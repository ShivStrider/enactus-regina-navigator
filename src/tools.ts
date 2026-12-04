import type {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js";
import {z} from "zod";
import type {Db} from "./storage/database.js";
import {getInstructions,getProfileValue} from "./profile.js";

const result=(value:unknown)=>({content:[{type:"text" as const,text:JSON.stringify(value,null,2)}]});
const readOnly={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false} as const;

// Escape LIKE wildcards so user text is matched literally (used with ESCAPE '\').
export function likePattern(query:string):string { return "%"+query.replace(/[\\%_]/g,m=>"\\"+m)+"%"; }

// Turn free text into a safe FTS5 query: each word becomes a quoted prefix term; "all" requires
// every term, "any" requires at least one (ranked by relevance). Returns undefined when the text has no searchable words.
export function ftsQuery(text:string,mode:"all"|"any"="all"):string|undefined {
  const words=text.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(w=>!STOP_WORDS.has(w));
  if(!words?.length)return undefined;
  return [...new Set(words)].slice(0,12).map(w=>'"'+w+'"*').join(mode==="all"?" ":" OR ");
}
const STOP_WORDS=new Set(["a","an","and","are","for","how","in","is","of","on","or","our","the","to","what","when","where","which","who","with"]);

type ListTable="initiatives"|"projects"|"events"|"action_items";
function listTool(server:McpServer,db:Db,name:string,title:string,description:string,table:ListTable,order:string,columns:string[]):void {
  server.registerTool(name,{title,description,annotations:{title,...readOnly},inputSchema:{
    limit:z.number().int().min(1).max(100).optional().default(25),
    query:z.string().trim().max(200).optional().describe("Optional text filter")
  }},async({limit,query})=>{
    let rows:unknown[];
    if(query){
      const where=columns.map(c=>"CAST("+c+" AS TEXT) LIKE ? ESCAPE '\\'").join(" OR ");
      const p=likePattern(query);
      rows=db.prepare("SELECT * FROM "+table+" WHERE "+where+" ORDER BY "+order+" LIMIT ?").all(...columns.map(()=>p),limit);
    } else rows=db.prepare("SELECT * FROM "+table+" ORDER BY "+order+" LIMIT ?").all(limit);
    return result({count:rows.length,items:rows});
  });
}

const guides:Record<string,string[]>={
  onboarding:["Start with approved overview and current priorities.","Review relevant initiative and project records.","Confirm role-specific access with the designated administrator."],
  projects:["Open the initiative record, then inspect linked projects.","Use source references to verify status before acting.","Escalate missing or conflicting information to the project lead."],
  events:["Check event date, location, and source reference.","Verify details with the official organizer before external sharing."],
  meetings:["Use an approved agenda or meeting record as source of truth.","Capture decisions without exposing sensitive details."],
  handover:["Document current status, next steps, blockers, and source links.","Transfer access through approved systems, never by sharing passwords."],
  knowledge:["Search approved documents first.","Prefer the newest authoritative source when records conflict.","Never add private member data or credentials."]
};

export function registerTools(server:McpServer,db:Db):void {
  server.registerTool("get_organization_overview",{
    title:"Organization overview",
    description:"Describe the Navigator, the categories of approved information it holds, and the assistant guidelines to follow. Call this first in a new conversation.",
    annotations:{title:"Organization overview",...readOnly}
  },async()=>{
    const counts=Object.fromEntries(["knowledge_documents","initiatives","projects","events","action_items"].map(t=>[t,(db.prepare("SELECT COUNT(*) AS n FROM "+t).get() as {n:number}).n]));
    return result({
      name:getProfileValue(db,"name")??"Enactus Regina Navigator",
      purpose:getProfileValue(db,"description")??"Help authorized Enactus Regina users navigate approved organizational knowledge.",
      availableAreas:["knowledge documents","initiatives","projects","events","action items","workflow guides"],
      recordCounts:counts,
      assistantGuidelines:getInstructions(db),
      privacy:"No member directory or private member information is provided.",
      toolsAreReadOnly:true
    });
  });

  server.registerTool("search_knowledge",{
    title:"Search knowledge",
    description:"Search approved knowledge documents (policies, funding, competitions, projects, sponsorship, events). Accepts natural-language keywords; results are ranked by relevance and include a short snippet. Current documents rank before historical ones. A result with status \"historical\" describes a past year: prefer current documents, and say so when an answer relies on historical material. Use get_knowledge_document to read a full document.",
    annotations:{title:"Search knowledge",...readOnly},
    inputSchema:{query:z.string().trim().min(1).max(200),limit:z.number().int().min(1).max(50).optional().default(10)}
  },async({query,limit})=>{
    const fts=db.prepare("SELECT d.id,d.title,d.status,d.category,d.source_uri,d.updated_at,snippet(knowledge_fts,1,'**','**',' … ',24) AS snippet FROM knowledge_fts JOIN knowledge_documents d ON d.rowid=knowledge_fts.rowid WHERE knowledge_fts MATCH ? AND d.visibility='approved' ORDER BY d.status='historical',bm25(knowledge_fts,5.0,1.0,2.0) LIMIT ?");
    let rows:unknown[]=[];let matched="all words";
    for(const mode of ["all","any"] as const){
      const match=ftsQuery(query,mode);
      if(!match)break;
      rows=fts.all(match,limit);
      if(rows.length){matched=mode==="all"?"all words":"some words";break;}
    }
    if(!rows.length){
      // Fallback: literal substring match (catches punctuation-heavy queries such as "$300" or "ED 191").
      const p=likePattern(query);
      matched="literal text";
      rows=db.prepare("SELECT id,title,status,category,source_uri,updated_at,substr(body,1,300) AS snippet FROM knowledge_documents WHERE visibility='approved' AND (title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\') ORDER BY status='historical',updated_at DESC LIMIT ?").all(p,p,p,limit);
    }
    return result({query,matched:rows.length?matched:"none",count:rows.length,results:rows});
  });

  server.registerTool("get_knowledge_document",{
    title:"Get knowledge document",
    description:"Read the full text of one approved knowledge document by its exact ID (from search_knowledge).",
    annotations:{title:"Get knowledge document",...readOnly},
    inputSchema:{id:z.string().trim().min(1).max(100)}
  },async({id})=>{
    const row=db.prepare("SELECT id,title,status,body,category,source_uri,updated_at FROM knowledge_documents WHERE id=? AND visibility='approved'").get(id);
    return result(row??{error:"Document not found",id});
  });

  for(const [tool,table,label] of [["get_initiative","initiatives","Initiative"],["get_project","projects","Project"],["get_event","events","Event"]] as const){
    server.registerTool(tool,{
      title:"Get "+label.toLowerCase(),
      description:"Retrieve one "+label.toLowerCase()+" by exact ID.",
      annotations:{title:"Get "+label.toLowerCase(),...readOnly},
      inputSchema:{id:z.string().trim().min(1).max(100)}
    },async({id})=>{const row=db.prepare("SELECT * FROM "+table+" WHERE id=?").get(id);return result(row??{error:label+" not found",id});});
  }

  listTool(server,db,"list_initiatives","List initiatives","List approved initiative records.","initiatives","name COLLATE NOCASE",["id","name","summary","status"]);
  listTool(server,db,"list_projects","List projects","List approved project records.","projects","name COLLATE NOCASE",["id","name","summary","status"]);
  listTool(server,db,"list_events","List events","List approved events ordered by start date.","events","starts_at",["id","title","location","summary"]);
  listTool(server,db,"list_action_items","List action items","List non-personal action items; do not add assignee names or private member details.","action_items","due_at",["id","title","description","status"]);

  server.registerTool("get_navigation_guide",{
    title:"Navigation guide",
    description:"Provide safe general guidance for common student-organization workflows.",
    annotations:{title:"Navigation guide",...readOnly},
    inputSchema:{topic:z.enum(["onboarding","projects","events","meetings","handover","knowledge"]).optional()}
  },async({topic})=>result(topic?{topic,steps:guides[topic]}:{availableTopics:Object.keys(guides)}));
}
