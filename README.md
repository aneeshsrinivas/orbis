<div align="center">

# Orbis

**An agentic workspace where an AI agent draws on an infinite canvas and writes structured documents while your team collaborates in real time.**

Live deployment: **[https://orbis-ruddy.vercel.app/](https://orbis-ruddy.vercel.app/)**

</div>

## Table of contents

- [1. Project overview and live demo](#1-project-overview-and-live-demo)
- [2. Feature guide](#2-feature-guide)
- [3. Technology stack and architecture](#3-technology-stack-and-architecture)
- [4. How the AI agent works](#4-how-the-ai-agent-works)
- [5. Database and project structure](#5-database-and-project-structure)
- [6. Local setup from a fresh clone](#6-local-setup-from-a-fresh-clone)
- [7. Deployment and troubleshooting](#7-deployment-and-troubleshooting)
- [8. Contributions, license, and upstream](#8-contributions-license-and-upstream)

---

## 1. Project overview and live demo

**Orbis** is a collaborative, AI-native workspace built with Next.js, Clerk, Supabase, Prisma, tldraw, BlockNote, and Google Gemini. It solves the gap between visual thinking and written documentation: instead of maintaining diagrams in one tool and specs in another, each workspace pairs a **rich-text document** and an **infinite canvas** side by side, with an AI agent that can read and edit both surfaces.

It is designed for solo builders, engineers, and product teams who want to sketch architectures, entity-relationship diagrams (ERDs), and workflows alongside technical specifications.

- **Live app:** [https://orbis-ruddy.vercel.app/](https://orbis-ruddy.vercel.app/)

### End-to-end example

Suppose you are designing an e-commerce storefront:

1. From `/dashboard`, type or dictate a prompt such as *"Design an e-commerce storefront schema and write a technical spec."*
2. Orbis creates a new workspace and opens `/workspace/[id]` with the **Ask Agent** panel running.
3. The agent reads the open surfaces, creates ERD tables (`User`, `Product`, `Order`, `OrderItem`) and relationship arrows on the **Canvas**, and writes the architecture overview, data model notes, and API endpoints in the **Document**.
4. You can switch between **Document**, **Canvas**, and **Both** views, manually refine the diagram or text, drag the workspace card across Kanban columns on `/workspaces`, or share a read-only link.

---

## 2. Feature guide

### Authentication and workspaces

- **Sign in / Sign up:** Handled by Clerk (`/sign-in`, `/sign-up`). Personal accounts work out of the box; **Clerk Organizations** are supported when enabled with *Membership optional* in Clerk.
- **Create a workspace:**
  - **From a prompt** on `/dashboard` (typed or voice input via `components/MicButton.tsx`), which creates the workspace and immediately sends the initial prompt to the agent.
  - **Manually** from `/dashboard` or `/workspaces` using the workspace creation dialog (`components/WorkspaceDialog.tsx`).
- **Workspace views:** Inside `/workspace/[id]`, switch between **Document**, **Canvas**, and **Both** (split resizable pane).

### Canvas, ERD, and document editing

- **Manual canvas tools:** Built on `tldraw` with standard shapes, text, arrows, freehand drawing, and a custom **Entity Table** shape (`components/EntityTable/`) supporting editable columns, primary/foreign key badges, and row-snapping relationship arrows.
- **Document editing:** Built on `BlockNote` (`components/DocEditor.tsx`) with Markdown-compatible blocks, headings, lists, checklists, tables, and code blocks.
- **AI controls:** The **Ask Agent** panel (`app/(main)/workspace/[id]/_components/AgentChatPanel.tsx`) streams responses and applies tool calls directly to the active editors.

### Organization, Kanban, sharing, export, and limits

| Feature | Status in code | Prerequisites / Gating |
| --- | --- | --- |
| **Personal & Org workspaces** | Implemented | Personal workspaces work with no org. Org workspaces require Clerk Organizations enabled (*Membership optional*). |
| **Kanban board (`/workspaces`)** | Implemented | Drag-and-drop across `PLANNING`, `IN_PROGRESS`, `IN_REVIEW`, and `DONE` columns (`@hello-pangea/dnd`), persisted via float `position` midpoints. |
| **Real-time doc collaboration** | Implemented | Requires Supabase Realtime **public** broadcast channels enabled; synced via Yjs (`lib/supabase-yjs-provider.ts`). |
| **Real-time canvas sync** | Implemented | Uses `NEXT_PUBLIC_TLDRAW_SYNC_URL` if set; otherwise falls back to tldraw's public demo sync server. |
| **Public read-only sharing** | Gated by billing | Requires `public_sharing` feature on the active Clerk plan; exposes `/shared/[token]`. |
| **PDF export** | Gated by billing | Requires `pdf_export` feature on the active Clerk plan; runs in the browser via `@blocknote/xl-pdf-exporter` / `jspdf`. |
| **Free-plan limits** | Implemented | `FREE_WORKSPACE_LIMIT = 3` workspaces and `FREE_MONTHLY_PROMPTS = 20` prompts/month (`lib/plan-limits.ts`). |

### Earlier audit observations

The following behaviors were observed during an earlier audit of the live deployment (not re-run as part of this documentation update):
- Workspace creation, renaming, manual document editing, manual ERD table creation, and Kanban status persistence were observed working.
- AI document editing was observed working, and a previously generated flowchart survived a page refresh.
- Some fresh AI canvas-generation attempts in a separate browser session failed; consistent runtime behavior across all canvas prompts is not claimed.
- Clicking export on a free plan opened the upgrade dialog as expected.
- Multi-user real-time collaboration and paid-plan PDF export were not verified end to end.

---

## 3. Technology stack and architecture

| Area | Technology | Role in Orbis | Relevant paths |
| --- | --- | --- | --- |
| **Framework** | Next.js 16 (App Router, Turbopack) | Pages, Server Actions, API routes, `proxy.ts` | `app/`, `actions/`, `proxy.ts`, `next.config.ts` |
| **Auth & Billing** | Clerk (`@clerk/nextjs`, `@clerk/ui`) | Auth, Organizations, Clerk Billing plans & features | `proxy.ts`, `lib/billing.ts`, `components/PricingPlans.tsx` |
| **Database & ORM** | PostgreSQL (Supabase) + Prisma 7 | Relational data, snapshots, usage tracking | `prisma/schema.prisma`, `lib/prisma.ts`, `prisma.config.ts` |
| **Doc Collaboration** | BlockNote + Yjs + Supabase Realtime | Rich-text editing and live multi-cursor sync | `components/DocEditor.tsx`, `hooks/use-collaborative-doc.ts`, `lib/supabase-yjs-provider.ts` |
| **Canvas & Sync** | tldraw + Cloudflare Worker | Infinite whiteboard, custom ERD shape, room sync | `app/(main)/workspace/[id]/_components/CanvasEditor.tsx`, `components/EntityTable/`, `tldraw-sync/` |
| **AI Agent** | Vercel AI SDK + Google Gemini | Streaming chat and client-executed tool calls | `app/api/agent/route.ts`, `lib/agent-tools.ts`, `hooks/use-workspace-agent-chat.ts` |
| **UI** | Tailwind CSS v4 + shadcn/ui + Radix | Styling, dialogs, resizable panes, toasts | `components/ui/`, `app/globals.css` |

### Architecture and persistence

```mermaid
flowchart LR
  Browser["Browser UI (Next.js Client)"] -->|"Server Actions & /api/agent"| Next["Next.js App Router (proxy.ts + Server)"]
  Next -->|"Auth & Plan Features"| Clerk["Clerk"]
  Next -->|"PrismaPg (@prisma/adapter-pg)"| PG["Supabase Postgres"]
  Next -->|"streamText (gemini-3.5-flash-lite)"| Gemini["Google Gemini API"]
  Browser <-->|"Yjs Broadcast"| SupaRT["Supabase Realtime"]
  Browser <-->|"tldraw Sync"| Worker["tldraw-sync Cloudflare Worker (Optional)"]
```

- **Regular database persistence:** `User`, `Workspace`, `Doc` (`content` JSON + `yjsState` bytes), `Canvas` (`content` JSON snapshot), and `AgentPrompt` rows are stored in Supabase Postgres via Prisma.
- **Document collaboration:** `hooks/use-collaborative-doc.ts` syncs Yjs updates over Supabase Realtime public broadcast channels and persists `yjsState` + `content` back to Postgres via `actions/doc.ts`.
- **Canvas synchronization:** `CanvasEditor.tsx` connects to `NEXT_PUBLIC_TLDRAW_SYNC_URL` (the standalone `tldraw-sync/` Cloudflare Worker using Durable Objects) or tldraw's public demo server, and saves snapshots via `actions/canvas.ts`.

### Authorization

- `proxy.ts` protects authenticated routes via Clerk.
- `actions/check-user.ts` syncs the signed-in Clerk user into the `User` table.
- `lib/workspace-access.ts` (`canAccessWorkspace`) verifies that the current user either created the personal workspace (`clerkOrgId === null`) or belongs to the workspace's `clerkOrgId` in Clerk.
- Public share links (`/shared/[token]`) bypass auth for read-only viewing of `Doc` and `Canvas` when `Workspace.shareToken` matches a non-null token.

---

## 4. How the AI agent works

1. **Prompt submission:** The user submits a prompt from `/dashboard` or the **Ask Agent** panel (`AgentChatPanel.tsx`).
2. **Context & entitlement check (`app/api/agent/route.ts`):**
   - Authenticates the user (`checkUser`) and checks workspace access (`canAccessWorkspace`).
   - For user-typed messages, `getPromptUsage(ownerId)` compares this month's `AgentPrompt` count against the owner's plan limit. If `used >= limit`, the route returns HTTP `402` with `PROMPT_LIMIT_ERROR`.
3. **Model & streaming:** Calls `streamText` with `google("gemini-3.5-flash-lite")`, passing the system prompt, compact `canvasContext`, `docContext`, and `agentToolDefs` (`lib/agent-tools.ts`).
4. **Client-side tool execution:** None of the tools in `lib/agent-tools.ts` have a server `execute` function. Instead, `hooks/use-workspace-agent-chat.ts` intercepts tool calls in the browser and runs them against the live `tldraw` editor (`lib/agent-canvas.ts`) and `BlockNote` editor (`lib/agent-doc.ts`).
   - **Surface availability:** If a surface is closed (e.g., user is in Document-only view), its context is `null` (`"(not open in this view, so its tools will fail)"`), and the agent instructs the user to switch to **Both** view.
5. **Usage recording:** `recordPrompt(ownerId, user.id, workspaceId)` runs in `onFinish` only after Gemini responds, so failed requests do not consume quota.

---

## 5. Database and project structure

### Prisma models (`prisma/schema.prisma`)

| Model | Key fields | Purpose |
| --- | --- | --- |
| `User` | `id`, `clerkId` (unique), `email` (unique) | Synced Clerk user record; owns created workspaces and prompt logs. |
| `Workspace` | `id`, `creatorId`, `clerkOrgId?`, `status`, `position`, `shareToken?` | Pairs one `Doc` and one `Canvas`; `status` (`PLANNING`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`) and float `position` power the Kanban board. |
| `Doc` | `id`, `workspaceId` (unique), `content` (Json), `yjsState` (Bytes) | Stores BlockNote JSON for server/share views and binary Yjs state for collaboration. |
| `Canvas` | `id`, `workspaceId` (unique), `content` (Json) | Stores the tldraw document/store snapshot. |
| `AgentPrompt` | `id`, `ownerId`, `userId`, `workspaceId?`, `createdAt` | Monthly usage log per `ownerId` (`org_...` or `user_...`). `workspaceId` uses `SetNull` on delete so deleting a workspace does not reset usage. |

### Project tree

```text
app/
  page.tsx                        Landing page
  (auth)/sign-in, sign-up         Clerk auth routes
  (main)/dashboard/               Prompt box & recent workspaces
  (main)/workspaces/              Kanban board of all workspaces
  (main)/workspace/[id]/          Split workspace (Doc, Canvas, Ask Agent, Share)
  shared/[token]/                 Public read-only workspace view
  api/agent/route.ts              Streaming Gemini agent endpoint
actions/                          Server Actions (check-user, workspace, doc, canvas, usage)
components/
  EntityTable/                    Custom tldraw ERD table shape & row-snapping arrows
  ui/                             shadcn/ui primitives
hooks/                            use-workspace-agent-chat.ts, use-collaborative-doc.ts
lib/
  agent-tools.ts                  Tool schemas for Gemini
  agent-canvas.ts, agent-doc.ts   Browser-side tool executors
  billing.ts, plan-limits.ts      Clerk plan feature checks & free limits
  prisma.ts, supabase*.ts         DB & Realtime clients
prisma/                           schema.prisma, migrations/, seed.ts
tldraw-sync/                      Standalone Cloudflare Worker for canvas sync
```

### Where to make changes

| Goal | File(s) to edit |
| --- | --- |
| Change free-plan limits or upgrade copy | `lib/plan-limits.ts` |
| Change AI model or system prompt | `app/api/agent/route.ts` |
| Add or modify AI canvas/doc tools | `lib/agent-tools.ts`, `lib/agent-canvas.ts`, `lib/agent-doc.ts` |
| Modify database schema | `prisma/schema.prisma` (then run `npx prisma migrate dev` & `npx prisma generate`) |
| Customize ERD table shape | `components/EntityTable/` |

---

## 6. Local setup from a fresh clone

### Prerequisites

- **Node.js 20.9+** (Node 22+ recommended)
- Accounts on [Clerk](https://clerk.com), [Supabase](https://supabase.com), and [Google AI Studio](https://aistudio.google.com)

### 1. Clone and install

```powershell
git clone https://github.com/aneeshsrinivas/orbis.git
cd orbis
npm install
```

*(Note: `npm install` automatically runs `prisma generate` via the `postinstall` script.)*

### 2. Create `.env`

**Windows PowerShell:**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux (bash/zsh):**
```bash
cp .env.example .env
```

### 3. Environment variables

| Variable | Required | Purpose | Where to obtain |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk frontend key | Clerk Dashboard → API Keys |
| `CLERK_SECRET_KEY` | Yes | Clerk backend key | Clerk Dashboard → API Keys |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Yes | Sign-in route (`/sign-in`) | Pre-filled in `.env.example` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Yes | Sign-up route (`/sign-up`) | Pre-filled in `.env.example` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Yes | Post-sign-in redirect (`/dashboard`) | Pre-filled in `.env.example` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Yes | Post-sign-up redirect (`/dashboard`) | Pre-filled in `.env.example` |
| `DATABASE_URL` | Yes | Pooled Postgres URL (port `6543`, `?pgbouncer=true`) | Supabase → Connect → Transaction pooler |
| `DIRECT_URL` | Yes | Direct/Session Postgres URL (port `5432`) | Supabase → Connect → Direct / Session pooler |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable/anon key | Supabase → Project Settings → API |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Yes | Powers the Gemini agent | Google AI Studio → API Keys |
| `NEXT_PUBLIC_TLDRAW_SYNC_URL` | Optional | Custom `tldraw-sync` Worker URL (empty = public demo server) | Output of `cd tldraw-sync && npm run deploy` |
| `NEXT_PUBLIC_TLDRAW_LICENSE_KEY` | Optional | Production tldraw license (optional on `localhost`) | [tldraw.dev](https://tldraw.dev) |

*(Tip: If your Supabase database password contains special characters like `@` or `#`, percent-encode them in `DATABASE_URL` and `DIRECT_URL`.)*

### 4. Database setup and run

```powershell
# Push schema or apply migrations (writes to your Supabase database)
npx prisma db push

# Optional: seed demo workspaces (writes to your Supabase database)
npm run seed

# Start the development server
npm run dev
```

Other scripts from `package.json`:
- `npm run build` — Production build (`next build`)
- `npm run start` — Start production server (`next start`)
- `npm run lint` — Run ESLint (`eslint`)

---

## 7. Deployment and troubleshooting

### Vercel and `tldraw-sync`

- **Vercel:** Deploy the Next.js app to Vercel with the same environment variables from `.env.example`. Note that **GitHub's default branch** (`clean-main`) and **Vercel's production branch** are configured independently—verify which branch Vercel tracks in your Vercel project's Git settings.
- **Standalone `tldraw-sync` worker (optional):**
  ```powershell
  cd tldraw-sync
  npm install
  npx wrangler login
  npm run deploy
  ```
  Set `NEXT_PUBLIC_TLDRAW_SYNC_URL` in Vercel to the deployed `*.workers.dev` URL.

### Deploying workspace reviews

Apply the new Prisma migration before switching traffic to this version. From the checkout containing the migration, run `npx prisma migrate deploy` with the intended database's migration connection configured. For a preview, use the preview database. The migration adds review tables and a revision counter and leaves existing workspaces intact.

A workspace member can select one canvas shape, open **Review**, and start or reply to its thread. **Request review** moves the workspace to **In review**. Resolve all open threads before moving to **Done**. If you need to reopen feedback on a completed workspace, move it out of **Done** first.

The review panel streams updates on an authenticated connection. Its server checks for a changed revision every three seconds while the panel is open. The board refreshes periodically while visible. The public [storefront example](https://orbis-ruddy.vercel.app/example) uses synthetic content and needs no sign-in, database, or AI request.

### Deployment verification checklist

1. Sign in via Clerk and confirm redirect to `/dashboard`.
2. Create a workspace and verify it persists on `/workspaces`.
3. Edit the document and canvas, refresh the page, and confirm changes persist.
4. Send a prompt in **Ask Agent** and confirm usage increments.
5. Check share/export behavior (free plan should open the upgrade dialog).

### Troubleshooting

| Symptom | What to inspect | Next check |
| --- | --- | --- |
| `Invalid URL` in Prisma | `DATABASE_URL` / `DIRECT_URL` in `.env` | Remove `[` `]` brackets, percent-encode special characters in the password, and restart `npm run dev`. |
| `The table public.User does not exist` | Supabase database tables | Run `npx prisma db push` (or `npx prisma migrate deploy`) using `DIRECT_URL`. |
| Clerk `Missing publishableKey` | `.env` or Vercel env vars | Ensure `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` are set and restart the server. |
| Agent says surface is not open | Active workspace view mode | Switch from **Document** or **Canvas** to **Both** view. |
| PDF export / Share opens Upgrade dialog | Clerk Billing plan features | Expected on Free plans; attach `pdf_export` or `public_sharing` to a paid Clerk plan to enable. |
| Doc collaboration not syncing | Supabase Realtime settings | Ensure public (non-private) Realtime broadcast channels are enabled in Supabase. |

---

## 8. Contributions, license, and upstream

Orbis is a modified version of **Outpost**. See the upstream project and the dated changes below.

- **Upstream project:** [Outpost (`piyush-eon/agentic-workspace-saas`)](https://github.com/piyush-eon/agentic-workspace-saas)
- **Changes in Orbis (December 2026):**
  - Rebranded the application, landing copy, social preview, and app icons/manifest to **Orbis**.
  - Updated the AI agent system prompt identity to Orbis (`app/api/agent/route.ts`).
  - Added `suppressHydrationWarning` on `<html>` in `app/layout.tsx` to prevent browser-extension attribute hydration mismatches.
  - Rewrote `README.md` for Orbis setup, architecture, and deployment.
- **License:** [GPL-3.0](LICENSE). Because PDF export uses `@blocknote/xl-pdf-exporter` (GPL-3.0), this repository is licensed under GPL-3.0. All original copyright and license notices are preserved in [LICENSE](LICENSE).
