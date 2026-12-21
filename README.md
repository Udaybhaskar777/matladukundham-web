# Matladukundham V2

English-only stranger text chat for adults. No guest accounts, paid games, calls, friend lists or reconnect. Preview images are under previews/. The source includes the Vercel API and a local development backend.

## Try it locally
Use Node 24. From this folder run npm ci then npm run dev. Open the printed localhost URL in two tabs, select the age confirmation in both and start both chats. Open the controller in one tab and accept in the other. Use /admin and password local-demo for the local inbox. The development server uses an in-memory PostgreSQL-compatible PGlite instance that resets when restarted. Keep it on localhost. Never expose the development server publicly.

Run npm test, npm run lint and npm run build for verification. The static preview command alone does not run the API.

## Deploy a Vercel preview first
1. Use a separate staging PostgreSQL database or a Supabase project. Run schema.sql in the SQL editor with the schema owner. It creates mk2 tables only. Keep mk2 outside public Data API schemas. Use a restricted server database user with privileges on this schema, its tables and sequences.
2. Import the complete project on Vercel with the folder containing package.json and api/ as root. Use Node 24, Vite, npm run build and dist. Deploying dist alone will not work.
3. Set DATABASE_URL to the server PostgreSQL TLS connection URI (Supabase transaction pooler is supported), NETWORK_SECRET to a random long value, ADMIN_PASSWORD to a separate strong password. Generate each secret separately, for example with openssl rand -hex 32. Never prefix these with VITE_. Optional VITE_GIPHY_KEY enables the browser GIF picker and is public. Rotate the old embedded GIF key before reuse.
4. Test /admin with ADMIN_PASSWORD, guest feedback, two browsers, Next, report, block and unblock. Confirm that Vercel passes client IP and country metadata directly. Other reverse proxies need a separate trusted-header configuration. Keep V1 and V2 clients separate. V2 does not migrate previous chat logs, reports or bans. Review old Supabase access policies and retention separately. The legacy keep-alive cron, analytics, online counter and general chat-log viewer were removed.
5. Only promote after testing. Keep the previous deployment available for rollback. The local tests do not exercise hosted Vercel, production Postgres or external GIPHY.

## Operations
- Feedback categories are Idea, Bug and Comment. One accepted submission per minute, up to five in a rolling window starting with the first submission (24 hours). Exact case-insensitive repeats are blocked for 24 hours. The inbox shows the latest 200 combined items. Use Refresh after new submissions.
- The server computes an HMAC network identifier from the request IP. The inbox displays only a short prefix and country code if available. No raw IP column. This is pseudonymous. Hosting logs can contain IPs. Shared networks can share limits and 24-hour blocks, while changing networks can evade them. Report entries show the reported network and last six messages. No automatic bans.
- Rooms store up to 60 messages while active. Leaving normally deletes the room. Stale participants are removed after 45 seconds on subsequent joins. Reports and feedback older than 30 days are cleaned on subsequent joins. Schedule independent database cleanup if strict deletion deadlines are needed.
- State sync uses short HTTP polling instead of the previous browser Supabase subscriptions. Monitor function invocations, database writes and latency before scaling. Reaction Battle uses server arrival order and is affected by latency. Drawings sync on stroke release. Word Chain validates spelling format and chaining, not dictionary membership. Quiz and movie prompts come from a small starter set.
- This release includes basic moderation, not comprehensive abuse detection. The 18+ checkbox is self-attestation. Set up operational moderation and review local privacy and safety requirements before public launch.
