import {afterEach,describe,expect,it} from "vitest";
import {resolve} from "node:path";
import {connect,memoryDb,parse} from "./helpers.js";
import {importContent} from "../src/content.js";
import {ftsQuery,likePattern} from "../src/tools.js";
import {writeFileSync,mkdtempSync,cpSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const fixtures=resolve(import.meta.dirname,"fixtures/content");
let cleanup:(()=>Promise<void>)|undefined;
afterEach(async()=>{await cleanup?.();cleanup=undefined;});

describe("MCP tools",()=>{
  it("lists all tools as read-only",async()=>{
    const {client,close}=await connect(memoryDb());cleanup=close;
    const {tools}=await client.listTools();
    expect(tools.map(t=>t.name).sort()).toEqual(["get_event","get_initiative","get_knowledge_document","get_navigation_guide","get_organization_overview","get_project","list_action_items","list_events","list_initiatives","list_projects","search_knowledge"]);
    for(const t of tools)expect(t.annotations?.readOnlyHint).toBe(true);
  });

  it("returns empty results on an empty database rather than invented data",async()=>{
    const {client,close}=await connect(memoryDb());cleanup=close;
    expect(parse(await client.callTool({name:"list_projects",arguments:{}})).count).toBe(0);
    expect(parse(await client.callTool({name:"get_project",arguments:{id:"nope"}})).error).toMatch(/not found/);
  });

  it("serves imported content, instructions, and conversation-starter prompts",async()=>{
    const db=memoryDb();importContent(db,fixtures);
    const {client,close}=await connect(db);cleanup=close;
    expect(client.getInstructions()).toContain("TEST INSTRUCTION");
    const search=parse(await client.callTool({name:"search_knowledge",arguments:{query:"handbook"}}));
    expect(search.results[0].id).toBe("test-doc");
    expect(parse(await client.callTool({name:"get_project",arguments:{id:"test-project"}})).initiative_id).toBe("test-initiative");
    const {prompts}=await client.listPrompts();
    expect(prompts).toHaveLength(2);
    const p=await client.getPrompt({name:prompts[0].name});
    expect(p.messages[0].content).toMatchObject({type:"text",text:"What initiatives exist?"});
    const overview=parse(await client.callTool({name:"get_organization_overview",arguments:{}}));
    expect(overview.name).toBe("Test Navigator");
    expect(overview.recordCounts.initiatives).toBe(1);
  });

  it("treats % and _ in queries literally",async()=>{
    expect(likePattern("100%_x")).toBe("%100\\%\\_x%");
    const db=memoryDb();importContent(db,fixtures);
    const {client,close}=await connect(db);cleanup=close;
    expect(parse(await client.callTool({name:"search_knowledge",arguments:{query:"100% literal_match"}})).count).toBe(1);
    expect(parse(await client.callTool({name:"search_knowledge",arguments:{query:"%"}})).count).toBe(1);
    expect(parse(await client.callTool({name:"search_knowledge",arguments:{query:"_x_"}})).count).toBe(0);
  });

  it("ranks multi-word and natural-language searches, and reads full documents",async()=>{
    const db=memoryDb();importContent(db,fixtures);
    const {client,close}=await connect(db);cleanup=close;
    const all=parse(await client.callTool({name:"search_knowledge",arguments:{query:"placeholder handbook"}}));
    expect(all).toMatchObject({matched:"all words",count:1});
    expect(all.results[0].snippet).toContain("**");
    const any=parse(await client.callTool({name:"search_knowledge",arguments:{query:"how do I find the handbook for volunteers"}}));
    expect(any).toMatchObject({matched:"some words",count:1});
    const stem=parse(await client.callTool({name:"search_knowledge",arguments:{query:"mentions"}}));
    expect(stem.count).toBe(1);
    const doc=parse(await client.callTool({name:"get_knowledge_document",arguments:{id:"test-doc"}}));
    expect(doc.body).toContain("placeholder text");
    expect(parse(await client.callTool({name:"search_knowledge",arguments:{query:"zzzz"}})).matched).toBe("none");
  });

  it("keeps the search index in sync when documents are re-imported",async()=>{
    const db=memoryDb();importContent(db,fixtures);
    const d=mkdtempSync(join(tmpdir(),"nav-"));cpSync(fixtures,d,{recursive:true});
    writeFileSync(join(d,"knowledge/test-doc.md"),"---\nid: test-doc\ntitle: Placeholder handbook page\n---\nNow about quokkas only.\n");
    importContent(db,d);
    const {client,close}=await connect(db);cleanup=close;
    expect(parse(await client.callTool({name:"search_knowledge",arguments:{query:"quokkas"}})).count).toBe(1);
    expect(parse(await client.callTool({name:"search_knowledge",arguments:{query:"literal_match"}})).count).toBe(0);
  });

  it("builds safe FTS queries from arbitrary text",()=>{
    expect(ftsQuery('travel "funding" OR NEAR(x)')).toBe('"travel"* "funding"* "near"* "x"*');
    expect(ftsQuery("the and of")).toBeUndefined();
    expect(ftsQuery("a b","any")).toBe('"b"*');
  });

  it("ranks current documents before historical ones and labels them",async()=>{
    const db=memoryDb();
    const d=mkdtempSync(join(tmpdir(),"nav-"));
    cpSync(fixtures,d,{recursive:true});
    // The historical document is the stronger text match, so only the status ordering can put the current one first.
    writeFileSync(join(d,"knowledge/old.md"),"---\nid: old\ntitle: Regionals regionals plan\nstatus: historical\n---\nRegionals regionals regionals in 2026.\n");
    writeFileSync(join(d,"knowledge/new.md"),"---\nid: new\ntitle: Chapter overview\n---\nRegionals is in March 2027.\n");
    importContent(db,d);
    const {client,close}=await connect(db);cleanup=close;
    const r=parse(await client.callTool({name:"search_knowledge",arguments:{query:"regionals"}}));
    expect(r.results.map((x:{id:string})=>x.id).slice(0,2)).toEqual(["new","old"]);
    expect(r.results[1].status).toBe("historical");
    expect(client.getInstructions()).toContain("historical");
  });
});

