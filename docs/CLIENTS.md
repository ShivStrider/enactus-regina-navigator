# Connecting MCP clients

The server exposes standard MCP tools over stdio and Streamable HTTP.

## Local stdio
Build the project, then configure your MCP client to launch Node with dist/stdio.js. Example configuration shape:

    { "mcpServers": { "enactus-regina-navigator": { "command": "node", "args": ["/absolute/path/dist/stdio.js"], "env": { "DATABASE_PATH": "/absolute/path/navigator.sqlite" } } } }

Use the client's current MCP setup instructions; configuration screens vary by client.

## Remote HTTP
Deploy behind HTTPS and connect to https://your-approved-host.example/mcp. Configure the matching bearer credential. The endpoint rejects requests if MCP_AUTH_TOKEN is unset.

## ChatGPT
Connect the deployed MCP endpoint through ChatGPT's supported developer/connector workflow for remote MCP servers, where available to the workspace/account. This repository does not automatically publish, install, or register itself inside ChatGPT. Availability depends on plan and workspace settings.
