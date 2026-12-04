import {describe,expect,it} from "vitest";
import {existsSync,mkdtempSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {unzipSync,strFromU8} from "fflate";
import {buildSkill,SKILL_NAME} from "../src/build-skill.js";

const fixtures=resolve(import.meta.dirname,"fixtures/content");

describe("skill build",()=>{
  it("writes SKILL.md with a parseable header, references, records and a zip",()=>{
    const out=mkdtempSync(join(tmpdir(),"skill-"));
    const r=buildSkill(fixtures,out,"2026-12-04");
    const skill=readFileSync(join(r.skillDir,"SKILL.md"),"utf8");
    const header=/^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(skill);
    expect(header?.[1]).toBe(SKILL_NAME);
    // The description is emitted as a JSON string, which is valid double-quoted YAML even with colons.
    expect(JSON.parse(header![2])).toMatch(/Enactus Regina/);
    expect(skill).toContain("TEST INSTRUCTION: answer briefly.");
    expect(skill).toContain("references/test-doc.md");
    expect(skill).toContain("December 4, 2026");
    expect(existsSync(join(r.skillDir,"references","test-doc.md"))).toBe(true);
    const records=readFileSync(join(r.skillDir,"references","records.md"),"utf8");
    expect(records).toMatch(/## Upcoming events[\s\S]*January 15, 2030[\s\S]*## Past events/);
    const zip=unzipSync(readFileSync(r.zipPath));
    expect(Object.keys(zip)).toContain(SKILL_NAME+"/SKILL.md");
    expect(strFromU8(zip[SKILL_NAME+"/SKILL.md"])).toBe(skill);
  });
});
