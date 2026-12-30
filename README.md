# TNL Team Analytics

![TNL Esports](public/brand/tnl-banner.png)

A League of Legends dashboard for coaches and players reviewing games they played together. Select five starters to see how that lineup performs on blue and red side, which compositions win most often, and which opposing champions give the team trouble.

## Explore the app

- **Overview** compares win rates by side and filters shared games by queue. Open a match to compare both teams' builds, KDA, gold, damage, and vision.
- **Champion Analytics and Compositions** show which picks and combinations work for the selected lineup. Open a champion report to see individual contributions.
- **Player Synergy and Team Identity** compare how pairs perform across playstyles. **Threat Analysis** highlights difficult enemy picks and combinations.
- **Draft Assistant** lets you try a lineup against manually selected opponents. It works with a roster you enter yourself, without an API key.

Built with Next.js, React, TypeScript, Recharts, and Lucide. The [original project brief](team-analytics.md) describes the broader product goals.

## Run locally

Use Node.js 24 and pnpm 11. From the repository root, run:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). Start in **Team & Roster**, add five players, and mark them as starters. A fresh install starts with an empty roster. To run a production build locally, use `pnpm build` followed by `pnpm start`.

## Riot API setup

Live ranks, match history, and team analytics require a Riot Games API key.

1. Get a development key from the [Riot Developer Portal](https://developer.riotgames.com/).
2. Copy `.env.example` to `.env.local` in the project root and set `RIOT_API_KEY` to your own key. Leave the Supabase settings blank for local use.
3. Restart the server. Enter each player's full Riot ID (`GameName#TAG`) and region, then select **Sync Riot data** on Overview.

The [server route](app/api/riot/player/route.ts) reads the key and calls Riot's Account, Summoner, League, and Match APIs. Keep credentials in server environment variables. Development keys expire after 24 hours. Renew the key and restart the server if Riot rejects it. A public deployment requires an approved production key.

## How matches are counted

The server resolves Riot IDs to account identifiers (PUUIDs). The dashboard intersects the five starters' match IDs, so each shared game counts once. A change to the starting five recalculates the results.

With the app open, the importer checks recent games and works backward through older matches in batches. The shared count can stay flat while individual histories grow. The importer caches match details, queues requests, and honors Riot's rate-limit cooldowns.

## Storage and deployment

The [workspace route](app/api/workspace/route.ts) saves rosters, match summaries, and import progress under `.app-data/`. Riot responses are cached in `.riot-cache/`. Both directories and local credentials are excluded from Git.

Optional Supabase storage uses a single configured workspace. Apply the [SQL migration](supabase/migrations/202607070001_initial_schema.sql) and set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_WORKSPACE_ID` (a UUID) on the server. The current app is a single-team prototype. Shared hosting requires authentication and per-team authorization on the server routes. Opponent search is a planned feature.

League of Legends and related assets belong to Riot Games. TNL Team Analytics is an independent project.
