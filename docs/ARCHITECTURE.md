# Architecture

This repository implements Enactus Regina Navigator as an MCP integration only, not a standalone web application. MCP connects approved organizational knowledge to compatible AI clients.

Components: MCP server with read-only tools; stdio transport for local clients; Streamable HTTP for hosted clients; SQLite storage with SQL migrations; approved knowledge documents, initiatives, projects, events, and non-personal action items; bearer authentication for HTTP; MCP server instructions and prompts carried over from the original custom GPT; a validated content importer (src/content.ts).

Request flow: client -> MCP transport -> input validation -> read-only query -> approved records -> structured MCP response.

Data principles: the starter database is empty; no Enactus project details are fabricated; only approved information should be ingested; never store member directory data, personal contact details, credentials, HR records, or sensitive notes; preserve source references and update timestamps; prefer authoritative current sources.

Add tools in src/tools.ts or split them into modules as the tool set grows. Add schema changes as new numbered SQL migrations. Keep tools read-only unless authorization, confirmation, audit, and rollback controls are reviewed.
