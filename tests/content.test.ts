import {describe,expect,it} from "vitest";
import {cpSync,mkdtempSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {memoryDb} from "./helpers.js";
import {ContentError,importContent,parseFrontMatter} from "../src/content.js";

const fixtures=resolve(import.meta.dirname,"fixtures/content");
function copy():string { const d=mkdtempSync(join(tmpdir(),"nav-")); cpSync(fixtures,d,{recursive:true}); return d; }

describe("content import",()=>{
  it("imports the fixture bundle and is idempotent",()=>{
    const db=memoryDb();
    const r=importContent(db,fixtures);
    expect(r).toMatchObject({profile:true,prompts:2,knowledge_documents:1,initiatives:1,projects:1,events:1,action_items:0});
    importContent(db,fixtures);
    expect((db.prepare("SELECT COUNT(*) n FROM prompts").get() as {n:number}).n).toBe(2);
    expect((db.prepare("SELECT COUNT(*) n FROM projects").get() as {n:number}).n).toBe(1);
  });

  it("dry run writes nothing",()=>{
    const db=memoryDb();
    importContent(db,fixtures,{dryRun:true});
    expect((db.prepare("SELECT COUNT(*) n FROM initiatives").get() as {n:number}).n).toBe(0);
  });

  it("rejects secrets and, by default, contact details",()=>{
    const d=copy();
    writeFileSync(join(d,"knowledge/leak.md"),"---\ntitle: Leak\n---\nkey sk-abcdefghijklmnopqrstuvwxyz123456 and mail someone@example.com\n");
    try{importContent(memoryDb(),d);throw new Error("expected rejection");}
    catch(e){expect(e).toBeInstanceOf(ContentError);const msg=(e as ContentError).problems.join("\n");expect(msg).toMatch(/API key/);expect(msg).toMatch(/email/);}
  });

  it("allows approved contact info with the flag but still blocks secrets",()=>{
    const d=copy();
    writeFileSync(join(d,"knowledge/contact.md"),"---\ntitle: Contact\n---\nWrite to info@example.org\n");
    const r=importContent(memoryDb(),d,{allowContactInfo:true});
    expect(r.warnings.join()).toMatch(/email/);
  });

  it("rejects bad ids, dangling initiative references, and invalid dates",()=>{
    const d=copy();
    writeFileSync(join(d,"records/projects.json"),JSON.stringify([{id:"Bad ID",name:"x",summary:"y",initiative_id:"missing"}]));
    writeFileSync(join(d,"records/events.json"),JSON.stringify([{id:"e",title:"t",starts_at:"next tuesday"}]));
    expect(()=>importContent(memoryDb(),d)).toThrow(/ids must be lowercase[\s\S]*ISO 8601/);
    writeFileSync(join(d,"records/projects.json"),JSON.stringify([{id:"p",name:"x",summary:"y",initiative_id:"missing"}]));
    expect(()=>importContent(memoryDb(),d)).toThrow(/unknown initiative missing/);
  });

  it("parses front matter",()=>{
    expect(parseFrontMatter("---\nid: a\ntitle: \"Quoted: yes\"\n---\nBody")).toEqual({meta:{id:"a",title:"Quoted: yes"},body:"Body"});
    expect(parseFrontMatter("No header").meta).toEqual({});
  });
});
