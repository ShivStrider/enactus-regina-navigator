# Configuration

Copy .env.example to .env. Never commit .env.

| Variable | Default | Description |
|---|---|---|
| DATABASE_PATH | ./data/navigator.sqlite | SQLite database file |
| HOST | 127.0.0.1 | HTTP bind address |
| PORT | 8787 | HTTP port |
| MCP_AUTH_TOKEN | empty | Required bearer token for HTTP requests |

For HTTP, generate a high-entropy token and provide it through the deployment secret manager. An empty token causes every HTTP request to be rejected. Do not expose the service publicly without TLS, authentication, rate limiting, and monitoring.
