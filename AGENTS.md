# Budget Tracker monorepo

npm workspaces: `apps/web` (Next.js), `apps/mobile` (Expo), `packages/core` (shared logic). See README.md for the architecture.

- Put business logic, Supabase calls, and state in `packages/core`, never in an app. Apps only configure the Supabase client and render.
- Each app has its own agent notes. Read them before changing that app: `apps/web/AGENTS.md` (this Next.js version differs from your training data; read `node_modules/next/dist/docs/`) and `apps/mobile/AGENTS.md` (Expo SDK 58; install packages with `npx expo install`).
- Keep `react`/`react-dom` pinned to the version Expo's SDK expects (root `overrides`), so only one copy of React is installed.
- Before finishing: `npm run typecheck && npm run lint && npm test && npm run build`.
