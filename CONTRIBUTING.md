# Contributing

1. Create a branch for your change.
2. Keep organizational data out of source control unless explicitly approved for public release.
3. Add schema changes as new numbered migrations; do not rewrite migrations that may have run.
4. Validate tool inputs with Zod and keep tools read-only by default.
5. Add tests for security-sensitive behavior and new tools.
6. Run npm run typecheck, npm test, and npm run build.
7. Open a pull request describing the change, data exposure implications, and migration steps.
