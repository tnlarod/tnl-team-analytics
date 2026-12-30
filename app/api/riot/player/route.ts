import { NextRequest, NextResponse } from "next/server";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const platformHosts: Record<string, string> = {
  NA1: "na1", EUW1: "euw1", EUN1: "eun1", KR: "kr", BR1: "br1",
  LA1: "la1", LA2: "la2", OC1: "oc1", JP1: "jp1", TR1: "tr1", RU: "ru",
  PH2: "ph2", SG2: "sg2", TH2: "th2", TW2: "tw2", VN2: "vn2",
};
const regionalHosts: Record<string, string> = {
  NA1: "americas", BR1: "americas", LA1: "americas", LA2: "americas",
  EUW1: "europe", EUN1: "europe", TR1: "europe", RU: "europe",
  KR: "asia", JP1: "asia", OC1: "sea", PH2: "sea", SG2: "sea", TH2: "sea", TW2: "sea", VN2: "sea",
};

type RiotMatch = {
  metadata: { matchId: string };
  info: {
    gameCreation: number; gameDuration: number; gameMode: string; gameType: string; queueId: number;
    teams?: Array<{teamId:number;win:boolean;objectives:Record<string,{first:boolean;kills:number}>}>;
    participants: Array<{
      puuid: string; summonerName?:string; riotIdGameName?:string; riotIdTagline?:string; championName: string; win: boolean; kills: number; deaths: number; assists: number;
      totalMinionsKilled: number; neutralMinionsKilled: number; visionScore: number;
      goldEarned: number; totalDamageDealtToChampions: number; teamId: number;
      teamPosition: string; individualPosition: string;
      champLevel:number;totalDamageTaken:number;damageDealtToObjectives:number;damageDealtToTurrets:number;
      wardsPlaced:number;wardsKilled:number;detectorWardsPlaced:number;timeCCingOthers:number;
      totalTimeSpentDead:number;doubleKills:number;tripleKills:number;quadraKills:number;pentaKills:number;
      firstBloodKill:boolean;largestKillingSpree:number;objectivesStolen:number;
      physicalDamageDealtToChampions:number;magicDamageDealtToChampions:number;trueDamageDealtToChampions:number;
      summoner1Id:number;summoner2Id:number;item0:number;item1:number;item2:number;item3:number;item4:number;item5:number;item6:number;
      perks?:{styles:Array<{description:string;style:number;selections:Array<{perk:number;var1:number;var2:number;var3:number}>}>;statPerks:{defense:number;flex:number;offense:number}};
    }>;
  };
};

type CacheEntry = { expiresAt: number; value: any };
type RiotRuntime = {
  cache: Map<string, CacheEntry>;
  inflight: Map<string, Promise<any>>;
  queue: Promise<void>;
  lastRequestAt: number;
  blockedUntil: number;
  diskLoaded: boolean;
  persistTimer?: ReturnType<typeof setTimeout>;
  lastSuccessAt?: number;
  lastErrorAt?: number;
  lastErrorStatus?: number;
};

const globalRiot = globalThis as typeof globalThis & { __tnlRiotRuntime?: RiotRuntime };
const runtime: RiotRuntime = globalRiot.__tnlRiotRuntime ||= {
  cache: new Map(),
  inflight: new Map(),
  queue: Promise.resolve(),
  lastRequestAt: 0,
  blockedUntil: 0,
  diskLoaded: false,
};

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const cacheDirectory = path.join(process.cwd(), ".riot-cache");
const cacheFile = path.join(cacheDirectory, "responses.json");

async function loadDiskCache() {
  if (runtime.diskLoaded) return;
  runtime.diskLoaded = true;
  try {
    const saved = JSON.parse(await readFile(cacheFile, "utf8")) as Record<string, CacheEntry>;
    for (const [url, entry] of Object.entries(saved)) {
      if (entry.expiresAt > Date.now()) runtime.cache.set(url, entry);
    }
  } catch {}
}

function persistDiskCache() {
  if (runtime.persistTimer) clearTimeout(runtime.persistTimer);
  runtime.persistTimer = setTimeout(async () => {
    try {
      await mkdir(cacheDirectory, { recursive: true });
      const saved = Object.fromEntries(
        [...runtime.cache.entries()].filter(([, entry]) => entry.expiresAt > Date.now()),
      );
      await writeFile(cacheFile, JSON.stringify(saved), "utf8");
    } catch {}
  }, 250);
}

function cacheTtl(url: string) {
  // Completed Match-V5 payloads are immutable. Retain them for the practical
  // lifetime of this local workspace instead of spending quota re-fetching them.
  if (url.includes("/lol/match/v5/matches/") && !url.includes("/ids?")) return 1000 * 60 * 60 * 24 * 3650;
  if (url.includes("/ids?")) return 1000 * 60 * 5;
  if (url.includes("/league/v4/")) return 1000 * 60 * 10;
  if (url.includes("/summoner/v4/")) return 1000 * 60 * 30;
  if (url.includes("/riot/account/v1/")) return 1000 * 60 * 60 * 6;
  return 1000 * 60 * 5;
}

async function schedule<T>(task: () => Promise<T>): Promise<T> {
  let release!: () => void;
  const previous = runtime.queue;
  runtime.queue = new Promise<void>(resolve => { release = resolve; });
  await previous;
  try {
    const interval = Math.max(Number(process.env.RIOT_REQUEST_INTERVAL_MS || 1250), 50);
    const waitFor = Math.max(runtime.blockedUntil - Date.now(), runtime.lastRequestAt + interval - Date.now(), 0);
    if (waitFor) await sleep(waitFor);
    runtime.lastRequestAt = Date.now();
    return await task();
  } finally {
    release();
  }
}

async function riotFetch(url: string, key: string, attempt = 0, bypassCache = false): Promise<any> {
  await loadDiskCache();
  const cached = runtime.cache.get(url);
  if (!bypassCache && cached && cached.expiresAt > Date.now()) return cached.value;
  const existing = runtime.inflight.get(url);
  if (existing) return existing;

  const request = schedule(async () => {
    for (let retry = attempt; retry <= 3; retry++) {
      const response = await fetch(url, {
        headers: { "X-Riot-Token": key },
        cache: "no-store",
      });
      if (response.status === 429 && retry < 3) {
        const retrySeconds = Math.max(Number(response.headers.get("retry-after") || 2), 1);
        runtime.blockedUntil = Math.max(runtime.blockedUntil, Date.now() + retrySeconds * 1000);
        await sleep(retrySeconds * 1000 + 150);
        continue;
      }
      if (!response.ok) {
        const body = await response.text();
        const error = new Error(body || `Riot API returned ${response.status}`) as Error & { status?: number; retryAfter?: number };
        error.status = response.status;
        error.retryAfter = Number(response.headers.get("retry-after") || 0);
        throw error;
      }
      const value = await response.json();
      runtime.cache.set(url, { value, expiresAt: Date.now() + cacheTtl(url) });
      persistDiskCache();
      return value;
    }
    throw new Error("Riot API retry limit reached.");
  });
  runtime.inflight.set(url, request);
  try {
    return await request;
  } finally {
    runtime.inflight.delete(url);
  }
}

function queueName(queueId: number, gameType?: string) {
  if (gameType === "CUSTOM_GAME" || queueId === 0 || queueId === 3130) return "Custom Game";
  if (queueId === 420) return "Solo / Duo";
  if (queueId === 440) return "Ranked Flex";
  if (queueId === 710) return "Ranked Fives";
  if (queueId === 700) return "Clash";
  if (queueId === 400) return "Normal Draft";
  if (queueId === 430) return "Normal Blind";
  if (queueId === 480) return "Swiftplay";
  if (queueId === 490) return "Quickplay";
  return `Queue ${queueId}`;
}

function summarize(matches: RiotMatch[], puuid: string) {
  const championMap = new Map<string, any>();
  let wins = 0, kills = 0, deaths = 0, assists = 0, cs = 0, vision = 0, gold = 0, damage = 0, minutes = 0;
  let damageTaken=0,objectiveDamage=0,turretDamage=0,wardsPlaced=0,wardsKilled=0,controlWards=0,cc=0,deathTime=0;
  const recent = matches.flatMap(match => {
    const player = match.info.participants.find(p => p.puuid === puuid);
    if (!player) return [];
    const durationMinutes = Math.max(match.info.gameDuration / 60, 1);
    wins += Number(player.win); kills += player.kills; deaths += player.deaths; assists += player.assists;
    cs += player.totalMinionsKilled + player.neutralMinionsKilled; vision += player.visionScore;
    gold += player.goldEarned; damage += player.totalDamageDealtToChampions; minutes += durationMinutes;
    damageTaken+=player.totalDamageTaken||0;objectiveDamage+=player.damageDealtToObjectives||0;turretDamage+=player.damageDealtToTurrets||0;
    wardsPlaced+=player.wardsPlaced||0;wardsKilled+=player.wardsKilled||0;controlWards+=player.detectorWardsPlaced||0;
    cc+=player.timeCCingOthers||0;deathTime+=player.totalTimeSpentDead||0;
    const current = championMap.get(player.championName) || { champion: player.championName, games: 0, wins: 0, kills: 0, deaths: 0, assists: 0 };
    current.games++; current.wins += Number(player.win); current.kills += player.kills; current.deaths += player.deaths; current.assists += player.assists;
    championMap.set(player.championName, current);
    const team=match.info.teams?.find(t=>t.teamId===player.teamId);
    const participantSummary=(participant:RiotMatch["info"]["participants"][number])=>({
      summonerName:participant.summonerName||participant.riotIdGameName||"",
      riotId:participant.riotIdGameName?`${participant.riotIdGameName}${participant.riotIdTagline?`#${participant.riotIdTagline}`:""}`:participant.summonerName||"",
      champion:participant.championName,position:participant.teamPosition||participant.individualPosition,
      kills:participant.kills,deaths:participant.deaths,assists:participant.assists,
      cs:participant.totalMinionsKilled+participant.neutralMinionsKilled,
      damage:participant.totalDamageDealtToChampions,gold:participant.goldEarned,vision:participant.visionScore,
      damageTaken:participant.totalDamageTaken||0,
      items:[participant.item0,participant.item1,participant.item2,participant.item3,participant.item4,participant.item5,participant.item6].filter(Boolean),
      summonerSpells:[participant.summoner1Id||0,participant.summoner2Id||0].filter(Boolean),
    });
    const allyTeam=match.info.participants.filter(participant=>participant.teamId===player.teamId).map(participantSummary);
    const enemyTeam=match.info.participants.filter(participant=>participant.teamId!==player.teamId).map(participantSummary);
    return [{
      matchId: match.metadata.matchId, queue: queueName(match.info.queueId,match.info.gameType), queueId: match.info.queueId, gameType:match.info.gameType,
      champion: player.championName, win: player.win, kills: player.kills, deaths: player.deaths, assists: player.assists,
      cs: player.totalMinionsKilled + player.neutralMinionsKilled, vision: player.visionScore,
      duration: match.info.gameDuration, playedAt: match.info.gameCreation,
      teamId:player.teamId,position:player.teamPosition||player.individualPosition,champLevel:player.champLevel,
      gold:player.goldEarned,damage:player.totalDamageDealtToChampions,damageTaken:player.totalDamageTaken||0,
      objectiveDamage:player.damageDealtToObjectives||0,turretDamage:player.damageDealtToTurrets||0,
      wardsPlaced:player.wardsPlaced||0,wardsKilled:player.wardsKilled||0,controlWards:player.detectorWardsPlaced||0,
      cc:player.timeCCingOthers||0,deathTime:player.totalTimeSpentDead||0,firstBlood:player.firstBloodKill||false,
      largestSpree:player.largestKillingSpree||0,objectivesStolen:player.objectivesStolen||0,
      multikills:{double:player.doubleKills||0,triple:player.tripleKills||0,quadra:player.quadraKills||0,penta:player.pentaKills||0},
      damageTypes:{physical:player.physicalDamageDealtToChampions||0,magic:player.magicDamageDealtToChampions||0,true:player.trueDamageDealtToChampions||0},
      summonerSpells:[player.summoner1Id||0,player.summoner2Id||0],
      items:[player.item0,player.item1,player.item2,player.item3,player.item4,player.item5,player.item6].filter(Boolean),
      perks:player.perks||null,
      objectives:team?.objectives||{},
      allyTeam,
      enemyTeam,
    }];
  });
  const games = recent.length;
  return {
    games, wins, losses: games - wins, winRate: games ? Math.round((wins / games) * 1000) / 10 : 0,
    kda: deaths ? Math.round(((kills + assists) / deaths) * 100) / 100 : kills + assists,
    csPerMin: minutes ? Math.round((cs / minutes) * 100) / 100 : 0,
    visionPerMin: minutes ? Math.round((vision / minutes) * 100) / 100 : 0,
    goldPerMin: minutes ? Math.round(gold / minutes) : 0,
    damagePerGame: games ? Math.round(damage / games) : 0,
    damageTakenPerGame:games?Math.round(damageTaken/games):0,
    objectiveDamagePerGame:games?Math.round(objectiveDamage/games):0,
    turretDamagePerGame:games?Math.round(turretDamage/games):0,
    wardsPlacedPerGame:games?Math.round(wardsPlaced/games*10)/10:0,
    wardsKilledPerGame:games?Math.round(wardsKilled/games*10)/10:0,
    controlWardsPerGame:games?Math.round(controlWards/games*10)/10:0,
    ccPerGame:games?Math.round(cc/games*10)/10:0,
    deathTimePerGame:games?Math.round(deathTime/games):0,
    champions: [...championMap.values()].map(c => ({
      ...c, losses: c.games - c.wins, winRate: Math.round((c.wins / c.games) * 1000) / 10,
      kda: c.deaths ? Math.round(((c.kills + c.assists) / c.deaths) * 100) / 100 : c.kills + c.assists,
    })).sort((a, b) => b.games - a.games),
    recent: recent.sort((a, b) => b.playedAt - a.playedAt),
  };
}

export async function POST(request: NextRequest) {
  const key = process.env.RIOT_API_KEY;
  if (!key) return NextResponse.json({ error: "RIOT_API_KEY is not configured on the server.", code: "NO_API_KEY" }, { status: 503 });
  try {
    const { riotId, region, force = false, backfillEndTime, backfillComplete = false } = await request.json();
    if (!riotId || !region || !riotId.includes("#")) {
      return NextResponse.json({ error: "Enter a Riot ID in GameName#TAG format." }, { status: 400 });
    }
    const [gameName, tagLine] = riotId.split("#");
    const platform = platformHosts[String(region).toUpperCase()];
    const regional = regionalHosts[String(region).toUpperCase()];
    if (!platform || !regional) return NextResponse.json({ error: "Unsupported Riot platform." }, { status: 400 });

    const account = await riotFetch(
      `https://${regional}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`,
      key,
    );
    const summoner = await riotFetch(
      `https://${platform}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(account.puuid)}`,
      key,
    );
    let ranked: any[] = [];
    try {
      ranked = await riotFetch(
        `https://${platform}.api.riotgames.com/lol/league/v4/entries/by-puuid/${encodeURIComponent(account.puuid)}`,
        key, 0, force,
      );
    } catch {
      if (summoner.id) ranked = await riotFetch(
        `https://${platform}.api.riotgames.com/lol/league/v4/entries/by-summoner/${encodeURIComponent(summoner.id)}`,
        key, 0, force,
      );
    }

    const matchListBase = `https://${regional}.api.riotgames.com/lol/match/v5/matches/by-puuid/${encodeURIComponent(account.puuid)}/ids`;
    const historyBatchSize = 10;
    const recentIdsPromise:Promise<string[]> = riotFetch(`${matchListBase}?start=0&count=5`, key, 0, force);
    const historyIdsPromise:Promise<string[]> = backfillComplete
      ? Promise.resolve([])
      : riotFetch(`${matchListBase}?start=0&count=${historyBatchSize}${backfillEndTime?`&endTime=${Math.floor(Number(backfillEndTime))}`:""}`, key, 0, force);
    const [recentIds, historyIds] = await Promise.all([recentIdsPromise,historyIdsPromise]);
    const ids = [...new Set([...recentIds, ...historyIds])];
    const matches: RiotMatch[] = [];
    for (const id of ids) {
      matches.push(await riotFetch(`https://${regional}.api.riotgames.com/lol/match/v5/matches/${encodeURIComponent(id)}`, key));
    }
    const summary = summarize(matches, account.puuid);
    const oldestHistoricalMatch=matches.filter(match=>historyIds.includes(match.metadata.matchId)).sort((a,b)=>a.info.gameCreation-b.info.gameCreation)[0];
    const historyComplete=Boolean(backfillComplete)||historyIds.length<historyBatchSize;
    const nextBackfillEndTime=oldestHistoricalMatch?Math.max(0,Math.floor(oldestHistoricalMatch.info.gameCreation/1000)-1):(backfillEndTime?Number(backfillEndTime):undefined);
    const rankByQueue = Object.fromEntries(ranked.map(entry => [entry.queueType, {
      tier: entry.tier, rank: entry.rank, leaguePoints: entry.leaguePoints,
      wins: entry.wins, losses: entry.losses,
      winRate: entry.wins + entry.losses ? Math.round((entry.wins / (entry.wins + entry.losses)) * 1000) / 10 : 0,
    }]));

    runtime.lastSuccessAt=Date.now();
    runtime.lastErrorAt=undefined;
    runtime.lastErrorStatus=undefined;
    return NextResponse.json({
      syncedAt: new Date().toISOString(),
      account: { puuid: account.puuid, gameName: account.gameName, tagLine: account.tagLine },
      summoner: { level: summoner.summonerLevel, profileIconId: summoner.profileIconId },
      ranks: {
        solo: rankByQueue.RANKED_SOLO_5x5 || null,
        flex: rankByQueue.RANKED_FLEX_SR || null,
      },
      summary,
      backfill:{endTime:nextBackfillEndTime,complete:historyComplete,batchSize:historyBatchSize,imported:historyIds.length},
      cache: {
        requestsCached: runtime.cache.size,
        syncPolicy: "rate-limited-incremental",
      },
    });
  } catch (error) {
    const status = (error as any)?.status || 500;
    runtime.lastErrorAt=Date.now();
    runtime.lastErrorStatus=status;
    const message = status === 401 || status === 403 ? "Riot API key is invalid or expired."
      : status === 404 ? "Riot account not found. Check the Riot ID, tag, and region."
      : status === 429 ? `Riot API rate limit reached. Sync paused${(error as any)?.retryAfter ? ` for ${(error as any).retryAfter} seconds` : ""}; try again after the cooldown.`
      : error instanceof Error ? error.message : "Riot sync failed.";
    return NextResponse.json({ error: message }, { status });
  }
}
