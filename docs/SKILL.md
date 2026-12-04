# The Enactus Regina Navigator skill

The skill is the quick way to give Claude the Navigator's knowledge without running a server. It is built from the same `content/` bundle the MCP server imports, so there is only one set of content to maintain.

## Building it

    npm run skill:build -- ./content

This validates the bundle with the same checks as `content:import` (ids, dates, secrets, contact details), then writes:

    dist-skill/enactus-regina-navigator/        the skill folder (SKILL.md, references/)
    dist-skill/enactus-regina-navigator.zip     the file to share

The skill records the build date as its snapshot date, and sorts events into upcoming and past relative to it. Pass `--as-of=YYYY-MM-DD` to set a different date. `dist-skill/` is git-ignored because it contains organizational content.

Rebuild and re-share whenever the content changes. Everyone who installed the old zip keeps the old knowledge until they replace it.

## Installing it (for team members)

These steps describe the Claude interface as of late 2026 and may have moved; check Claude's help centre if a setting is not where described.

On claude.ai or the Claude desktop app: open Settings, find the Skills section under Capabilities, turn on code execution if Claude asks for it, then upload `enactus-regina-navigator.zip`. To update, delete the old version and upload the new zip. Skills require a paid plan, and on Team or Enterprise plans an admin may need to allow skills first.

In Claude Code: unzip the file into `~/.claude/skills/`, so that `~/.claude/skills/enactus-regina-navigator/SKILL.md` exists.

Once installed, just ask about Enactus Regina (for example "what are our current projects?" or "draft a sponsor email about Regrounds") and Claude loads the skill when it is relevant.

## Before you share it

The zip contains everything in the bundle, and anyone who has it can read every file. Share it only with people who should see internal chapter information, and do not post it in public channels.
