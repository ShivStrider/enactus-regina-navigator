# Security policy

Only approved, non-sensitive organizational information belongs in this Navigator. Do not commit or ingest passwords, API keys, access tokens, private member information, personal contact details, HR records, or confidential third-party data.

Do not open a public issue containing exploit details or sensitive data. Contact repository maintainers privately with reproduction steps and impact.

Safeguards: HTTP requests require a bearer token; tokens are compared with a timing-safe comparison; secrets belong in environment variables or a deployment secret manager; .env, local databases, and build output are excluded from Git; remote deployments require TLS and network restrictions; initial tools are read-only.
