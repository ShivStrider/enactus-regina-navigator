import {afterEach,describe,expect,it} from "vitest";
import {resolve} from "node:path";
import {connect,memoryDb,parse} from "./helpers.js";
import {importContent} from "../src/content.js";
import {likePattern} from "../src/tools.js";

const fixtures=resolve(import.meta.dirname,"fixtures/content");
let cleanup:(()=>Promise<void>)|undefined;
afterEach(async()=>{await cleanup?.();cleanup=undefined;});

describe("MCP tools",()=>{
  it("lists all tools as read-only",async()=>{
    const {client,close}=await connect(memoryDb());cleanup=close;
    const {tools}=await client.listTools();
    expect(tools.map(t=>t.name).sort()).toEqual(["get_event","get_initiative","get_navigation_guide","get_organization_overview","get_project","list_action_items","list_events","list_initiatives","list_projects","search_knowledge"]);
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
});
