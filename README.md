# Aegis Team Analytics

An analyst-grade League of Legends team intelligence workspace built with Next.js, React, TypeScript, Recharts, and a custom responsive design system.

## Included product areas

- Team performance dashboard and objective trends
- Champion and matchup analytics
- Composition archetype library
- Interactive live draft assistant
- Player-pair synergy analysis
- Automated team identity reporting
- Opponent scouting center
- Roster, staff, Riot ID, and match-sync management

## Run locally

```bash
pnpm install
pnpm dev
```

Then open `http://localhost:3000`.

## Production build

```bash
pnpm build
pnpm start
```

## Riot API setup

1. Create a development key at [developer.riotgames.com](https://developer.riotgames.com/).
2. Copy `.env.example` to `.env.local`.
3. Replace the example value with your key:

```env
RIOT_API_KEY=RGAPI-your-real-key
```

4. Restart the app.
5. Add a player using their full Riot ID (`GameName#TAG`) and correct platform.
6. Open the player profile and select **Sync Riot stats**.

The key is only read by server routes and is never sent to the browser. Development keys expire and must be refreshed through Riot's developer portal. Player sync currently imports current Solo/Duo and Flex rank entries plus the latest 10 Match-V5 games across supported queues.

The complete champion roster is loaded from Data Dragon. A bundled official catalog is included as a fallback for offline or restricted local environments.

## Rate-limit behavior

The app does not attempt to bypass Riot's limits. It reduces usage by:

- serializing outbound Riot requests;
- caching account lookups for six hours;
- caching ranked entries for ten minutes;
- caching match ID lists for five minutes;
- caching immutable match details for 30 days;
- persisting the response cache in `.riot-cache`;
- deduplicating concurrent requests for the same Riot URL;
- respecting `Retry-After` and automatically retrying 429 responses;
- skipping roster members synced within the last five minutes.

Public products should still apply for a Riot production key, whose standard limits are substantially higher than development or personal keys.

## Automatic synchronization

When the app is open and a Riot key is configured, stale roster profiles are synchronized automatically:

- shortly after startup;
- every 15 minutes while the app remains open;
- when the browser window regains focus;
- when the tab becomes visible again.

Only profiles older than 15 minutes are refreshed automatically. Manual synchronization remains available for an immediate forced refresh. The automatic worker uses the same serialized request queue, persistent match cache, and Riot `Retry-After` handling.
