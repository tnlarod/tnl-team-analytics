"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowLeft, BarChart3, Bell, BrainCircuit, ChevronDown, CircleDot, Coins, Crosshair, Database, Download, Eye,
  DraftingCompass, Flame, Gamepad2, Hexagon, LayoutDashboard, Menu, Plus, RefreshCcw,
  Search, Settings, Shield, Sparkles, Swords, Target, Trash2, Trophy, Users, WandSparkles,
  X, Zap
} from "lucide-react";
import { I, P, S } from "./data";
import { classifyComposition, STYLE_META } from "./composition-archetypes";

type Page = "overview"|"champions"|"compositions"|"draft"|"synergy"|"identity"|"scouting"|"roster"|"player"|"match";
type Role = "TOP"|"JUNGLE"|"MID"|"BOT"|"SUPPORT"|"SUB";
type Rank = { tier:string; rank:string; leaguePoints:number; wins:number; losses:number; winRate:number } | null;
type PlayerStats = {
  syncedAt:string;
  summoner:{level:number;profileIconId:number};
  ranks:{solo:Rank;flex:Rank};
  summary:{
    games:number;wins:number;losses:number;winRate:number;kda:number;csPerMin:number;visionPerMin:number;goldPerMin:number;damagePerGame:number;
    damageTakenPerGame?:number;objectiveDamagePerGame?:number;turretDamagePerGame?:number;wardsPlacedPerGame?:number;wardsKilledPerGame?:number;controlWardsPerGame?:number;ccPerGame?:number;deathTimePerGame?:number;
    champions:Array<{champion:string;games:number;wins:number;losses:number;winRate:number;kda:number}>;
    recent:Array<{matchId:string;queue:string;queueId:number;champion:string;win:boolean;kills:number;deaths:number;assists:number;cs:number;vision:number;duration:number;playedAt:number;
      teamId?:number;position?:string;champLevel?:number;gold?:number;damage?:number;damageTaken?:number;objectiveDamage?:number;turretDamage?:number;
      wardsPlaced?:number;wardsKilled?:number;controlWards?:number;cc?:number;deathTime?:number;firstBlood?:boolean;largestSpree?:number;objectivesStolen?:number;
      multikills?:{double:number;triple:number;quadra:number;penta:number};damageTypes?:{physical:number;magic:number;true:number};
      summonerSpells?:number[];items?:number[];perks?:{styles:Array<{description:string;style:number;selections:Array<{perk:number;var1:number;var2:number;var3:number}>}>;statPerks:{defense:number;flex:number;offense:number}}|null;
      objectives?:Record<string,{first:boolean;kills:number}>;
    }>;
  };
};
type Player = { id:string; name:string; riotId:string; role:Role; region:string; champion:string; starter:boolean; stats?:PlayerStats };
type Staff = { id:string; name:string; title:string; access:"COACH"|"ANALYST" };
type Team = { name:string; region:string; league:string; players:Player[]; staff:Staff[] };
type Modal = "team"|"player"|"staff"|"search"|"notifications"|null;
type ChampionOption = { id:string; name:string; image:string };
type GameAsset = {id:number;name:string;description:string;image:string};
type GameData = {version:string;items:Record<string,GameAsset>;spells:Record<string,GameAsset>;runes:Record<string,GameAsset>};
type TeamMatch = {
  matchId:string; queue:string; playedAt:number; duration:number; win:boolean;
  lineup:Array<{player:Player;champion:string;kills:number;deaths:number;assists:number;cs:number;vision:number;gold:number;damage:number;damageTaken:number;objectiveDamage:number;turretDamage:number;wardsPlaced:number;wardsKilled:number;controlWards:number;cc:number;position:string;champLevel:number}>;
  kills:number;deaths:number;assists:number;cs:number;vision:number;gold:number;damage:number;damageTaken:number;objectiveDamage:number;turretDamage:number;
  objectives:Record<string,{first:boolean;kills:number}>;
};

const DEFAULT_TEAM: Team = { name:"My Team", region:"NA1", league:"", players:[], staff:[] };
const makeId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`;
const roles:Role[]=["TOP","JUNGLE","MID","BOT","SUPPORT","SUB"];
const ROLE_ORDER:Record<Role,number>={TOP:0,JUNGLE:1,MID:2,BOT:3,SUPPORT:4,SUB:5};
const sortByRole = <T extends {role:Role}>(players:T[]) => [...players].sort((a,b)=>ROLE_ORDER[a.role]-ROLE_ORDER[b.role]);
const roleLabel = (role:Role) => role==="BOT"?"BOT / ADC":role;
const gameRoleLabel = (position?:string) => ({
  UTILITY:"Support", SUPPORT:"Support", BOTTOM:"Bot / ADC", BOT:"Bot / ADC",
  MIDDLE:"Mid", MID:"Mid", JUNGLE:"Jungle", TOP:"Top",
}[String(position||"").toUpperCase()]||position||"Role unknown");
const fallbackChampions=["Aatrox","Ahri","Aphelios","Aurora","Azir","Ezreal","Gnar","Jinx","Kaisa","KSante","Nautilus","Orianna","Ornn","Rakan","Rell","Renekton","Sejuani","Thresh","Vi","Wukong"].map(id=>({id,name:id,image:I(id)}));
const playerAvatar = (player:Player) => P(player.stats?.summoner.profileIconId);
const rankEmblem = (rank:Rank) => rank
  ? `https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-shared-components/global/default/${rank.tier.toLowerCase()}.png`
  : "/brand/tnl-logo-white.png";
const mergePlayerStats = (previous:PlayerStats|undefined,next:PlayerStats):PlayerStats => {
  if(!previous)return next;
  const recent=[...next.summary.recent,...previous.summary.recent]
    .filter((match,index,array)=>array.findIndex(other=>other.matchId===match.matchId)===index)
    .sort((a,b)=>b.playedAt-a.playedAt)
    .slice(0,100);
  return {...next,summary:{...next.summary,recent}};
};

function getTeamMatches(team:Team):TeamMatch[] {
  const starters=sortByRole(team.players.filter(player=>player.starter));
  if(starters.length!==5||starters.some(player=>!player.stats))return [];
  const sharedIds=starters.reduce<string[]>((shared,player,index)=>{
    const ids=player.stats?.summary.recent.map(match=>match.matchId)||[];
    return index===0?ids:shared.filter(id=>ids.includes(id));
  },[]);
  return sharedIds.flatMap(matchId=>{
    const records=starters.map(player=>({player,match:player.stats?.summary.recent.find(match=>match.matchId===matchId)}));
    if(records.some(record=>!record.match))return [];
    const lineup=records.map(record=>({
      player:record.player,champion:record.match!.champion,kills:record.match!.kills,deaths:record.match!.deaths,
      assists:record.match!.assists,cs:record.match!.cs,vision:record.match!.vision,gold:record.match!.gold||0,
      damage:record.match!.damage||0,damageTaken:record.match!.damageTaken||0,objectiveDamage:record.match!.objectiveDamage||0,
      turretDamage:record.match!.turretDamage||0,wardsPlaced:record.match!.wardsPlaced||0,wardsKilled:record.match!.wardsKilled||0,
      controlWards:record.match!.controlWards||0,cc:record.match!.cc||0,position:record.match!.position||record.player.role,
      champLevel:record.match!.champLevel||0,
    }));
    const first=records[0].match!;
    return [{
      matchId,queue:first.queue,playedAt:first.playedAt,duration:first.duration,win:first.win,lineup,
      kills:lineup.reduce((sum,p)=>sum+p.kills,0),deaths:lineup.reduce((sum,p)=>sum+p.deaths,0),
      assists:lineup.reduce((sum,p)=>sum+p.assists,0),cs:lineup.reduce((sum,p)=>sum+p.cs,0),
      vision:lineup.reduce((sum,p)=>sum+p.vision,0),gold:lineup.reduce((sum,p)=>sum+p.gold,0),
      damage:lineup.reduce((sum,p)=>sum+p.damage,0),damageTaken:lineup.reduce((sum,p)=>sum+p.damageTaken,0),
      objectiveDamage:lineup.reduce((sum,p)=>sum+p.objectiveDamage,0),turretDamage:lineup.reduce((sum,p)=>sum+p.turretDamage,0),
      objectives:first.objectives||{},
    }];
  }).sort((a,b)=>b.playedAt-a.playedAt);
}
const nav: {label:string; page:Page; icon:any}[] = [
  {label:"Overview",page:"overview",icon:LayoutDashboard},{label:"Champion Analytics",page:"champions",icon:Flame},
  {label:"Compositions",page:"compositions",icon:Hexagon},{label:"Draft Assistant",page:"draft",icon:DraftingCompass},
  {label:"Player Synergy",page:"synergy",icon:Users},{label:"Team Identity",page:"identity",icon:BrainCircuit},
  {label:"Scouting",page:"scouting",icon:Crosshair},{label:"Team & Roster",page:"roster",icon:Shield},
];

function EmptyState({icon:Icon,title,copy,action}:{icon:any;title:string;copy:string;action?:React.ReactNode}) {
  return <div className="empty-state"><div className="empty-icon"><Icon/></div><h3>{title}</h3><p>{copy}</p>{action}</div>;
}

function ModalShell({title,onClose,children}:{title:string;onClose:()=>void;children:React.ReactNode}) {
  return <div className="modal-layer"><button className="modal-backdrop" aria-label="Close dialog" onClick={onClose}/><section className="modal-card" role="dialog" aria-modal="true" aria-label={title}><div className="modal-head"><div><div className="eyebrow">TNL Performance Lab</div><h2>{title}</h2></div><button className="icon-btn" aria-label="Close dialog" onClick={onClose}><X/></button></div>{children}</section></div>;
}

function Head({eyebrow,title,desc,action}:{eyebrow:string;title:string;desc:string;action?:React.ReactNode}) {
  return <div className="page-head"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="subtext">{desc}</p></div>{action}</div>;
}

function Shell({page,setPage,team,setModal,selectedPlayer,syncing,lastAutoSync,children}:{page:Page;setPage:(p:Page)=>void;team:Team;setModal:(m:Modal)=>void;selectedPlayer:Player|null;syncing:boolean;lastAutoSync:string|null;children:React.ReactNode}) {
  const [mobileOpen,setMobileOpen]=useState(false);
  const navigate=(next:Page)=>{setPage(next);setMobileOpen(false)};
  const starters=team.players.filter(p=>p.starter).length;
  return <div className="app">
    {mobileOpen&&<button className="nav-backdrop" aria-label="Close navigation" onClick={()=>setMobileOpen(false)}/>}
    <aside className={`sidebar ${mobileOpen?"mobile-open":""}`}>
      <div className="brand"><img className="brand-logo" src="/brand/tnl-logo-white.png" alt="TNL"/><div><div className="brand-name">TNL ANALYTICS</div><div className="brand-sub">PERFORMANCE LAB</div></div></div>
      <button className="team-switcher" onClick={()=>setModal("team")}><img className="team-logo-img" src="/brand/tnl-avatar.png" alt="Team"/><div style={{flex:1,textAlign:"left"}}><strong>{team.name}</strong><span>{team.region}{team.league?` • ${team.league}`:""}</span></div><ChevronDown size={13}/></button>
      <div className="nav-label">PERFORMANCE SYSTEM</div>
      <nav className="nav">{nav.map(n=><button key={n.page} className={page===n.page?"active":""} onClick={()=>navigate(n.page)}><n.icon/>{n.label}</button>)}</nav>
      <div className="sidebar-bottom"><div className="nav"><button onClick={()=>setModal("team")}><Settings/>Settings</button></div>
        <div className="sync-card"><div className="sync-row"><span className={starters===5?"pulse":"pulse inactive"}/>{starters}/5 starters selected</div>{team.players.length} roster member{team.players.length===1?"":"s"} saved locally<div className="auto-sync-note"><RefreshCcw className={syncing?"spin":""}/>{syncing?"Syncing Riot data":"Auto sync every 15 min"}</div></div>
      </div>
    </aside>
    <main className="main">
      <header className="topbar"><div style={{display:"flex",alignItems:"center",gap:12}}><button className="icon-btn mobile-menu" aria-label="Open navigation" onClick={()=>setMobileOpen(true)}><Menu/></button><div className="breadcrumbs">{team.name.toUpperCase()} <strong>/ {page==="player"?(selectedPlayer?.name||"Player Profile"):page==="match"?"Match Detail":nav.find(n=>n.page===page)?.label}</strong></div></div><div className="top-actions"><div className={`local-status ${syncing?"syncing":""}`} title={lastAutoSync?`Last automatic sync: ${new Date(lastAutoSync).toLocaleString()}`:"Automatic sync checks every 15 minutes"}><span/>{syncing?"SYNCING RIOT":"AUTO SYNC ON"}</div><button className="icon-btn" aria-label="Search" onClick={()=>setModal("search")}><Search/></button><button className="icon-btn" aria-label="Notifications" onClick={()=>setModal("notifications")}><Bell/></button><div className="avatar">TNL</div></div></header>
      <div className="content">{children}</div>
    </main>
  </div>;
}

function Overview({team,go,onPlayer,onMatch,onSyncTeam,syncing}:{team:Team;go:(p:Page)=>void;onPlayer:(p:Player)=>void;onMatch:(m:TeamMatch)=>void;onSyncTeam:()=>Promise<void>;syncing:boolean}) {
  const starters=sortByRole(team.players.filter(p=>p.starter));
  const ready=starters.length===5;
  const syncedPlayers=team.players.filter(p=>p.stats);
  const uniqueMatches=new Map<string,NonNullable<Player["stats"]>["summary"]["recent"][number]>();
  syncedPlayers.forEach(player=>player.stats?.summary.recent.forEach(match=>uniqueMatches.set(match.matchId,match)));
  const teamMatchRecords=getTeamMatches(team);
  const rankedFivesMatches=teamMatchRecords.filter(match=>match.queue==="Ranked Fives");
  const teamWins=teamMatchRecords.filter(match=>match.win).length;
  const teamWinRate=teamMatchRecords.length?Math.round(teamWins/teamMatchRecords.length*1000)/10:null;
  const averageDuration=teamMatchRecords.length?Math.round(teamMatchRecords.reduce((sum,match)=>sum+match.duration,0)/teamMatchRecords.length):null;
  const durationText=averageDuration?`${Math.floor(averageDuration/60)}:${String(averageDuration%60).padStart(2,"0")}`:"—";
  const averageKda=syncedPlayers.length?Math.round(syncedPlayers.reduce((sum,p)=>sum+(p.stats?.summary.kda||0),0)/syncedPlayers.length*100)/100:null;
  const latestSync=syncedPlayers.map(p=>p.stats?.syncedAt).filter(Boolean).sort().at(-1);
  return <>
    <Head eyebrow={`${team.name} • ${team.region}`} title="Performance Command" desc={syncedPlayers.length?`${syncedPlayers.length} roster profiles synced${latestSync?` • Last update ${new Date(latestSync).toLocaleString()}`:""}`:"Add players and sync Riot data to populate the dashboard."}
      action={<><button className="button" disabled={syncing||team.players.length===0} onClick={onSyncTeam}><RefreshCcw className={syncing?"spin":""}/>{syncing?"Syncing roster…":"Sync Riot data"}</button> <button className="button primary" onClick={()=>go("draft")}><WandSparkles/>Open Draft Room</button></>}/>
    <section className="command-hero"><div className="command-hero-copy"><div className="hero-kicker"><span/> TEAM STATUS: {ready?"STARTING FIVE READY":"SETUP IN PROGRESS"}</div><h2>BUILD THE ROSTER.<br/><em>OWN THE DATA.</em></h2><p>{ready?"Your starting five is configured. You can now test the draft room with your actual players.":"Add your players and select exactly five starters to unlock the team workflow."}</p><div className="hero-meta"><span>ROSTER<strong>{team.players.length} PLAYERS</strong></span><span>STARTERS<strong>{starters.length} / 5</strong></span><span>REGION<strong>{team.region}</strong></span></div></div><div className="hero-score"><span>SETUP STATUS</span><strong>{ready?"READY":"INCOMPLETE"}</strong><small>LOCAL DATA</small></div></section>
    <div className="kpi-grid">{[
      ["Shared Team Games",String(teamMatchRecords.length),teamMatchRecords.length?"Found across all five starters":"Select and sync five starters",Gamepad2],
      ["Team Win Rate",teamWinRate===null?"—":`${teamWinRate}%`,teamMatchRecords.length?`${teamWins} wins • ${teamMatchRecords.length-teamWins} losses`:"No shared matches in current sample",Trophy],
      ["Avg. Game Length",durationText,teamMatchRecords.length?"Shared team games":"No shared matches",Activity],
      ["Ranked Fives",String(rankedFivesMatches.length),rankedFivesMatches.length?"All five selected starters confirmed":"No shared Ranked Fives imported yet",Zap],
      ["Avg. Player KDA",averageKda===null?"—":String(averageKda),syncedPlayers.length?"Recent ranked sample":"No synced profiles",Target],
    ].map(([label,value,note,Icon]:any)=><div className="kpi" key={label}><div className="kpi-top">{label}<Icon/></div><div className="kpi-value">{value}</div><div className="delta"><span>{note}</span></div></div>)}</div>
    <div className="grid-2"><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Starting Roster Matches</h2><div className="panel-note">Scrollable five-player history • click a match for the full game breakdown</div></div></div>{teamMatchRecords.length?<div className="team-match-list scroll-window">{teamMatchRecords.map(match=><article className={`team-match-card ${match.win?"match-win":"match-loss"}`} key={match.matchId} onClick={()=>onMatch(match)}><div className="team-match-summary"><span className="match-result">{match.win?"WIN":"LOSS"}</span><div><strong>{match.queue}</strong><small>{new Date(match.playedAt).toLocaleString()} • {Math.floor(match.duration/60)}:{String(match.duration%60).padStart(2,"0")}</small></div><div className="team-score"><span>TEAM KDA</span><strong>{match.kills} / {match.deaths} / {match.assists}</strong></div></div><div className="team-lineup">{match.lineup.map(slot=><button key={slot.player.id} onClick={event=>{event.stopPropagation();onPlayer(slot.player)}}><img src={I(slot.champion)} alt=""/><div><strong>{slot.player.name}</strong><span>{slot.champion} • {slot.kills}/{slot.deaths}/{slot.assists}</span></div></button>)}</div></article>)}</div>:<EmptyState icon={Activity} title={ready?"No shared starting-roster matches found":"Starting five required"} copy={ready?"Sync all five starters. The app compares each player’s recent Match-V5 history and only displays games shared by the entire selected lineup.":"Select exactly five starters so the app can compare their imported match histories."}/>}</section>
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Starting Five</h2><div className="panel-note">Top • Jungle • Mid • Bot / ADC • Support</div></div><button className="button" onClick={()=>go("roster")}>Manage</button></div>{starters.length?starters.map(p=><button className="starter-row" key={p.id} onClick={()=>onPlayer(p)}><img className="person-avatar" src={playerAvatar(p)} alt=""/><div><strong>{p.name}</strong><span>{roleLabel(p.role)} • {p.riotId}</span></div><ChevronDown/></button>):<EmptyState icon={Users} title="No starters selected" copy="Open Team & Roster to add your players and choose the starting five."/>}</section></div>
  </>;
}

function AnalyticsEmpty({type,go}:{type:"champion"|"composition"|"synergy"|"identity";go:(p:Page)=>void}) {
  const map={
    champion:["Champion Analytics",Flame,"Champion pick, ban, matchup, and win-rate data requires imported team matches."],
    composition:["Composition Analytics",Hexagon,"Composition archetypes will be generated from your real drafts after matches are imported."],
    synergy:["Player Synergy",Users,"Role-pair synergy metrics need games played by your selected starting five."],
    identity:["Team Identity",BrainCircuit,"Your team identity report will be generated from real performance and draft patterns."]
  } as const;
  const [title,Icon,copy]=map[type];
  return <><Head eyebrow="Awaiting Match Data" title={title} desc="No demo statistics are shown in this workspace."/><section className="panel panel-pad"><EmptyState icon={Icon} title="Nothing to analyze yet" copy={copy} action={<button className="button primary" onClick={()=>go("roster")}><Users/>Configure roster</button>}/></section></>;
}

function TeamChampionAnalytics({team,go}:{team:Team;go:(p:Page)=>void}) {
  const matches=getTeamMatches(team);
  const stats=new Map<string,{champion:string;player:string;role:Role;games:number;wins:number;kills:number;deaths:number;assists:number}>();
  matches.forEach(match=>match.lineup.forEach(slot=>{
    const key=`${slot.player.id}:${slot.champion}`;
    const current=stats.get(key)||{champion:slot.champion,player:slot.player.name,role:slot.player.role,games:0,wins:0,kills:0,deaths:0,assists:0};
    current.games++;current.wins+=Number(match.win);current.kills+=slot.kills;current.deaths+=slot.deaths;current.assists+=slot.assists;stats.set(key,current);
  }));
  const rows=[...stats.values()].sort((a,b)=>b.games-a.games||b.wins-a.wins);
  const bestRated=[...rows].sort((a,b)=>((b.wins+1)/(b.games+2))-((a.wins+1)/(a.games+2))||b.games-a.games)[0];
  const uniqueChampions=new Set(rows.map(row=>row.champion)).size;
  return <><Head eyebrow="Selected Starting Five" title="Champion Analytics" desc="Readable champion reports generated only from matches shared by the current five-player roster."/>
    {!matches.length?<section className="panel panel-pad"><EmptyState icon={Flame} title="No shared roster matches available" copy="Your roster is configured. Sync every selected starter so the app can find common match IDs and build team champion analytics." action={<button className="button primary" onClick={()=>go("overview")}><RefreshCcw/>Go to team sync</button>}/></section>:
    <div className="champion-analytics-layout"><section className="champion-analytics-hero" style={{backgroundImage:`linear-gradient(90deg,#151517 0%,rgba(21,21,23,.86) 46%,rgba(21,21,23,.2)),url(${S(bestRated?.champion||"Aatrox")})`}}><div><div className="eyebrow">HIGHEST CONFIDENCE PICK</div><h2>{bestRated?.champion}</h2><p>{bestRated?.player} • {roleLabel(bestRated?.role||"TOP")}</p><div className="hero-champion-metrics"><span>WIN RATE<strong>{Math.round((bestRated?.wins||0)/(bestRated?.games||1)*1000)/10}%</strong></span><span>GAMES<strong>{bestRated?.games}</strong></span><span>KDA<strong>{bestRated?.deaths?Math.round(((bestRated?.kills||0)+(bestRated?.assists||0))/(bestRated?.deaths||1)*100)/100:(bestRated?.kills||0)+(bestRated?.assists||0)}</strong></span></div></div></section><div className="champion-summary-strip">{[["Shared Games",matches.length,Gamepad2],["Unique Picks",uniqueChampions,Hexagon],["Total Draft Picks",matches.length*5,Target],["Most Played",rows[0]?.champion||"—",Flame]].map(([label,value,Icon]:any)=><div key={label}><Icon/><span>{label}</span><strong>{value}</strong></div>)}</div><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Champion Performance Reports</h2><div className="panel-note">Large cards show player ownership, sample, results, and fighting output</div></div></div><div className="champion-performance-grid">{rows.map(row=>{const winRate=Math.round(row.wins/row.games*1000)/10;const kda=row.deaths?Math.round((row.kills+row.assists)/row.deaths*100)/100:row.kills+row.assists;return <article key={`${row.player}-${row.champion}`}><img className="champion-card-splash" src={S(row.champion)} alt=""/><div className="champion-card-shade"/><div className="champion-card-content"><div className="champion-card-owner"><img src={I(row.champion)} alt=""/><span>{roleLabel(row.role)}</span></div><h3>{row.champion}</h3><p>{row.player}</p><div>{[["Games",row.games],["Win Rate",`${winRate}%`],["KDA",kda],["Avg Kills",Math.round(row.kills/row.games*10)/10],["Avg Assists",Math.round(row.assists/row.games*10)/10]].map(([label,value])=><span key={label as string}>{label}<strong>{value}</strong></span>)}</div></div></article>})}</div></section></div>}
  </>;
}

function TeamCompositionAnalytics({team,go}:{team:Team;go:(p:Page)=>void}) {
  const matches=getTeamMatches(team);
  type SynergySample={champions:string[];roles:Role[];games:number;wins:number;kills:number;deaths:number;assists:number;damage:number};
  const synergyMap=new Map<string,SynergySample>();
  const rolePicks=new Map<string,{role:Role;champion:string;games:number;wins:number;kills:number;deaths:number;assists:number}>();
  matches.forEach(match=>{
    match.lineup.forEach((slot,index)=>{
      const pickKey=`${slot.player.role}:${slot.champion}`;const pick=rolePicks.get(pickKey)||{role:slot.player.role,champion:slot.champion,games:0,wins:0,kills:0,deaths:0,assists:0};
      pick.games++;pick.wins+=Number(match.win);pick.kills+=slot.kills;pick.deaths+=slot.deaths;pick.assists+=slot.assists;rolePicks.set(pickKey,pick);
      const addGroup=(slots:typeof match.lineup)=>{const groupKey=slots.map(s=>`${s.player.role}:${s.champion}`).join("|");const group=synergyMap.get(groupKey)||{champions:slots.map(s=>s.champion),roles:slots.map(s=>s.player.role),games:0,wins:0,kills:0,deaths:0,assists:0,damage:0};group.games++;group.wins+=Number(match.win);group.kills+=slots.reduce((sum,s)=>sum+s.kills,0);group.deaths+=slots.reduce((sum,s)=>sum+s.deaths,0);group.assists+=slots.reduce((sum,s)=>sum+s.assists,0);group.damage+=slots.reduce((sum,s)=>sum+s.damage,0);synergyMap.set(groupKey,group)};
      for(let j=index+1;j<match.lineup.length;j++){addGroup([slot,match.lineup[j]]);for(let k=j+1;k<match.lineup.length;k++)addGroup([slot,match.lineup[j],match.lineup[k]]);}
    });
  });
  const synergies=[...synergyMap.values()].map(group=>{const winRate=Math.round(group.wins/group.games*1000)/10;const kda=group.deaths?Math.round((group.kills+group.assists)/group.deaths*100)/100:group.kills+group.assists;const assistsPerGame=Math.round(group.assists/group.games*10)/10;const damagePerGame=Math.round(group.damage/group.games);const adjustedWin=(group.wins+1.5)/(group.games+3);const assistTarget=group.champions.length===2?16:24;const score=Math.round((adjustedWin*.55+Math.min(kda/5,1)*.2+Math.min(assistsPerGame/assistTarget,1)*.15+Math.min(group.games/5,1)*.1)*1000)/10;return{...group,winRate,kda,assistsPerGame,damagePerGame,adjustedWin:Math.round(adjustedWin*1000)/10,score}}).sort((a,b)=>b.score-a.score||b.games-a.games||b.kda-a.kda);
  const classifiedMatches=matches.map(match=>({match,style:classifyComposition(match.lineup.map(slot=>slot.champion))}));
  const styleMap=new Map<string,{style:ReturnType<typeof classifyComposition>;games:number;wins:number;kills:number;deaths:number;examples:string[][]}>();
  classifiedMatches.forEach(({match,style})=>{const current=styleMap.get(style.key)||{style,games:0,wins:0,kills:0,deaths:0,examples:[]};current.games++;current.wins+=Number(match.win);current.kills+=match.kills;current.deaths+=match.deaths;current.examples.push(match.lineup.map(slot=>slot.champion));styleMap.set(style.key,current)});
  const styleRows=[...styleMap.values()].map(row=>({...row,winRate:Math.round(row.wins/row.games*1000)/10,kda:row.deaths?Math.round(row.kills/row.deaths*100)/100:row.kills})).sort((a,b)=>b.winRate-a.winRate||b.games-a.games);
  const bestStyle=styleRows[0];
  const bestSynergy=synergies[0];
  const bestByRole=(role:Role)=>[...rolePicks.values()].filter(p=>p.role===role).sort((a,b)=>((b.wins+1)/(b.games+2))-((a.wins+1)/(a.games+2))||b.games-a.games)[0];
  const recommended=(["TOP","JUNGLE","MID","BOT","SUPPORT"] as Role[]).map(role=>{const groupIndex=bestSynergy?.roles.indexOf(role)??-1;return groupIndex>=0?bestSynergy.champions[groupIndex]:bestByRole(role)?.champion}).filter(Boolean) as string[];
  const knownMechanics:Record<string,string>={"Nocturne|Orianna":"Nocturne can carry Orianna's ball into the back line during Paranoia, giving Shockwave a reliable delivery path.","Ashe|Braum":"Ashe's repeated slows make it easier for Braum to connect and stack Concussive Blows, while both champions supply long-range pick tools.","Orianna|Wukong":"Wukong's dive and knock-up create a natural ball-delivery window for Orianna's Shockwave.","Orianna|Vi":"Vi's point-and-click back-line access gives Orianna a dependable Shockwave delivery target.","Diana|Yasuo":"Diana's pull and knock-up can enable Yasuo's Last Breath while grouping targets for follow-up damage.","Malphite|Yasuo":"Malphite's reliable multi-target knock-up directly enables Yasuo's Last Breath.","Amumu|MissFortune":"Amumu can lock multiple enemies in place for Miss Fortune's Bullet Time channel.","JarvanIV|MissFortune":"Jarvan's Cataclysm can contain targets inside Miss Fortune's Bullet Time."};
  const tactical=(group:typeof synergies[number])=>{const known=Object.entries(knownMechanics).find(([key])=>key.split("|").every(champion=>group.champions.includes(champion)));if(known)return known[1];const roles=group.roles;if(roles.includes("JUNGLE")&&roles.includes("MID"))return "This mid-jungle core can coordinate wave pressure with river access, creating the first move toward picks and neutral objectives.";if(roles.includes("BOT")&&roles.includes("SUPPORT"))return "This bot-lane pairing shares lane timing, trading patterns, and objective setup; its value should be judged through assists, deaths, and repeatable conversion.";if(roles.includes("TOP")&&roles.includes("JUNGLE")&&roles.includes("MID"))return "This three-champion top-side cluster can create cross-map pressure and arrive first to Herald, Baron, and upper-river fights.";if(roles.includes("JUNGLE")&&roles.includes("BOT")&&roles.includes("SUPPORT"))return "This trio concentrates setup around bot-side dives, dragon control, and layered engage around the marksman.";return "The current recommendation comes from your observed results and coordination metrics. More repeated games will reveal the exact tactical pattern with greater confidence."};
  const explain=(group:typeof synergies[number])=>{const losses=group.games-group.wins;return `${group.wins}W–${losses}L, ${group.kda} combined KDA, ${group.assistsPerGame} assists per game, and ${group.damagePerGame.toLocaleString()} champion damage per game.`};
  return <><Head eyebrow="Five-Stack Draft Intelligence" title="Composition Analytics" desc="Ranked recommendations use your own shared games, confidence-adjusted win rate, pair KDA, damage, and repeatability."/>
    {!matches.length?<section className="panel panel-pad"><EmptyState icon={Hexagon} title="No shared compositions yet" copy="Sync the selected starting five to build composition history from games shared by all five Riot accounts." action={<button className="button primary" onClick={()=>go("overview")}><RefreshCcw/>Go to team sync</button>}/></section>:
    <div className="composition-intelligence"><section className="composition-recommendation"><div><div className="eyebrow">RECOMMENDED NEXT DRAFT</div><h2>Build around your strongest evidence.</h2><p>{bestSynergy?`${tactical(bestSynergy)} ${explain(bestSynergy)}`:"More shared games will improve this recommendation."}</p><div className="recommended-lineup">{recommended.map((champion,index)=><div key={`${champion}-${index}`}><img src={I(champion)} alt=""/><span>{roleLabel(((["TOP","JUNGLE","MID","BOT","SUPPORT"] as Role[])[index]))}</span><strong>{champion}</strong></div>)}</div></div>{bestSynergy&&<div className="recommendation-score"><span>SYNERGY SCORE</span><strong>{bestSynergy.score}</strong><small>{bestSynergy.champions.length}-champion core • {bestSynergy.games}G</small></div>}</section><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Champion Synergy Rankings</h2><div className="panel-note">Pairs and triplets • click any row for the complete evidence</div></div><span className="score-formula">55% results · 20% KDA · 15% assists · 10% sample</span></div><div className="champion-synergy-list scroll-synergies">{synergies.map((group,index)=><details className="synergy-detail" key={group.roles.map((role,i)=>`${role}-${group.champions[i]}`).join("-")}><summary><span className="synergy-rank">{String(index+1).padStart(2,"0")}</span><div className="synergy-champions">{group.champions.map(champion=><img src={I(champion)} alt="" key={champion}/>)}</div><div className="synergy-title"><span>{group.champions.length}-CHAMPION SYNERGY</span><strong>{group.champions.join(" + ")}</strong><small>{group.roles.map(roleLabel).join(" • ")}</small></div><div className="synergy-evidence"><strong>{group.score}</strong><span>SYNERGY SCORE</span><b>{group.kda} KDA • {group.games}G</b></div><ChevronDown/></summary><div className="synergy-breakdown"><div className="synergy-why"><span>WHY IT WORKS</span><strong>{tactical(group)}</strong><p>{explain(group)}</p>{group.games<3&&<small>Low-confidence sample: play this core at least three times before treating it as a draft staple.</small>}</div><div className="synergy-metrics">{[["Adjusted Win",`${group.adjustedWin}%`],["Observed Record",`${group.wins}W / ${group.games-group.wins}L`],["Combined KDA",group.kda],["Assists / Game",group.assistsPerGame],["Damage / Game",group.damagePerGame.toLocaleString()],["Sample",`${group.games} games`]].map(([label,value])=><div key={label as string}><span>{label}</span><strong>{value}</strong></div>)}</div></div></details>)}</div></section><details className="panel composition-history" open><summary>Full composition history <span>{matches.length} shared games</span><ChevronDown/></summary><div className="composition-list scroll-compositions">{matches.map((match,index)=><article className={match.win?"history-win":"history-loss"} key={match.matchId}><span className="history-number">{String(index+1).padStart(2,"0")}</span><span className="match-result">{match.win?"WIN":"LOSS"}</span><div className="composition-icons">{match.lineup.map(slot=><img src={I(slot.champion)} title={`${slot.player.name} — ${slot.champion}`} alt="" key={slot.player.id}/>)}</div><div><strong>{match.lineup.map(slot=>slot.champion).join(" • ")}</strong><span>{new Date(match.playedAt).toLocaleDateString()} • {match.queue} • {Math.floor(match.duration/60)}:{String(match.duration%60).padStart(2,"0")}</span></div><div className="composition-kda"><span>TEAM KDA</span><strong>{match.kills} / {match.deaths} / {match.assists}</strong></div></article>)}</div></details></div>}
    {matches.length>0&&<section className="panel panel-pad composition-style-section"><div className="panel-head"><div><h2 className="panel-title">Team Composition Identity</h2><div className="panel-note">Every shared draft classified by champion tools, then measured by your actual results</div></div>{bestStyle&&<div className="best-style-badge"><span>BEST PERFORMING STYLE</span><strong>{bestStyle.style.label}</strong></div>}</div><div className="style-performance-grid">{styleRows.map((row,index)=><details className="style-card" key={row.style.key} open={index===0}><summary><div className={`style-emblem style-${row.style.primary.toLowerCase().replace(/[^a-z]+/g,"-")}`}><span>{STYLE_META[row.style.primary].short}</span></div><div className="style-card-title"><span>{row.style.secondary?"HYBRID COMPOSITION":"PRIMARY ARCHETYPE"}</span><strong>{row.style.label}</strong><small>{row.games} game{row.games===1?"":"s"} • {row.wins}W / {row.games-row.wins}L</small></div><div className="style-winrate"><strong>{row.winRate}%</strong><span>WIN RATE</span></div><ChevronDown/></summary><div className="style-card-detail"><p>{row.style.description}</p><div className="style-score-bars">{Object.entries(row.style.scores).sort((a,b)=>b[1]-a[1]).map(([style,score])=><div key={style}><span>{style}</span><div><i style={{width:`${Math.min(score/16*100,100)}%`}}/></div><strong>{score}</strong></div>)}</div><div className="style-examples"><span>RECENT EXAMPLES</span>{row.examples.slice(0,3).map((example,i)=><div key={`${row.style.key}-${i}`}>{example.map(champion=><img src={I(champion)} title={champion} alt="" key={champion}/>)}</div>)}</div></div></details>)}</div></section>}
  </>;
}

function TeamSynergy({team,go}:{team:Team;go:(p:Page)=>void}) {
  const matches=getTeamMatches(team);
  const starters=sortByRole(team.players.filter(p=>p.starter));
  type DuoRecord={match:TeamMatch;one:TeamMatch["lineup"][number];two:TeamMatch["lineup"][number];style:ReturnType<typeof classifyComposition>};
  const summarizeDuo=(records:DuoRecord[])=>{const games=Math.max(records.length,1);const totals=records.reduce((sum,row)=>{const teamVision=Math.max(row.match.vision,1),teamDamage=Math.max(row.match.damage,1),teamKills=Math.max(row.match.kills,1);return{wins:sum.wins+Number(row.match.win),kills:sum.kills+row.one.kills+row.two.kills,deaths:sum.deaths+row.one.deaths+row.two.deaths,assists:sum.assists+row.one.assists+row.two.assists,damage:sum.damage+row.one.damage+row.two.damage,vision:sum.vision+row.one.vision+row.two.vision,kp:sum.kp+Math.min(((row.one.kills+row.one.assists+row.two.kills+row.two.assists)/(teamKills*2))*100,100),damageShare:sum.damageShare+(row.one.damage+row.two.damage)/teamDamage*100,visionShare:sum.visionShare+(row.one.vision+row.two.vision)/teamVision*100}}, {wins:0,kills:0,deaths:0,assists:0,damage:0,vision:0,kp:0,damageShare:0,visionShare:0});const kda=totals.deaths?Math.round((totals.kills+totals.assists)/totals.deaths*100)/100:totals.kills+totals.assists;const kp=Math.round(totals.kp/games*10)/10,damageShare=Math.round(totals.damageShare/games*10)/10,visionShare=Math.round(totals.visionShare/games*10)/10;const adjustedWin=(totals.wins+1.5)/(records.length+3);const impactShare=damageShare*.62+visionShare*.38;const score=Math.round((adjustedWin*.35+kp/100*.25+Math.min(impactShare/45,1)*.2+Math.min(kda/5,1)*.15+Math.min(records.length/5,1)*.05)*1000)/10;return{games:records.length,wins:totals.wins,losses:records.length-totals.wins,kda,kp,damageShare,visionShare,score,killsPerGame:Math.round(totals.kills/games*10)/10,deathsPerGame:Math.round(totals.deaths/games*10)/10,assistsPerGame:Math.round(totals.assists/games*10)/10,damagePerGame:Math.round(totals.damage/games),visionPerGame:Math.round(totals.vision/games*10)/10}};
  const duos=[] as Array<{one:Player;two:Player;overall:ReturnType<typeof summarizeDuo>;styles:Array<{label:string;stats:ReturnType<typeof summarizeDuo>;examples:Array<[string,string]>}>}>;
  for(let i=0;i<starters.length;i++)for(let j=i+1;j<starters.length;j++){const one=starters[i],two=starters[j];const records=matches.flatMap(match=>{const p1=match.lineup.find(slot=>slot.player.id===one.id),p2=match.lineup.find(slot=>slot.player.id===two.id);return p1&&p2?[{match,one:p1,two:p2,style:classifyComposition(match.lineup.map(slot=>slot.champion))}]:[]});const styleGroups=new Map<string,DuoRecord[]>();records.forEach(record=>styleGroups.set(record.style.label,[...(styleGroups.get(record.style.label)||[]),record]));const styles=[...styleGroups.entries()].map(([label,rows])=>({label,stats:summarizeDuo(rows),examples:rows.slice(0,3).map(row=>[row.one.champion,row.two.champion] as [string,string])})).sort((a,b)=>b.stats.score-a.stats.score);duos.push({one,two,overall:summarizeDuo(records),styles})}
  duos.sort((a,b)=>b.overall.score-a.overall.score);
  const topDuo=duos[0];
  const explainDuo=(duo:typeof duos[number])=>{const best=duo.styles[0];const styleText=best?`${best.label} is their strongest environment at ${best.stats.score} Synergy Score`:"More games are needed to identify their best composition style";const coordination=duo.overall.kp>=65?`They participate in ${duo.overall.kp}% of team takedown opportunities together, a strong coordination signal.`:`Their shared takedown participation is ${duo.overall.kp}%, leaving room for more synchronized movement.`;const stability=duo.overall.deathsPerGame<=6?`They average only ${duo.overall.deathsPerGame} combined deaths, giving the team a stable two-player core.`:`Their ${duo.overall.deathsPerGame} combined deaths per game are the clearest review point.`;return `${styleText}. ${coordination} ${stability}`};
  return <><Head eyebrow="Selected Starting Five" title="Player Synergy" desc="Every starter pairing is scored overall and inside the composition styles your team actually plays."/>
    {!matches.length?<section className="panel panel-pad"><EmptyState icon={Users} title="No shared synergy sample yet" copy="Your starting five is selected. Sync all five accounts to calculate role-pair results from their common games." action={<button className="button primary" onClick={()=>go("overview")}><RefreshCcw/>Go to team sync</button>}/></section>:
    <div className="player-synergy-dashboard"><section className="player-synergy-hero"><div><div className="eyebrow">HIGHEST-RATED PLAYER CONNECTION</div><div className="hero-duo-portraits"><img src={playerAvatar(topDuo.one)} alt=""/><span>+</span><img src={playerAvatar(topDuo.two)} alt=""/></div><h2>{topDuo.one.name} + {topDuo.two.name}</h2><p>{explainDuo(topDuo)}</p><div className="trait-row"><span className="tag gold">{topDuo.overall.score} SYNERGY SCORE</span><span className="tag">{topDuo.overall.kp}% SHARED KP</span><span className="tag">BEST IN {topDuo.styles[0]?.label||"DEVELOPING"}</span></div></div><div className="synergy-formula-card"><span>DUO SCORE MODEL</span><strong>{topDuo.overall.score}</strong><small>35% results • 25% takedown coordination<br/>20% role-aware impact • 15% KDA • 5% sample</small></div></section><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Starter Pair Rankings</h2><div className="panel-note">Click a duo to inspect evidence and composition-specific performance</div></div><span className="tag">{duos.length} PAIRINGS</span></div><div className="player-synergy-list">{duos.map((duo,index)=><details className="player-synergy-detail" key={`${duo.one.id}-${duo.two.id}`}><summary><span className="player-synergy-rank">{String(index+1).padStart(2,"0")}</span><div className="duo-large"><img src={playerAvatar(duo.one)} alt=""/><img src={playerAvatar(duo.two)} alt=""/></div><div className="player-synergy-title"><strong>{duo.one.name} + {duo.two.name}</strong><span>{roleLabel(duo.one.role)} / {roleLabel(duo.two.role)}</span><small>Best in {duo.styles[0]?.label||"developing sample"}</small></div><div className="duo-summary-metrics"><span>COMBINED KDA<strong>{duo.overall.kda}</strong></span><span>SHARED KP<strong>{duo.overall.kp}%</strong></span><span>GAMES<strong>{duo.overall.games}</strong></span></div><div className="duo-score"><strong>{duo.overall.score}</strong><span>SYNERGY</span></div><ChevronDown/></summary><div className="player-synergy-breakdown"><div className="duo-analysis"><span>WHY THIS DUO WORKS</span><h3>{duo.styles[0]?.label||"Developing identity"}</h3><p>{explainDuo(duo)}</p>{duo.overall.games<3&&<small>Low-confidence sample: treat this as a lead to test, not a settled conclusion.</small>}</div><div className="duo-deep-metrics">{[["Record",`${duo.overall.wins}W / ${duo.overall.losses}L`],["Kills / Game",duo.overall.killsPerGame],["Assists / Game",duo.overall.assistsPerGame],["Deaths / Game",duo.overall.deathsPerGame],["Damage Share",`${duo.overall.damageShare}%`],["Vision Share",`${duo.overall.visionShare}%`],["Damage / Game",duo.overall.damagePerGame.toLocaleString()],["Vision / Game",duo.overall.visionPerGame]].map(([label,value])=><div key={label as string}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="duo-style-performance"><span>PERFORMANCE BY COMPOSITION STYLE</span><div>{duo.styles.map(style=><article key={style.label}><div><strong>{style.label}</strong><small>{style.stats.games}G • {style.stats.wins}W / {style.stats.losses}L</small></div><div className="duo-style-champions">{style.examples.map((example,i)=><span key={`${style.label}-${i}`}><img src={I(example[0])} alt=""/><img src={I(example[1])} alt=""/></span>)}</div><div><strong>{style.stats.score}</strong><small>STYLE SCORE</small></div></article>)}</div></div></div></details>)}</div></section></div>}
  </>;
}

function TeamIdentityAnalytics({team,go}:{team:Team;go:(p:Page)=>void}) {
  const matches=getTeamMatches(team);
  const wins=matches.filter(match=>match.win).length;
  const winRate=matches.length?Math.round(wins/matches.length*1000)/10:0;
  const avgDuration=matches.length?Math.round(matches.reduce((sum,m)=>sum+m.duration,0)/matches.length):0;
  const uniqueChampions=new Set(matches.flatMap(match=>match.lineup.map(slot=>slot.champion))).size;
  const classified=matches.map(match=>({match,style:classifyComposition(match.lineup.map(slot=>slot.champion))}));
  const styleTotals=new Map<string,{label:string;games:number;wins:number}>();classified.forEach(({match,style})=>{const row=styleTotals.get(style.label)||{label:style.label,games:0,wins:0};row.games++;row.wins+=Number(match.win);styleTotals.set(style.label,row)});
  const dominantStyle=[...styleTotals.values()].sort((a,b)=>b.games-a.games||b.wins-a.wins)[0];
  const championStats=new Map<string,{champion:string;player:Player;games:number;wins:number;kills:number;deaths:number;assists:number;damage:number}>();matches.forEach(match=>match.lineup.forEach(slot=>{const key=`${slot.player.id}:${slot.champion}`;const row=championStats.get(key)||{champion:slot.champion,player:slot.player,games:0,wins:0,kills:0,deaths:0,assists:0,damage:0};row.games++;row.wins+=Number(match.win);row.kills+=slot.kills;row.deaths+=slot.deaths;row.assists+=slot.assists;row.damage+=slot.damage;championStats.set(key,row)}));
  const signatures=sortByRole(team.players.filter(player=>player.starter)).map(player=>[...championStats.values()].filter(row=>row.player.id===player.id).sort((a,b)=>b.games-a.games||b.wins-a.wins)[0]).filter(Boolean);
  const profile=(sample:TeamMatch[])=>{const games=Math.max(sample.length,1);const minutes=Math.max(sample.reduce((sum,m)=>sum+m.duration,0)/60,1);return{kills:Math.round(sample.reduce((s,m)=>s+m.kills,0)/games*10)/10,deaths:Math.round(sample.reduce((s,m)=>s+m.deaths,0)/games*10)/10,assists:Math.round(sample.reduce((s,m)=>s+m.assists,0)/games*10)/10,goldPerMin:Math.round(sample.reduce((s,m)=>s+m.gold,0)/minutes),damagePerMin:Math.round(sample.reduce((s,m)=>s+m.damage,0)/minutes),csPerMin:Math.round(sample.reduce((s,m)=>s+m.cs,0)/minutes*10)/10,objectives:Math.round(sample.reduce((s,m)=>s+Object.values(m.objectives||{}).reduce((n,o)=>n+(o.kills||0),0),0)/games*10)/10}};
  const overall=profile(matches),winProfile=profile(matches.filter(m=>m.win)),lossProfile=profile(matches.filter(m=>!m.win));
  const assistsPerKill=overall.kills?Math.round(overall.assists/overall.kills*100)/100:0;
  const fingerprint=[{label:"Aggression",value:Math.min(100,Math.round(overall.kills/24*100)),note:`${overall.kills} kills/game`},{label:"Coordination",value:Math.min(100,Math.round(assistsPerKill/2.2*100)),note:`${assistsPerKill} assists/kill`},{label:"Economy",value:Math.min(100,Math.round(overall.goldPerMin/2100*100)),note:`${overall.goldPerMin} gold/min`},{label:"Objective Focus",value:Math.min(100,Math.round(overall.objectives/6*100)),note:`${overall.objectives} secures/game`},{label:"Tempo",value:Math.max(20,Math.min(100,Math.round((40-avgDuration/60)/18*100))),note:`${Math.floor(avgDuration/60)}:${String(avgDuration%60).padStart(2,"0")} avg game`}];
  const priorities=[assistsPerKill<1.5?"Increase collapse discipline: your assist density suggests too many isolated kills or disconnected fights.":"Keep leaning into coordinated fights; assist density is one of this roster's healthier signals.",overall.deaths>16?"Reduce first-contact deaths. Review who enters fights first and whether follow-up is in range.":"Death control is stable; preserve it while increasing objective conversion.",winProfile.goldPerMin>lossProfile.goldPerMin?`Your wins produce ${winProfile.goldPerMin-lossProfile.goldPerMin} more gold per minute. Track the first moment that economy gap appears.`:"Gold pace is not separating wins from losses yet; focus reviews on wave allocation and reset timing.",dominantStyle?`${dominantStyle.label} is your most repeated identity (${dominantStyle.games} games). Build practice blocks around executing its primary win condition.`:"Play more shared games to establish a repeatable composition identity."];
  return <><Head eyebrow="Selected Starting Five" title="Team Identity" desc="A coaching profile of how this roster drafts, fights, earns advantages, and converts wins."/>
    {!matches.length?<section className="panel panel-pad"><EmptyState icon={BrainCircuit} title="No team identity sample yet" copy="Your roster is already configured. Sync all five selected starters to calculate identity from their shared match history." action={<button className="button primary" onClick={()=>go("overview")}><RefreshCcw/>Go to team sync</button>}/></section>:
    <div className="identity-dashboard"><section className="identity-hero identity-hero-pro" style={{backgroundImage:`linear-gradient(90deg,#121214 0%,rgba(18,18,20,.9) 48%,rgba(18,18,20,.32)),url(${S(signatures[0]?.champion||"Aatrox")})`}}><div className="eyebrow">CURRENT ROSTER IDENTITY</div><div className="identity-title">{dominantStyle?.label||"Developing Identity"}</div><p className="identity-copy">This lineup has played {matches.length} shared game{matches.length===1?"":"s"}, owns a {winRate}% win rate, and has shown {uniqueChampions} champions. The identity below separates repeatable habits from one-game noise.</p><div className="identity-champion-core">{signatures.map(row=><div key={row.player.id}><img src={I(row.champion)} alt=""/><span>{roleLabel(row.player.role)}</span><strong>{row.champion}</strong></div>)}</div></section><div className="identity-summary-strip">{[["Shared Games",matches.length,Gamepad2],["Win Rate",`${winRate}%`,Trophy],["Champion Pool",uniqueChampions,Hexagon],["Assists / Kill",assistsPerKill,Users],["Objectives / Game",overall.objectives,Target]].map(([label,value,Icon]:any)=><div key={label}><Icon/><span>{label}</span><strong>{value}</strong></div>)}</div><div className="identity-main-grid"><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Team Fingerprint</h2><div className="panel-note">Normalized tendencies from shared matches</div></div></div><div className="identity-fingerprint">{fingerprint.map(metric=><div key={metric.label}><div><strong>{metric.label}</strong><span>{metric.note}</span></div><div><i style={{width:`${metric.value}%`}}/></div><b>{metric.value}</b></div>)}</div></section><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">What Changes in Wins</h2><div className="panel-note">Win sample compared with loss sample</div></div></div><div className="win-loss-comparison">{[["Kills / Game",winProfile.kills,lossProfile.kills],["Deaths / Game",winProfile.deaths,lossProfile.deaths],["Gold / Min",winProfile.goldPerMin,lossProfile.goldPerMin],["Damage / Min",winProfile.damagePerMin,lossProfile.damagePerMin],["CS / Min",winProfile.csPerMin,lossProfile.csPerMin],["Objectives",winProfile.objectives,lossProfile.objectives]].map(([label,win,loss])=><div key={label as string}><span>{label}</span><strong className="win-value">{win}</strong><small>WIN</small><strong className="loss-value">{loss}</strong><small>LOSS</small></div>)}</div></section></div><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Role Pillars</h2><div className="panel-note">The most repeated champion for each current starter</div></div></div><div className="identity-role-cards">{signatures.map(row=>{const kda=row.deaths?Math.round((row.kills+row.assists)/row.deaths*100)/100:row.kills+row.assists;return <article key={row.player.id} style={{backgroundImage:`linear-gradient(0deg,#121214 0%,rgba(18,18,20,.72) 62%,rgba(18,18,20,.12)),url(${S(row.champion)})`}}><div><span>{roleLabel(row.player.role)}</span><h3>{row.champion}</h3><p>{row.player.name}</p><div><b>{row.games}G</b><b>{Math.round(row.wins/row.games*1000)/10}% WR</b><b>{kda} KDA</b></div></div></article>})}</div></section><section className="panel panel-pad coaching-priorities"><div className="panel-head"><div><h2 className="panel-title">Next Review Priorities</h2><div className="panel-note">Concrete questions for your next VOD review or practice block</div></div></div><div>{priorities.map((priority,index)=><article key={priority}><span>{String(index+1).padStart(2,"0")}</span><p>{priority}</p></article>)}</div></section></div>}
  </>;
}

function Draft({team,toast,champions}:{team:Team;toast:(s:string)=>void;champions:ChampionOption[]}) {
  const starters=sortByRole(team.players.filter(p=>p.starter));
  const [enemy,setEnemy]=useState(["","","","",""]);
  const [ally,setAlly]=useState<string[]>([]);
  useEffect(()=>setAlly(starters.map(p=>p.champion||"")),[team]);
  const setPick=(side:"ally"|"enemy",index:number,value:string)=>side==="ally"?setAlly(a=>a.map((x,i)=>i===index?value:x)):setEnemy(a=>a.map((x,i)=>i===index?value:x));
  return <><Head eyebrow="Live Draft Room" title="Draft Assistant" desc="Use your real starting five to build and review a draft." action={<button className="button primary" disabled={starters.length!==5} onClick={()=>toast("Draft saved locally. Predictive scoring requires imported match history.")}><Sparkles/>Save draft</button>}/>
    {starters.length!==5?<section className="panel panel-pad"><EmptyState icon={Users} title="Select five starters first" copy={`You currently have ${starters.length} starters. Choose exactly five players in Team & Roster before drafting.`}/></section>:
    <div className="draft-layout real-draft"><div className="draft-team blue"><div className="draft-title"><h3>{team.name.toUpperCase()}</h3><span className="tag gold">YOUR TEAM</span></div><div className="slot-list">{starters.map((p,i)=><label className="pick-slot form-pick" key={p.id}><img src={I(ally[i]||"Aatrox")} alt=""/><div className="pick-meta"><strong>{p.name}</strong><span>{roleLabel(p.role)} • {p.riotId}</span></div><select value={ally[i]||""} onChange={e=>setPick("ally",i,e.target.value)}><option value="">Select champion</option>{champions.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>)}</div></div>
      <div className="draft-center"><div className="score-card"><div className="eyebrow">Draft status</div><div className="grade">{ally.every(Boolean)?"5/5":"—"}</div><div className="prob"><span>ALLIED PICKS LOCKED</span>{ally.filter(Boolean).length} / 5</div></div><div className="recommendation"><EmptyState icon={Sparkles} title="No predictive score yet" copy="Historical win probability, counters, and suggestions will activate after real team matches are imported."/></div></div>
      <div className="draft-team red"><div className="draft-title"><h3>OPPONENT</h3><span className="tag red">MANUAL INPUT</span></div><div className="slot-list">{enemy.map((pick,i)=>{const role=(["TOP","JUNGLE","MID","BOT","SUPPORT"] as Role[])[i];return <label className="pick-slot form-pick" key={role}><img src={I(pick||"Aatrox")} alt=""/><div className="pick-meta"><strong>{roleLabel(role)}</strong><span>Opponent pick</span></div><select value={pick} onChange={e=>setPick("enemy",i,e.target.value)}><option value="">Select champion</option>{champions.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>})}</div></div></div>}
  </>;
}

function Scouting({toast}:{toast:(s:string)=>void}) {
  const [query,setQuery]=useState("");
  return <><Head eyebrow="Opponent Intelligence" title="Scouting Center" desc="Search will become live when an opponent database or Riot backend is connected." action={<form className="search-box" onSubmit={e=>{e.preventDefault();toast(query?`No connected scouting database for “${query}” yet.`:"Enter an opponent name.");}}><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search opponent"/><button type="submit">Search</button></form>}/><section className="panel panel-pad"><EmptyState icon={Crosshair} title="No opponent selected" copy="This area no longer displays a fictional opponent. Connect a data source to search real teams and generate reports."/></section></>;
}

function Roster({team,setTeam,setModal,toast,onPlayer,apiConfigured}:{team:Team;setTeam:(t:Team)=>void;setModal:(m:Modal)=>void;toast:(s:string)=>void;onPlayer:(p:Player)=>void;apiConfigured:boolean|null}) {
  const orderedPlayers=sortByRole(team.players);
  const orderedStarters=orderedPlayers.filter(player=>player.starter);
  const toggleStarter=(id:string)=>{
    const player=team.players.find(p=>p.id===id); if(!player)return;
    const count=team.players.filter(p=>p.starter).length;
    if(!player.starter&&player.role==="SUB"){toast("Assign this player a primary role before adding them to the starting five.");return;}
    const sameRole=team.players.find(p=>p.starter&&p.role===player.role&&p.id!==player.id);
    if(!player.starter&&sameRole){toast(`${roleLabel(player.role)} is already assigned to ${sameRole.name}.`);return;}
    if(!player.starter&&count>=5){toast("Your starting lineup already has five players.");return;}
    setTeam({...team,players:team.players.map(p=>p.id===id?{...p,starter:!p.starter}:p)});
  };
  const remove=(id:string)=>setTeam({...team,players:team.players.filter(p=>p.id!==id)});
  return <><Head eyebrow="Organization" title="Team & Roster" desc="Add your actual players and choose the five-player lineup used throughout the app." action={<button className="button primary" onClick={()=>setModal("player")}><Plus/>Add player</button>}/>
    <section className="lineup-panel"><div><span>STARTING LINEUP</span><strong>{orderedStarters.length} / 5 SELECTED</strong></div><div className="lineup-slots">{(["TOP","JUNGLE","MID","BOT","SUPPORT"] as Role[]).map(role=>{const p=orderedStarters.find(player=>player.role===role);return <div className={`lineup-slot ${p?"filled":""}`} key={role}>{p?<><img className="person-avatar" src={playerAvatar(p)} alt=""/><span>{p.name}</span><small>{roleLabel(p.role)}</small></>:<><Plus/><span>{roleLabel(role)}</span></>}</div>})}</div></section>
    {team.players.length===0?<section className="panel panel-pad"><EmptyState icon={Users} title="Add your first player" copy="Player records are saved in this browser. Add Riot ID, role, region, and a preferred champion to begin." action={<button className="button primary" onClick={()=>setModal("player")}><Plus/>Add player</button>}/></section>:
    <div className="roster-list">{orderedPlayers.map(p=><article className={`roster-player ${p.starter?"is-starter":""}`} key={p.id} onClick={()=>onPlayer(p)}><img className="person-avatar" src={playerAvatar(p)} alt=""/><div className="roster-player-main"><span className="player-role-label">{roleLabel(p.role)}</span><strong>{p.name}</strong><small>{p.riotId} • {p.region}</small></div><div className="roster-actions"><button className="button profile-button" onClick={e=>{e.stopPropagation();onPlayer(p)}}>View stats</button><button className={`button ${p.starter?"starter-button":""}`} onClick={e=>{e.stopPropagation();toggleStarter(p.id)}}>{p.starter?"Starting five":"Set as starter"}</button><button className="icon-btn danger" aria-label={`Remove ${p.name}`} onClick={e=>{e.stopPropagation();remove(p.id)}}><Trash2/></button></div></article>)}</div>}
    <div className="grid-equal" style={{marginTop:14}}><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Riot Data Connection</h2><div className="panel-note">Account, ranked, Match-V5, and Data Dragon</div></div><span className={`tag ${apiConfigured?"green":"red"}`}>{apiConfigured?"API READY":"KEY REQUIRED"}</span></div><div className="insight"><div className="insight-icon"><Database/></div><p><strong>{apiConfigured?"Server integration is configured.":"Add your Riot development key."}</strong><br/>{apiConfigured?"Open any player profile and select Sync Riot stats to import real Solo/Duo, Flex, champion, and match data.":"Copy .env.example to .env.local, add RIOT_API_KEY, and restart the server. Champion data already loads automatically from Data Dragon."}</p></div></section>
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Staff Access</h2><div className="panel-note">Local coach and analyst records</div></div><button className="button" onClick={()=>setModal("staff")}><Plus/>Add staff</button></div>{team.staff.length?team.staff.map(s=><div className="insight" key={s.id}><div className="avatar">{s.name.split(" ").map(x=>x[0]).join("").slice(0,2)}</div><p><strong>{s.name}</strong><br/>{s.title}</p><span className="tag" style={{marginLeft:"auto"}}>{s.access}</span></div>):<EmptyState icon={Shield} title="No staff added" copy="Add coaches or analysts if you want them represented in this local workspace."/>}</section></div>
  </>;
}

function MatchDetail({match,onBack,onPlayer,gameData}:{match:TeamMatch;onBack:()=>void;onPlayer:(p:Player)=>void;gameData:GameData|null}) {
  const [expanded,setExpanded]=useState<string|null>(null);
  const safeNumber=(value:unknown)=>Number.isFinite(Number(value))?Number(value):0;
  const formatNumber=(value:unknown)=>safeNumber(value).toLocaleString();
  const objectiveEntries=Object.entries(match.objectives||{}).filter(([,value])=>safeNumber(value?.kills)>0);
  const lineup=Array.isArray(match.lineup)?match.lineup:[];
  lineup.forEach(slot=>{
    slot.kills=safeNumber(slot.kills); slot.deaths=safeNumber(slot.deaths); slot.assists=safeNumber(slot.assists);
    slot.cs=safeNumber(slot.cs); slot.gold=safeNumber(slot.gold); slot.damage=safeNumber(slot.damage); slot.vision=safeNumber(slot.vision);
    slot.damageTaken=safeNumber(slot.damageTaken); slot.objectiveDamage=safeNumber(slot.objectiveDamage); slot.turretDamage=safeNumber(slot.turretDamage);
    slot.wardsPlaced=safeNumber(slot.wardsPlaced); slot.wardsKilled=safeNumber(slot.wardsKilled); slot.controlWards=safeNumber(slot.controlWards);
    slot.cc=safeNumber(slot.cc); slot.champLevel=safeNumber(slot.champLevel);
  });
  const maxDamage=Math.max(...lineup.map(p=>safeNumber(p.damage)),1);
  const totalDamage=Math.max(lineup.reduce((sum,p)=>sum+safeNumber(p.damage),0),1);
  const minutes=Math.max(safeNumber(match.duration)/60,1);
  const teamKda=match.deaths?Math.round((match.kills+match.assists)/match.deaths*100)/100:match.kills+match.assists;
  const ResultIcon=match.win?Trophy:Shield;
  return <>
    <div className="player-profile-head"><button className="button" onClick={onBack}><ArrowLeft/>Back to matches</button><span className={`tag ${match.win?"gold":"red"}`}>{match.win?"VICTORY":"DEFEAT"}</span></div>
    <section className={`match-detail-hero match-cinematic ${match.win?"match-win":"match-loss"}`}><div className="result-graphic"><div className="result-mark"><ResultIcon/><span>STARTING FIVE REPORT</span></div><div className="result-lines"><i/><i/><i/></div></div><div className="match-hero-copy"><div className="eyebrow">{match.queue} • {new Date(match.playedAt).toLocaleString()}</div><h1>{match.win?"Victory":"Defeat"}</h1><p>{Math.floor(match.duration/60)}:{String(match.duration%60).padStart(2,"0")} • Match {match.matchId}</p><div className="result-status"><span>{match.win?"MATCH SECURED":"REVIEW REQUIRED"}</span><strong>{match.win?"Convert the win into repeatable habits.":"Find the break point. Fix the next game."}</strong></div></div><div className="match-detail-score"><span>COMBINED TEAM KDA</span><strong>{match.kills} / {match.deaths} / {match.assists}</strong><small>{teamKda} KDA ratio</small></div></section>
    <div className="kpi-grid match-kpis">{[["Team Gold",formatNumber(match.gold),Coins],["Team KDA",String(teamKda),Swords],["Gold / Min",formatNumber(match.gold/minutes),Trophy],["Damage / Min",formatNumber(match.damage/minutes),Flame],["Team CS / Min",String(Math.round(match.cs/minutes*10)/10),CircleDot]].map(([label,value,Icon]:any)=><div className="kpi match-kpi" key={label}><div className="kpi-top"><span>{label}</span><Icon/></div><div className="kpi-value">{value}</div></div>)}</div>
    <details className="team-detail-drawer"><summary><BarChart3/>More team performance stats <ChevronDown/></summary><div>{[["Damage Taken",formatNumber(match.damageTaken)],["Assists per Kill",match.kills?String(Math.round(match.assists/match.kills*100)/100):"—"],["Turret Damage",formatNumber(match.turretDamage)],["Vision / Min",String(Math.round(match.vision/minutes*10)/10)],["Objective Secures",String(Object.values(match.objectives||{}).reduce((sum,item)=>sum+(item.kills||0),0))],["Game Length",`${Math.floor(match.duration/60)}:${String(match.duration%60).padStart(2,"0")}`]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></details>
    <div className="grid-2 match-detail-grid">
      <section className="panel panel-pad match-performance-panel"><div className="panel-head"><div><h2 className="panel-title">Starting Five Performance</h2><div className="panel-note">Builds are visible at a glance • open any player for spells, runes, and advanced stats</div></div></div><div className="match-player-table"><div className="match-player-header"><span>Player</span><span>Final Build</span><span><Swords/> K / D / A</span><span><CircleDot/> CS</span><span><Coins/> Gold</span><span><Flame/> Damage</span><span><Eye/> Vision</span><span/></div>{lineup.map(slot=>{const source=slot.player.stats?.summary.recent.find(row=>row.matchId===match.matchId);const rowItems=(source?.items||[]).slice(0,6);const open=expanded===slot.player.id;return <div className={`match-player-record ${open?"expanded":""}`} key={slot.player.id}><button className="match-player-row" onClick={()=>setExpanded(open?null:slot.player.id)}><div className="match-player-name"><img src={I(slot.champion)} alt=""/><div><strong>{slot.player.name}</strong><small><b>{slot.champion}</b><span>{gameRoleLabel(slot.position)}</span></small></div></div><div className="row-build">{rowItems.length?rowItems.map((id,index)=>{const asset=gameData?.items[String(id)];return asset?<img src={asset.image} title={asset.name} alt={asset.name} key={`${id}-${index}`}/>:null}):<small>Sync build</small>}</div><strong className="big-stat kda-stat">{slot.kills} / {slot.deaths} / {slot.assists}</strong><strong className="big-stat">{slot.cs}</strong><strong className="big-stat">{slot.gold.toLocaleString()}</strong><strong className="big-stat">{slot.damage.toLocaleString()}</strong><strong className="big-stat">{slot.vision}</strong><ChevronDown className={open?"open":""}/></button>{open&&<div className="player-build-panel"><div className="build-section"><span>SUMMONER SPELLS</span><div className="asset-row">{source?.summonerSpells?.map(id=>{const asset=gameData?.spells[String(id)];return asset?<img src={asset.image} title={asset.name} alt={asset.name} key={id}/>:null})}</div></div><div className="build-section items"><span>FINAL ITEMS</span><div className="asset-row">{source?.items?.length?source.items.map((id,index)=>{const asset=gameData?.items[String(id)];return asset?<img src={asset.image} title={asset.name} alt={asset.name} key={`${id}-${index}`}/>:null}):<small>No item data</small>}</div></div><div className="build-section runes"><span>RUNES</span><div className="asset-row">{source?.perks?.styles.flatMap(style=>style.selections.slice(0,style.description==="primaryStyle"?4:2)).map(selection=>{const asset=gameData?.runes[String(selection.perk)];return asset?<img src={asset.image} title={asset.name} alt={asset.name} key={selection.perk}/>:null})}</div></div><div className="advanced-stat-list">{[["Damage Taken",slot.damageTaken],["Objective Damage",slot.objectiveDamage],["Turret Damage",slot.turretDamage],["Wards Placed",slot.wardsPlaced],["Wards Cleared",slot.wardsKilled],["Control Wards",slot.controlWards],["CC Score",slot.cc],["Champion Level",slot.champLevel]].map(([label,value])=><div key={label as string}><span>{label}</span><strong>{Number(value).toLocaleString()}</strong></div>)}</div><button className="button profile-button" onClick={()=>onPlayer(slot.player)}>Open player profile</button></div>}</div>})}</div></section>
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Objectives & Map Control</h2><div className="panel-note">Team objective totals from Riot Match-V5</div></div></div>{objectiveEntries.length?<div className="objective-detail-list">{objectiveEntries.map(([name,value])=><div key={name}><span>{name.replace(/_/g," ")}</span><strong>{formatNumber(value.kills)}</strong><small>{value.first?"First secured":"Not first"}</small></div>)}</div>:<EmptyState icon={Target} title="No objective data available" copy="Re-sync the roster to enrich older cached matches with objective details."/>}<div className="objective-secondary"><div><span>Turret Damage</span><strong>{formatNumber(match.turretDamage)}</strong></div><div><span>Total CS</span><strong>{formatNumber(match.cs)}</strong></div></div></section>
    </div>
    <section className="panel panel-pad damage-panel"><div className="panel-head"><div><h2 className="panel-title">Damage Contribution</h2><div className="panel-note">Champion damage by starter • share of the starting five total</div></div><div className="damage-total"><Flame/><span>TEAM DAMAGE<strong>{formatNumber(totalDamage)}</strong></span></div></div><div className="damage-chart">{[...lineup].sort((a,b)=>b.damage-a.damage).map((slot,index)=>{const share=Math.round(slot.damage/totalDamage*100);return <div className="damage-row" key={slot.player.id}><span className="damage-rank">{String(index+1).padStart(2,"0")}</span><img src={I(slot.champion)} alt=""/><div className="damage-player"><strong>{slot.player.name}</strong><small>{slot.champion} • {gameRoleLabel(slot.position)}</small></div><div className="damage-meter"><div><span style={{width:`${slot.damage/maxDamage*100}%`}}/></div></div><strong className="damage-value">{slot.damage.toLocaleString()}<small>{share}%</small></strong></div>})}</div></section>
  </>;
}

function PlayerProfile({player,onBack,toast,onSync,apiConfigured,gameData}:{player:Player;onBack:()=>void;toast:(s:string)=>void;onSync:(player:Player)=>Promise<void>;apiConfigured:boolean|null;gameData:GameData|null}) {
  const [tab,setTab]=useState<"overview"|"champions"|"matches">("overview");
  const [syncing,setSyncing]=useState(false);
  const stats=player.stats;
  const sync=async()=>{setSyncing(true);try{await onSync(player)}finally{setSyncing(false)}};
  const rankText=(rank:Rank)=>rank?`${rank.tier} ${rank.rank} • ${rank.leaguePoints} LP`:"Unranked";
  const duration=(seconds:number)=>`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`;
  return <>
    <div className="player-profile-head">
      <button className="button" onClick={onBack}><ArrowLeft/>Back to roster</button>
      <button className="button primary" disabled={syncing||apiConfigured===false} onClick={sync}><RefreshCcw className={syncing?"spin":""}/>{syncing?"Syncing…":"Sync Riot stats"}</button>
    </div>
    {apiConfigured===false&&<div className="api-warning"><Database/><div><strong>Riot API key required</strong><span>Add <code>RIOT_API_KEY</code> to <code>.env.local</code>, then restart the app. The key stays private on the server.</span></div></div>}
    <section className="player-hero">
      <div className="player-hero-art"><img className="person-avatar" src={playerAvatar(player)} alt=""/></div>
      <div className="player-hero-copy"><div className="eyebrow">{player.starter?"Starting Five":"Roster Player"} • {player.role}</div><h1>{player.name}</h1><p>{player.riotId} • {player.region}{stats?` • Level ${stats.summoner.level}`:""}</p><div className="trait-row"><span className="tag gold">{player.role}</span><span className="tag">{player.region}</span><span className="tag">PREFERRED: {player.champion}</span></div></div>
      <div className="player-sync-state"><span>RIOT DATA</span><strong>{stats?"CONNECTED":"NOT SYNCED"}</strong><small>{stats?`Updated ${new Date(stats.syncedAt).toLocaleString()}`:"Profile saved locally"}</small></div>
    </section>
    <div className="profile-tabs"><button className={tab==="overview"?"active":""} onClick={()=>setTab("overview")}>Overview</button><button className={tab==="champions"?"active":""} onClick={()=>setTab("champions")}>Champions</button><button className={tab==="matches"?"active":""} onClick={()=>setTab("matches")}>Match History</button></div>
    {tab==="overview"&&<>
      <div className="queue-grid">
        <section className="queue-card rank-card"><img className="rank-emblem" src={rankEmblem(stats?.ranks.solo||null)} alt=""/><div><span>RANKED SOLO / DUO</span><strong>{stats?rankText(stats.ranks.solo):"Not synced"}</strong><small>{stats?.ranks.solo?`${stats.ranks.solo.winRate}% WR • ${stats.ranks.solo.wins}W ${stats.ranks.solo.losses}L`:"Overall win rate —"}</small></div></section>
        <section className="queue-card rank-card"><img className="rank-emblem" src={rankEmblem(stats?.ranks.flex||null)} alt=""/><div><span>RANKED FLEX</span><strong>{stats?rankText(stats.ranks.flex):"Not synced"}</strong><small>{stats?.ranks.flex?`${stats.ranks.flex.winRate}% WR • ${stats.ranks.flex.wins}W ${stats.ranks.flex.losses}L`:"Overall win rate —"}</small></div></section>
        <section className="queue-card"><div className="queue-icon"><BarChart3/></div><div><span>RECENT RANKED SAMPLE</span><strong>{stats?`${stats.summary.games} games imported`:"0 games imported"}</strong><small>{stats?.summary.games?`${stats.summary.winRate}% win rate`:"Season performance —"}</small></div></section>
      </div>
      <div className="grid-2">
        <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Queue Performance</h2><div className="panel-note">Current Riot ranked entries</div></div></div><div className="stat-table"><div><span>QUEUE</span><span>RANK</span><span>GAMES</span><span>WIN RATE</span></div>{([["Solo / Duo",stats?.ranks.solo],["Ranked Flex",stats?.ranks.flex]] as [string,Rank|undefined][]).map(([name,rank])=><div key={name}><strong>{name}</strong><span>{rank?`${rank.tier} ${rank.rank}`:"—"}</span><span>{rank?rank.wins+rank.losses:0}</span><span>{rank?`${rank.winRate}%`:"—"}</span></div>)}</div></section>
        <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Player Snapshot</h2><div className="panel-note">Calculated from the latest imported matches</div></div></div><div className="player-metric-grid expanded-metrics">{[
          ["KDA",stats?.summary.kda],["Recent Win Rate",stats?`${stats.summary.winRate}%`:null],["CS / Min",stats?.summary.csPerMin],
          ["Vision / Min",stats?.summary.visionPerMin],["Gold / Min",stats?.summary.goldPerMin],["Damage / Game",stats?.summary.damagePerGame],
          ["Damage Taken / Game",stats?.summary.damageTakenPerGame],["Objective Damage / Game",stats?.summary.objectiveDamagePerGame],
          ["Turret Damage / Game",stats?.summary.turretDamagePerGame],["Wards Placed / Game",stats?.summary.wardsPlacedPerGame],
          ["Wards Cleared / Game",stats?.summary.wardsKilledPerGame],["Control Wards / Game",stats?.summary.controlWardsPerGame],
          ["CC Score / Game",stats?.summary.ccPerGame],["Time Dead / Game",stats?.summary.deathTimePerGame?`${Math.round(stats.summary.deathTimePerGame)}s`:null],
        ].map(([label,value])=><div key={label as string}><span>{label}</span><strong>{value??"—"}</strong><small>{stats?"Recent match sample":"Not synced"}</small></div>)}</div></section>
      </div>
    </>}
    {tab==="champions"&&<div className="grid-2"><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Champion Performance</h2><div className="panel-note">Recent Solo/Duo and Flex matches</div></div></div>{stats?.summary.champions.length?<div className="champion-stat-list">{stats.summary.champions.map(c=><div key={c.champion}><img src={I(c.champion)} alt=""/><strong>{c.champion}</strong><span>{c.games} games</span><span>{c.winRate}% WR</span><span>{c.kda} KDA</span></div>)}</div>:<EmptyState icon={Flame} title="No champion stats yet" copy="Sync this player to calculate games, win rate, and KDA for every champion in their recent ranked history."/>}</section>
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Preferred Champion</h2><div className="panel-note">Selected in the roster profile</div></div></div><div className="preferred-champ"><img src={I(player.champion||"Aatrox")} alt=""/><div><span>DISPLAY CHAMPION</span><strong>{player.champion}</strong><small>Performance data not synced</small></div></div></section></div>}
    {tab==="matches"&&<section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Individual Match History</h2><div className="panel-note">Latest games, complete builds, spells, and runes</div></div></div>{stats?.summary.recent.length?<div className="player-match-list profile-match-cards">{stats.summary.recent.map(m=><div className={m.win?"match-win":"match-loss"} key={m.matchId}><span className="match-result">{m.win?"WIN":"LOSS"}</span><img src={I(m.champion)} alt=""/><div><strong>{m.champion}</strong><small>{m.queue} • {new Date(m.playedAt).toLocaleDateString()} • {m.position||"Role unknown"}</small><div className="mini-build"><div>{m.summonerSpells?.map(id=>{const asset=gameData?.spells[String(id)];return asset?<img src={asset.image} alt={asset.name} title={asset.name} key={id}/>:null})}</div><div>{m.items?.map((id,index)=>{const asset=gameData?.items[String(id)];return asset?<img src={asset.image} alt={asset.name} title={asset.name} key={`${id}-${index}`}/>:null})}</div></div></div><strong className="big-stat">{m.kills} / {m.deaths} / {m.assists}</strong><strong className="big-stat">{m.cs} CS</strong><strong className="big-stat">{(m.damage||0).toLocaleString()} dmg</strong><strong className="big-stat">{duration(m.duration)}</strong></div>)}</div>:<EmptyState icon={Gamepad2} title="No matches imported" copy={`Sync ${player.name} to retrieve recent match history.`}/>}</section>}
  </>;
}

function TeamForm({team,onSave,onClose}:{team:Team;onSave:(t:Team)=>void;onClose:()=>void}) {
  const [draft,setDraft]=useState(team);
  return <ModalShell title="Team settings" onClose={onClose}><form onSubmit={e=>{e.preventDefault();onSave(draft);onClose();}}><div className="form-grid"><label>Team name<input required value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label>Region<select value={draft.region} onChange={e=>setDraft({...draft,region:e.target.value})}><option>NA1</option><option>EUW1</option><option>EUN1</option><option>KR</option><option>BR1</option><option>LA1</option><option>LA2</option><option>OC1</option><option>JP1</option></select></label><label className="full">League / organization<input value={draft.league} onChange={e=>setDraft({...draft,league:e.target.value})} placeholder="Optional"/></label></div><div className="modal-actions"><button type="button" className="button" onClick={onClose}>Cancel</button><button type="submit" data-testid="save-team" className="button primary">Save team</button></div></form></ModalShell>;
}

function PlayerForm({team,onSave,onClose,champions}:{team:Team;onSave:(t:Team)=>void;onClose:()=>void;champions:ChampionOption[]}) {
  const [p,setP]=useState<Omit<Player,"id"|"starter">>({name:"",riotId:"",role:"TOP",region:team.region,champion:"Aatrox"});
  return <ModalShell title="Add player" onClose={onClose}><form onSubmit={e=>{e.preventDefault();onSave({...team,players:[...team.players,{...p,id:makeId(),starter:false}]});onClose();}}><div className="form-grid"><label>Player name<input required value={p.name} onChange={e=>setP({...p,name:e.target.value})} placeholder="In-game or display name"/></label><label>Riot ID<input required value={p.riotId} onChange={e=>setP({...p,riotId:e.target.value})} placeholder="GameName#TAG"/></label><label>Role<select value={p.role} onChange={e=>setP({...p,role:e.target.value as Role})}>{roles.map(r=><option key={r}>{r}</option>)}</select></label><label>Region<select value={p.region} onChange={e=>setP({...p,region:e.target.value})}><option>NA1</option><option>EUW1</option><option>EUN1</option><option>KR</option><option>BR1</option><option>LA1</option><option>LA2</option><option>OC1</option><option>JP1</option><option>TR1</option><option>RU</option><option>PH2</option><option>SG2</option><option>TH2</option><option>TW2</option><option>VN2</option></select></label><label className="full">Preferred / display champion<select value={p.champion} onChange={e=>setP({...p,champion:e.target.value})}>{champions.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div><div className="champion-catalog-note">{champions.length} champions loaded from Data Dragon</div><div className="modal-actions"><button type="button" className="button" onClick={onClose}>Cancel</button><button type="submit" data-testid="save-player" className="button primary">Add player</button></div></form></ModalShell>;
}

function StaffForm({team,onSave,onClose}:{team:Team;onSave:(t:Team)=>void;onClose:()=>void}) {
  const [s,setS]=useState({name:"",title:"",access:"COACH" as "COACH"|"ANALYST"});
  return <ModalShell title="Add staff member" onClose={onClose}><form onSubmit={e=>{e.preventDefault();onSave({...team,staff:[...team.staff,{...s,id:makeId()}]});onClose();}}><div className="form-grid"><label>Name<input required value={s.name} onChange={e=>setS({...s,name:e.target.value})}/></label><label>Title<input required value={s.title} onChange={e=>setS({...s,title:e.target.value})} placeholder="Head Coach"/></label><label className="full">Access<select value={s.access} onChange={e=>setS({...s,access:e.target.value as any})}><option>COACH</option><option>ANALYST</option></select></label></div><div className="modal-actions"><button type="button" className="button" onClick={onClose}>Cancel</button><button type="submit" data-testid="save-staff" className="button primary">Add staff</button></div></form></ModalShell>;
}

export default function App() {
  const [page,setPage]=useState<Page>("overview");
  const [team,setTeamState]=useState<Team>(DEFAULT_TEAM);
  const [loaded,setLoaded]=useState(false);
  const [modal,setModal]=useState<Modal>(null);
  const [selectedPlayerId,setSelectedPlayerId]=useState<string|null>(null);
  const [selectedMatchId,setSelectedMatchId]=useState<string|null>(null);
  const [champions,setChampions]=useState<ChampionOption[]>(fallbackChampions);
  const [gameData,setGameData]=useState<GameData|null>(null);
  const [apiConfigured,setApiConfigured]=useState<boolean|null>(null);
  const [syncingTeam,setSyncingTeam]=useState(false);
  const [lastAutoSync,setLastAutoSync]=useState<string|null>(null);
  const autoSyncRunning=useRef(false);
  const lastAutoAttempt=useRef(0);
  const [toast,setToast]=useState("");
  useEffect(()=>{
    try{const saved=localStorage.getItem("tnl-team-workspace");if(saved)setTeamState(JSON.parse(saved));}catch{}
    Promise.allSettled([
      fetch("/api/champions").then(r=>r.ok?r.json():Promise.reject()).then(data=>setChampions(data.champions)),
      fetch("/api/game-data").then(r=>r.ok?r.json():Promise.reject()).then(data=>setGameData(data)),
      fetch("/api/riot/status").then(r=>r.json()).then(data=>setApiConfigured(Boolean(data.configured))),
    ]).finally(()=>setLoaded(true));
  },[]);
  const setTeam=useCallback((next:Team)=>{setTeamState(next);localStorage.setItem("tnl-team-workspace",JSON.stringify(next));},[]);
  const notify=(text:string)=>{setToast(text);window.setTimeout(()=>setToast(""),3200)};
  const selectedPlayer=team.players.find(p=>p.id===selectedPlayerId)||null;
  const selectedMatch=getTeamMatches(team).find(match=>match.matchId===selectedMatchId)||null;
  const openPlayer=(player:Player)=>{setSelectedPlayerId(player.id);setPage("player")};
  const openMatch=(match:TeamMatch)=>{setSelectedMatchId(match.matchId);setPage("match")};
  const syncPlayer=async(player:Player)=>{
    try{
      const response=await fetch("/api/riot/player",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({riotId:player.riotId,region:player.region,force:true})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Riot sync failed.");
      setTeam({...team,players:team.players.map(p=>p.id===player.id?{...p,stats:mergePlayerStats(p.stats,data)}:p)});
      setApiConfigured(true);
      notify(`Synced ${player.name}: ${data.summary.games} recent ranked games imported.`);
    }catch(error){notify(error instanceof Error?error.message:"Riot sync failed.");}
  };
  const syncTeam=useCallback(async(options:{force?:boolean;silent?:boolean}={})=>{
    const {force=true,silent=false}=options;
    const targets=team.players.filter(p=>p.starter);
    const players=targets.length?targets:team.players;
    if(!players.length){if(!silent)notify("Add at least one player before syncing.");return;}
    const staleBefore=Date.now()-15*60*1000;
    const due=force?players:players.filter(player=>!player.stats||new Date(player.stats.syncedAt).getTime()<staleBefore);
    if(!due.length){if(!silent)notify("Roster data is current. Automatic sync will check again when it becomes stale.");return;}
    setSyncingTeam(true);
    const updates=new Map<string,PlayerStats>();
    const failures:string[]=[];
    for(const player of due){
      try{
        const response=await fetch("/api/riot/player",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({riotId:player.riotId,region:player.region,force})});
        const data=await response.json();
        if(!response.ok)throw new Error(data.error||"Riot sync failed.");
        updates.set(player.id,mergePlayerStats(player.stats,data));
      }catch(error){
        failures.push(`${player.name}: ${error instanceof Error?error.message:"sync failed"}`);
      }
    }
    if(updates.size){
      setTeam({...team,players:team.players.map(p=>updates.has(p.id)?{...p,stats:updates.get(p.id)}:p)});
      setApiConfigured(true);
    }
    setSyncingTeam(false);
    if(!silent){
      if(failures.length)notify(`Synced ${updates.size}/${due.length} players. ${failures[0]}`);
      else notify(`Synced fresh Riot data for ${updates.size} player${updates.size===1?"":"s"}. Existing match details were reused from cache.`);
    }
  },[team,setTeam]);
  const runAutoSync=useCallback(async()=>{
    if(!loaded||apiConfigured!==true||!team.players.length||autoSyncRunning.current)return;
    if(Date.now()-lastAutoAttempt.current<60_000)return;
    lastAutoAttempt.current=Date.now();
    autoSyncRunning.current=true;
    try{
      await syncTeam({force:false,silent:true});
      const now=new Date().toISOString();
      setLastAutoSync(now);
      localStorage.setItem("tnl-last-auto-sync",now);
    }finally{autoSyncRunning.current=false;}
  },[loaded,apiConfigured,team.players.length,syncTeam]);
  useEffect(()=>{
    if(!loaded)return;
    setLastAutoSync(localStorage.getItem("tnl-last-auto-sync"));
  },[loaded]);
  useEffect(()=>{
    if(!loaded||apiConfigured!==true||!team.players.length)return;
    const startup=window.setTimeout(runAutoSync,2500);
    const interval=window.setInterval(runAutoSync,15*60*1000);
    const onFocus=()=>runAutoSync();
    const onVisibility=()=>{if(document.visibilityState==="visible")runAutoSync()};
    window.addEventListener("focus",onFocus);
    document.addEventListener("visibilitychange",onVisibility);
    return()=>{window.clearTimeout(startup);window.clearInterval(interval);window.removeEventListener("focus",onFocus);document.removeEventListener("visibilitychange",onVisibility)};
  },[loaded,apiConfigured,team.players.length,runAutoSync]);
  const content=useMemo(()=>{
    if(!loaded)return null;
    if(page==="overview")return <Overview team={team} go={setPage} onPlayer={openPlayer} onMatch={openMatch} onSyncTeam={()=>syncTeam({force:true,silent:false})} syncing={syncingTeam}/>;
    if(page==="champions")return <TeamChampionAnalytics team={team} go={setPage}/>;
    if(page==="compositions")return <TeamCompositionAnalytics team={team} go={setPage}/>;
    if(page==="synergy")return <TeamSynergy team={team} go={setPage}/>;
    if(page==="identity")return <TeamIdentityAnalytics team={team} go={setPage}/>;
    if(page==="draft")return <Draft team={team} toast={notify} champions={champions}/>;
    if(page==="scouting")return <Scouting toast={notify}/>;
    if(page==="roster")return <Roster team={team} setTeam={setTeam} setModal={setModal} toast={notify} onPlayer={openPlayer} apiConfigured={apiConfigured}/>;
    if(page==="player")return selectedPlayer?<PlayerProfile player={selectedPlayer} onBack={()=>setPage("roster")} toast={notify} onSync={syncPlayer} apiConfigured={apiConfigured} gameData={gameData}/>:<Roster team={team} setTeam={setTeam} setModal={setModal} toast={notify} onPlayer={openPlayer} apiConfigured={apiConfigured}/>;
    if(page==="match")return selectedMatch?<MatchDetail match={selectedMatch} onBack={()=>setPage("overview")} onPlayer={openPlayer} gameData={gameData}/>:<Overview team={team} go={setPage} onPlayer={openPlayer} onMatch={openMatch} onSyncTeam={()=>syncTeam({force:true,silent:false})} syncing={syncingTeam}/>;
    return <AnalyticsEmpty type="identity" go={setPage}/>;
  },[page,team,loaded,selectedPlayerId,selectedMatchId,champions,gameData,apiConfigured,syncingTeam]);
  return <Shell page={page} setPage={setPage} team={team} setModal={setModal} selectedPlayer={selectedPlayer} syncing={syncingTeam} lastAutoSync={lastAutoSync}>
    {content}
    {modal==="team"&&<TeamForm team={team} onSave={setTeam} onClose={()=>setModal(null)}/>}
    {modal==="player"&&<PlayerForm team={team} onSave={setTeam} onClose={()=>setModal(null)} champions={champions}/>}
    {modal==="staff"&&<StaffForm team={team} onSave={setTeam} onClose={()=>setModal(null)}/>}
    {modal==="search"&&<ModalShell title="Search workspace" onClose={()=>setModal(null)}><p className="modal-copy">Global search will index players, matches, champions, and opponents once match storage is connected. Your saved roster is available in Team & Roster.</p><button className="button primary" onClick={()=>{setPage("roster");setModal(null)}}>Open roster</button></ModalShell>}
    {modal==="notifications"&&<ModalShell title="Notifications" onClose={()=>setModal(null)}><EmptyState icon={Bell} title="You're all caught up" copy="Roster changes and future match imports will appear here."/></ModalShell>}
    {toast&&<div className="toast">{toast}</div>}
  </Shell>;
}
