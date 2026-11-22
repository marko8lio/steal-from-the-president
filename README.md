# 👑 Steal from the President / Stjel fra presidenten

A medieval-styled, top-down 2D heist game. Sneak into the President's villa, steal as many
valuables as you can and get back to the getaway cart before the 3-minute timer runs out.
Tap/click to move, tap a valuable to steal it. Works on mobile.

Built with Phaser 3 + Vite + TypeScript. Money and leaderboard live in Supabase.
All graphics and sounds are generated in code.

## Rules

### World 1 – the President's villa

| | Easy (free, 20 Snute dogs) | Hard (costs 100k, 20 Silases) |
|---|---|---|
| Diamond | 1k | 10k |
| Brunost | 5k | 20k |
| Ostehøvel | 10k | 50k |
| Fiskekaker | 20k | 100k |
| Brus box | 50k | 1m |
| 1 krone | 100k | 5m |
| Pokémon card | 1m | 10m |

- Get caught or run out of time → the run's loot is confiscated (your saved fortune is safe).
- Don't linger next to the sleeping President – he wakes up and sounds the alarm.
- Snute dogs bark ("VOFF!") and alert nearby dogs. Silases are faster, see further and alert each other.
- Shop: **Invisibility** and **Shapeshifting** cost 1m each (bought once, keep forever).
  Each lasts 5 s with a 10 s cooldown. Keyboard: `Q` / `E`.

### World 2 – Markus' house (unlock once for 1b)

| Valuable | Value |
|---|---|
| Pokémon card | 10m |
| Nintendo | 20m |
| PlayStation | 50m |
| GTA 6 | 100m |
| Mac | 200m |
| PC | 500m |
| Snute (in 1 of 10 runs, the server decides) | 1b |
| Gengar & Mimikyu card (boss drop) | 5b |

- 20 Markus guards, a bit better than Silas.
- Markus sleeps in the bedroom. Wake him and the doors lock: **boss fight**. He has 200 HP, you have 100.
  He chases you and throws Gengar/Mimikyu cards. Without the Gun you're caught instantly.
  With it, tap Markus (or the Gun button, `R`) to shoot: 10 damage per shot.
- World 2 shop: **Double money** 1b (permanent ×2 in every world), **Gun** 1b (stuns everyone in your
  room for 5 s, 10 s cooldown, works in both worlds), **Silas skin** 5b, **Markus skin** 10b (looks only).

Leaderboard: total fortune, best run (easy), best run (hard) and best run (World 2).

## Local development

```bash
npm install
npm run dev
```

Without Supabase keys the game runs in **offline mode** (money stored in `localStorage`).
To connect to Supabase locally, copy `.env.example` to `.env.local` and fill in the values.

## Setup: Supabase

1. Create a project at <https://supabase.com/dashboard>.
2. **Authentication → Sign In / Providers → enable "Allow anonymous sign-ins"**.
   (Players get an anonymous account tied to their browser, and pick a nickname.)
3. **SQL Editor → New query**: paste the contents of
   [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) and run it, then do the
   same with [`supabase/migrations/002_world2.sql`](supabase/migrations/002_world2.sql).
4. **Project Settings → API**: copy the *Project URL* and the *anon / publishable key*.

The game never writes tables directly. Everything goes through `security definer` functions
that validate runs server-side (`start_run` charges the entry fee, `finish_run` checks
item counts against what can spawn, the 180 s time limit and that stealing took long enough,
and computes the loot value itself).

## Setup: GitHub Pages

1. Create a repo and push this code to the `main` branch:
   ```bash
   git init && git add . && git commit -m "Steal from the President"
   gh repo create steal-from-the-president --public --source . --push
   ```
2. **Settings → Secrets and variables → Actions → New repository secret**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Push to `main` (or run the workflow manually). The game is published at
   `https://<user>.github.io/steal-from-the-president/`.

## Changing the balance

Prices, spawn counts, entry fees and timings are in [`src/config.ts`](src/config.ts) **and**
in the SQL functions `item_price`, `item_spawn_count`, `shop_price`, `start_run` and `finish_run`
(latest versions in `002_world2.sql`).
Keep them in sync, then re-run the changed functions in the SQL editor.
