# Deployment

Local development:

    npm ci
    cp .env.example .env
    npm run db:migrate
    npm run dev

Hosted endpoint: provision a private Node.js 20.11+ host; install dependencies and run npm run build; mount persistent storage and set DATABASE_PATH; set a long random MCP_AUTH_TOKEN through the platform secret manager; bind privately or use a TLS-terminating reverse proxy; restrict inbound traffic and apply rate limits; run npm run start:http.

Before production, add health checks, operational metrics, backup/restore procedures, and reviewed secret rotation. Never expose the stdio process as a network service.
