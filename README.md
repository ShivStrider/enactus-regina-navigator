# Enactus Regina Navigator

An MCP integration for navigating approved Enactus Regina organizational knowledge from compatible AI clients.

This repository contains the plugin/server only. It does not include a separate web application, member directory, or private organizational records.

## Features
- MCP tools for knowledge, initiatives, projects, events, action items, and workflow guidance.
- Local stdio transport for desktop MCP clients.
- Streamable HTTP transport for hosted clients.
- SQLite storage with versioned SQL migrations.
- Bearer-token protection for HTTP deployments.
- Empty-by-default organizational data; no fabricated project records.

## Quick start
Requirements: Node.js 20.11+ and npm.

    npm install
    cp .env.example .env
    npm run db:migrate
    npm run dev

Use npm run start:http for the remote HTTP transport. Configure MCP_AUTH_TOKEN before exposing it.

See docs/ for architecture, configuration, client setup, and deployment. See SECURITY.md before connecting organizational data.
