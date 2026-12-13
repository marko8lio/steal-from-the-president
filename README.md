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

### World 3 – Silas' house (unlock once for 1t)

| Valuable | Value |
|---|---|
| PC | 5b |
| Backpack | 10b |
| iPad | 20b |
| Phone | 100b |
| Sushi | 200b |
| Gomu Gomu fruit | 500b |
| Straw hat | 1t |
| Snute (in 1 of 10 runs, the server decides) | 100b |
| Vivaan's treasure chest (boss drop) | 1t |

- 20 Vivaan guards, a bit better than Markus.
- Vivaan sleeps in bedroom 1. Only the **Flamethrower** wakes him: boss fight, 500 HP.
  Flamethrower does 50 damage per shot, the Gun 10.
- World 3 shop: **Flamethrower** 2t (also stuns the room like the Gun, in every world), **Energy** 5t
  (run 1.8× faster for 10 s, 10 s cooldown, `C`), **Vivaan skin** 20t (looks only). Flamethrower: `F`.

**The secret village.** Tap the red car outside Silas' house to drive to a hidden village (the clock keeps
running; drive back to escape). Three cabins hold money bags (1b), gold watches (10b) and gold bars (50b).
Knock on the **blue house** with a weapon and an angry Snute (500 HP) attacks; beat him for a 100t trophy,
once per player. The **green house** has an admin panel.

**Admin panel.** The password is checked by the `admin_login` function and stored only as a bcrypt hash in
`admin_config` (never in this repo). Admins can give themselves money, unlock everything and fight the angry
Snute again and get Christmas tokens. Admin players get a 🛠️ badge; money from the panel does not count on the
fortune leaderboard.

### 🎄 Christmas update

- **Christmas mode – the North Pole** (free once Markus' house is unlocked): elf workshop, Christmas list
  room, the barn (reindeer), the elves' house and snow land, guarded by 20 elves. Steal candy canes (10m),
  gingerbread men (50m), presents (200m), golden presents (1b) and **Christmas tokens** 🎟️ (3 per run).
- **Christmas lottery**: 1 token per draw (no refund for duplicates). Snowman 50 %, Present 35 %,
  Santa 14.5 %, **Elf 0.5 %** (1 in 200). The Elf skin gives the 💭 power (`V`): everyone in your room forgets
  you for 10 s, 10 s cooldown, and only while you wear the Elf skin.
- **Christmas calendar** (1–24 December, Norwegian time): every door has a challenge and a prize (money,
  tokens, four calendar skins, and on the 18th the code to the bank's secret room). Today's door is free,
  an older door costs 1b. A challenge counts only if it is done after the door was opened; the server checks
  it against the runs it has recorded. The content is in `ADVENT` in `src/config.ts` and in
  `advent_spec` / `advent_reward` in `005_accounts_bank_calendar.sql`.
- **Daily streak**: claim once a day; day n pays n × 10m (max 1b); missing a day starts over at 1.

### World 4 – the bank (unlock once for 10t)

Office, vault, check-in and VIP room, guarded by 20 bank guards. Money bags 2t, gold watches 3t, gold bars 5t,
diamonds 10t and a safe (50t) in the vault. Behind a keypad in the hallway is a secret room with a royal
crown (100t): the code is a Christmas calendar prize, and the server only accepts the crown from players who
won it.

## Accounts

Players start with an anonymous account tied to their browser. To keep their progress they can sign in with
email (a sign-in link plus a 6-digit code):

- Signing in on the browser they already play on brings that score along automatically (the browser proves
  it owns the score with a one-time transfer token).
- A lost score (other device, cleared browser) can be requested by nickname. The admin approves or rejects
  requests in the 🛡️ Admin screen, and can also give a score to an email account directly. Only scores that
  are not yet tied to an email can be claimed; claiming merges it into the account (money and tokens added,
  everything unlocked kept, best results win) and removes it, so a score can only be claimed once.
- Admins are listed in the `site_admins` table:
  `insert into public.site_admins (email) values ('<email>');`

**Email needs a custom SMTP provider.** Supabase's built-in email only sends to members of the Supabase
organisation, a few emails an hour, and its templates can't be changed. Set up SMTP under
**Authentication → Emails → SMTP Settings** (for example [Resend](https://resend.com), free for 3000 emails
a month), then add `{{ .Token }}` to the *Magic link* and *Confirm signup* templates so the email also shows
the code. Also check **Authentication → URL Configuration**: the site URL is the GitHub Pages address.

Leaderboard: total fortune (without money from the admin panel), best run (easy, hard, World 2, World 3,
the bank) and longest streak. Everyone is on the leaderboard, admins included.

**Keeping progress safe.** Progress lives in Supabase, tied to the browser's anonymous account. The free
Supabase plan pauses a project after a week without activity, so the `Keep Supabase awake` workflow reads
the leaderboard once a day. (GitHub turns off scheduled workflows in a repo with no commits for 60 days; it
emails you, and one click re-enables it.)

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
   same with [`002_world2.sql`](supabase/migrations/002_world2.sql) and
   [`003_world3.sql`](supabase/migrations/003_world3.sql) [`004_christmas.sql`](supabase/migrations/004_christmas.sql) and
   [`005_accounts_bank_calendar.sql`](supabase/migrations/005_accounts_bank_calendar.sql)
   (or run `npx supabase db push`).
   Then set the admin password (replace `<password>`):
   ```sql
   insert into public.admin_config (id, password_hash)
   values (1, extensions.crypt('<password>', extensions.gen_salt('bf')))
   on conflict (id) do update set password_hash = excluded.password_hash;
   ```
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
(latest versions in `005_accounts_bank_calendar.sql`).
Keep them in sync, then re-run the changed functions in the SQL editor.
