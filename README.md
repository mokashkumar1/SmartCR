# SmartCR

SmartCR is an attendance workflow for class representatives. It keeps student and subject lists, records attendance with an absence-first flow, calculates subject attendance, identifies students below the configured 75% threshold, and exports summaries.

[Live application](https://smartcr.vercel.app/) · [Portfolio](https://mokashkumar.vercel.app/)

## What it does

- Supabase email authentication and per-user data ownership
- Student list import from CSV or pasted text
- Subject and session management
- Absence-first attendance recording
- Subject history and low-attendance views
- PDF, image, CSV, text, and JSON export/backup flows
- Responsive installable web application with light and dark themes

## Stack

- React 18 and Vite
- Zustand
- Tailwind CSS
- Supabase Auth and PostgreSQL
- Vitest

## Architecture

The React pages call focused Zustand stores for authentication, students, and attendance. Shared deterministic behavior lives in `src/lib`, including attendance calculations and student-list parsing. The browser uses the public Supabase client key; authorization is enforced in PostgreSQL with row-level security.

`supabase/schema.sql` contains the full reference schema. Incremental database changes live in `supabase/migrations/`.

## Local setup

Requirements: Node.js 20.19+ (or 22.12+) and a Supabase project.

```bash
git clone https://github.com/mokashkumar1/SmartCR.git
cd SmartCR
npm ci
```

Create `.env.local`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_publishable_or_anon_key
```

Apply `supabase/schema.sql` to a new project, or apply the migrations in order to an existing project. Then run:

```bash
npm run dev
```

## Quality checks

```bash
npm test
npm run build
npm audit
```

The tests protect attendance percentages, threshold behavior, multi-student calculations, roll-number parsing, duplicate handling, and empty-name fallback behavior.

## Security model

- All user-owned tables have RLS enabled and policies restricted to authenticated users.
- Session writes verify that the subject belongs to the signed-in user.
- Attendance writes verify ownership of both the session and referenced student.
- The session-completion database function runs as the caller (`security invoker`).
- Environment files and service-role credentials must never be committed or used in the browser.

RLS reduces cross-account access risk, but it is not a security certification. Database migrations should be reviewed and tested in a staging Supabase project before production use.

## Known limitations

- The import parser is heuristic and users should review imported names and roll numbers.
- Exported reports are rendered in the browser and may vary slightly by device or browser.
- The repository does not yet include end-to-end browser tests or automated database-policy tests.
- The `keep_alive` table is intentionally public to a single row for the scheduled free-tier ping; it must not store user data.
