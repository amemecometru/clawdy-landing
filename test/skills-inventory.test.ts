import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { compare, discover } from "../scripts/skill-inventory";
import { skillDisplay, teamDisplay } from "../shared/skill-labels";

it("keeps display labels independent of IDs", () => {
  expect(teamDisplay("phuryn")).toBe("Paweł Huryn");
  expect(skillDisplay("github-mcp-api")).toBe("GitHub MCP API");
});

it("detects additions, edits, retirements and duplicate IDs without indexing references", async () => {
  const root = await mkdtemp(join(tmpdir(), "clawdy-skills-"));
  try {
    const dir = join(root,"cloudflare","example");
    await mkdir(join(dir,"references"), {recursive:true});
    const skill = (name:string) => `---\nname: ${name}\ndescription: Example\n---\nInstructions`;
    await writeFile(join(dir,"SKILL.md"),skill("example"));
    await writeFile(join(dir,"references","notes.md"),"Only a reference");
    const first = await discover(root,{});
    expect(Object.keys(first.inventory)).toEqual(["cloudflare/example"]);
    const file = join(root,"cloudflare","second.md");
    await writeFile(file,skill("example"));
    await expect(discover(root,{})).rejects.toThrow("Duplicate slug");
    await writeFile(file,skill("second"));
    await writeFile(join(dir,"SKILL.md"),skill("example")+" edited");
    const next = await discover(root,{});
    expect(compare(first.inventory,next.inventory)).toEqual({
      added:["cloudflare/second"],changed:["cloudflare/example"],removed:[]
    });
    const final = await discover(root,{"cloudflare/example":"Obsolete"});
    expect(compare(next.inventory,final.inventory).removed).toEqual(["cloudflare/example"]);
  } finally {
    await rm(root,{recursive:true,force:true});
  }
});
