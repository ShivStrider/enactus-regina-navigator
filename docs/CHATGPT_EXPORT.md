# Converting the custom GPT into this MCP server

A custom GPT is made of four parts. Each one maps to something in this repository:

| Custom GPT part | Where it goes here | How it reaches the AI app |
|---|---|---|
| Instructions | `profile.json` → `instructions` | MCP server `instructions` field, plus the `get_organization_overview` tool |
| Conversation starters | `profile.json` → `conversation_starters` | MCP **prompts** (`starter_01_…`) |
| Knowledge files | `knowledge/*.md` and `records/*.json` | `search_knowledge`, `get_*` and `list_*` tools |
| Actions (external APIs) | `profile.json` → `actions` (reference only) | Must be rebuilt by hand as new MCP tools |

The steps: (1) collect the originals, (2) give ChatGPT the one-shot prompt below so it turns them into a **content bundle**, (3) review the bundle, (4) import it.

## Step 1: collect the originals

Collect these by hand. Don't ask the GPT to recite them: a GPT may paraphrase or truncate its own instructions, and it reads knowledge files in fragments.

1. Open the GPT in the editor (**Explore GPTs → My GPTs → Edit → Configure**). The ChatGPT interface changes often, so the labels may differ.
2. Copy the **Name**, **Description**, **Instructions** and **Conversation starters** into a text file.
3. Gather the **original knowledge files** (PDF, DOCX, etc.) from wherever you first had them. I'm not certain the GPT editor lets you download uploaded knowledge files back out, so use your own copies.
4. If the GPT has **Actions**, copy each one's name, description and schema URL. Copy **no** API keys or auth settings.

## Step 2: run the one-shot prompt in ChatGPT

Start a **new, ordinary ChatGPT chat**, not a chat with the custom GPT itself. A model with file analysis / code execution works best because it can return a single zip file. Attach the knowledge files, then paste everything between the lines below. Paste your text from step 1 where indicated.

---

```text
You are converting a ChatGPT custom GPT into a "content bundle" for an MCP server called Enactus Regina Navigator. Accuracy matters more than completeness. Follow every rule.

INPUTS
- The custom GPT configuration, pasted between <gpt_config> tags below.
- The knowledge files attached to this message.

HARD RULES
1. Never invent anything. Every value must come from the inputs. If something is unknown, omit the optional field or use null. Do not guess dates, statuses, locations, or ids of things that are not in the inputs.
2. Copy the GPT instructions VERBATIM into profile.json. Do not summarize, reword, "improve", or redact them, even if they name people: rule 3 does not apply to the instructions. Instead, list any names they contain in REVIEW.md so the owner can decide.
3. In knowledge files and records (not the instructions), remove all personal information: names of individual members tied to roles or tasks, personal emails, phone numbers, addresses, student numbers, grades, HR/health notes. Replace with a role ("the VP Projects") or drop it. Remove passwords, API keys, tokens, and auth settings entirely.
4. Public organizational contact addresses may stay, but list each one in REVIEW.md.
5. Keep text in the original language and wording. You may fix only formatting (headings, lists, tables) when converting to Markdown.
6. When two sources conflict, keep both facts, note the conflict in REVIEW.md, and do not resolve it yourself.
7. Never draft a description or conversation starters. If they were not supplied, leave them out and say so in REVIEW.md.
8. Check every date you write that includes a weekday (e.g. "Saturday, March 7"). If the weekday does not match the year, keep the source text and flag it in REVIEW.md.
9. Mark content from past academic years as historical: say so in the text, and never present past deadlines, prices, or schedules as current.

OUTPUT: a folder named content/ with exactly this layout (omit any file that would be empty):

content/
  profile.json
  knowledge/<id>.md            one file per knowledge document or logical section
  records/initiatives.json
  records/projects.json
  records/events.json
  records/action_items.json
  REVIEW.md

ID RULE: every id is lowercase letters, digits, ".", "_" or "-", starts with a letter or digit, max 100 chars, unique within its file (e.g. "climate-action-2025"). Derive ids from names; never use random ids.
DATE RULE: ISO 8601 only, e.g. 2026-03-14 or 2026-03-14T18:00:00-06:00. If only a vague date is known ("Fall 2025"), use null and keep the vague wording in the summary.

profile.json (JSON object, no other keys):
{
  "name": "<GPT name>",
  "description": "<GPT description>",
  "instructions": "<GPT instructions, verbatim>",
  "conversation_starters": ["<starter 1>", "..."],
  "actions": [{"name": "...", "description": "...", "openapi_schema_url": "<url or null>", "notes": "<what it does; NO secrets>"}],
  "source_notes": "<one paragraph: which files you used and anything you left out>"
}

knowledge/<id>.md: Markdown with this exact header, then the body:
---
id: <same as filename without .md>
title: <human title>
category: <one of: handbook, policy, process, funding, history, program, partner, competition, event, faq, general>
source_uri: <original file name, or URL if the source is a public web page>
status: <current, or historical if the document describes a past academic year>
---
<body in Markdown>
Split long files into sections of roughly 300–1,500 words, one file per section, so search results stay focused. Keep tables as Markdown tables.

records/initiatives.json: array of {"id","name","summary","status","source_uri"}
records/projects.json: array of {"id","initiative_id" (an id from initiatives.json, or null),"name","summary","status","source_uri"}
records/events.json: array of {"id","title","starts_at","location","summary","source_uri"}
records/action_items.json: array of {"id","title","description","status","due_at","source_uri"}. No assignee names.
"status" is a short lowercase word (active, completed, historical, paused, planned, open, done). Use "historical" when the source calls something previous or past. If the status is not stated at all, use "unknown" (never guess "active"), and list it in REVIEW.md.
Only create a record when the source clearly describes that initiative/project/event/action item. Everything else goes in knowledge/. Only create an action item for a concrete task written in a source document, never from the GPT instructions, and never for a deadline that has already passed.
JSON files must be valid JSON (double quotes, no comments, no trailing commas).

REVIEW.md must list:
- every place you removed or replaced personal information (file and what kind, without repeating the data)
- every conflict between sources
- every defaulted status and every null date
- anything you were unsure about
- the files you could not read

DELIVERY: if you can run code, create the files and give me a single downloadable content.zip. Otherwise, output each file as its own fenced code block, preceded by a line with its path, e.g. "content/profile.json".

<gpt_config>
PASTE NAME, DESCRIPTION, INSTRUCTIONS, CONVERSATION STARTERS AND ACTION DETAILS HERE
</gpt_config>
```

---

## Step 3: review the bundle (don't skip)

ChatGPT can still make mistakes or invent details despite the rules. Before importing:

- Read `REVIEW.md` and resolve every item.
- Check that `profile.json` → `instructions` matches the original **word for word**.
- Spot-check several records against the source files.
- Make sure nothing personal or secret slipped through.

Keep the bundle **outside Git** (for example in `content/` at the repo root, which is git-ignored), unless the content has been approved for public release.

## Step 4: import

    npm run content:import -- ./content --dry-run     # validate only, writes nothing
    npm run content:import -- ./content               # add or update records
    npm run content:import -- ./content --replace     # wipe Navigator content first, then import

The importer validates ids, dates and JSON shape, and checks that every project's `initiative_id` exists. It **refuses** anything that looks like an API key, private key or password. It also refuses email addresses and phone numbers unless you add `--allow-contact-info`; use that flag only for approved, public organizational contacts. Fix any errors it lists and run it again; nothing is written unless the whole bundle passes.

Restart the server after importing: AI apps read instructions and prompts when they connect.

## Rebuilding GPT Actions

Actions are not converted automatically. For each one listed in `profile.json` → `actions`:

1. Add a tool with `server.registerTool` in `src/tools.ts` (or a new module), with a Zod input schema.
2. Read API credentials from environment variables. Never put them in the content bundle.
3. Mark it `openWorldHint: true`. If it changes anything, drop `readOnlyHint` and review [SECURITY.md](../SECURITY.md) and docs/ARCHITECTURE.md first.
4. Add tests.
