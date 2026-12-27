# Vacation HQ

Vacation HQ is a local-first vacation progression dashboard. It includes vacation-date onboarding, a derived XP ledger, achievements, quest management, LeetCode, machine learning, and walking trackers, plus JSON backup and restore.

## Run locally

```powershell
pnpm install
pnpm dev
```

The development server uses `http://127.0.0.1:4173` with a strict fixed port so browser storage stays on one origin. If that port is occupied, stop the other process before starting Vacation HQ.

Build the production bundle with:

```powershell
pnpm build
```

## Local data

Data is stored in browser `localStorage` under a versioned schema. The app upgrades Phase 1 data to the current schema on load. Use **Settings → Export JSON** for a backup and **Import JSON** to restore one.

LeetCode problem records have solved checkboxes on Skills and the dashboard. The first three solved problems of a local day award 25 XP together; each additional solved problem earns 10 XP, whether or not walking and ML are done. Completing 10,000 steps awards 50 XP once per date, and a completed ML session awards 25 XP once per date. Those rewards feed the dashboard's 100 XP daily target meter.

## Anime rank progression

Ranks are derived from the current XP ledger and level, so correcting or deleting an activity recalculates the displayed rank. The dashboard shows current rank progress and the full milestone path:

| Level | Rank | Anime |
| ---: | --- | --- |
| 1 | Academy Student | Naruto |
| 2 | Genin | Naruto |
| 4 | Chunin | Naruto |
| 7 | Jonin | Naruto |
| 10 | Hashira | Demon Slayer |
| 14 | Pro Hero | My Hero Academia |
| 19 | Special Grade | Jujutsu Kaisen |
| 25 | Supernova | One Piece |
| 32 | Yonko | One Piece |
| 40 | Hokage | Naruto |
| 50 | Pirate King | One Piece |

## Single-user Vercel login

The deployed app uses one shared password and has no sign-up flow. In Vercel, open the project, go to **Settings → Environment Variables**, add `VACATION_HQ_PASSWORD` for **Production**, then redeploy. Keep the password private; it is checked by the serverless function and is not placed in browser code. Local `pnpm dev` skips the deployment login.

Vacation data remains in the browser's versioned `localStorage`; the login does not clear or move it. It is not cloud-synced between devices. If moving data from the local development URL to the Vercel URL, export a JSON backup from Settings on the local app, sign in on Vercel, and import that backup there. Browser storage is origin-specific, so localhost and the deployed Vercel URL have separate copies.
