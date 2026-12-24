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
