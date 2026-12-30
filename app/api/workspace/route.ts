import { NextRequest, NextResponse } from "next/server";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { cloudWorkspaceConfigured, readCloudWorkspace, writeCloudWorkspace } from "../../../lib/supabase-workspace";

const dataDirectory=path.join(process.cwd(),".app-data");
const workspaceFile=path.join(dataDirectory,"workspace.json");
const workspaceRuntime=globalThis as typeof globalThis&{__tnlWorkspaceWriteQueue?:Promise<void>};
workspaceRuntime.__tnlWorkspaceWriteQueue||=Promise.resolve();

function mergeTeam(existing:any,incoming:any){
  if(!existing?.players)return incoming;
  const storedById=new Map(existing.players.map((player:any)=>[player.id,player]));
  return {...incoming,players:incoming.players.map((player:any)=>{
    const stored:any=storedById.get(player.id);
    if(!stored?.stats||!player.stats)return player;
    const recent=[...(player.stats.summary?.recent||[]),...(stored.stats.summary?.recent||[])]
      .filter((match:any,index:number,array:any[])=>array.findIndex(other=>other.matchId===match.matchId)===index)
      .sort((a:any,b:any)=>b.playedAt-a.playedAt);
    const oldestCursor=recent.length?Math.floor(Math.min(...recent.map((match:any)=>match.playedAt))/1000)-1:undefined;
    const cursorCandidates=[player.stats.backfill?.endTime,stored.stats.backfill?.endTime,oldestCursor].filter((value:any)=>Number.isFinite(Number(value))&&Number(value)>0).map(Number);
    const backfill={...(stored.stats.backfill||{}),...(player.stats.backfill||{}),endTime:cursorCandidates.length?Math.min(...cursorCandidates):undefined,complete:Boolean(stored.stats.backfill?.complete||player.stats.backfill?.complete)};
    const syncedAt=new Date(player.stats.syncedAt||0)>=new Date(stored.stats.syncedAt||0)?player.stats.syncedAt:stored.stats.syncedAt;
    return {...player,stats:{...stored.stats,...player.stats,syncedAt,backfill,summary:{...stored.stats.summary,...player.stats.summary,recent}}};
  })};
}

export async function GET(){
  try{
    const cloud=cloudWorkspaceConfigured()?await readCloudWorkspace():null;
    const saved=cloud?{team:cloud.team,savedAt:cloud.savedAt}:JSON.parse(await readFile(workspaceFile,"utf8"));
    const normalized={...saved,team:mergeTeam(saved.team,saved.team)};
    if(JSON.stringify(normalized.team)!==JSON.stringify(saved.team)){
      const writeTask=workspaceRuntime.__tnlWorkspaceWriteQueue!.then(async()=>{
        await mkdir(dataDirectory,{recursive:true});
        const temporaryFile=`${workspaceFile}.${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`;
        await writeFile(temporaryFile,JSON.stringify(normalized),"utf8");
        await rename(temporaryFile,workspaceFile);
        if(cloudWorkspaceConfigured())await writeCloudWorkspace(normalized.team,normalized.savedAt||new Date().toISOString());
      });
      workspaceRuntime.__tnlWorkspaceWriteQueue=writeTask.catch(()=>{});
      await writeTask;
    }
    return NextResponse.json(normalized);
  }catch{
    return NextResponse.json({team:null,savedAt:null});
  }
}

export async function POST(request:NextRequest){
  try{
    const team=await request.json();
    if(!team||typeof team!=="object"||!Array.isArray(team.players))return NextResponse.json({error:"Invalid workspace payload."},{status:400});
    const savedAt=new Date().toISOString();
    const writeTask=workspaceRuntime.__tnlWorkspaceWriteQueue!.then(async()=>{
      await mkdir(dataDirectory,{recursive:true});
      let existingTeam:any=null;
      try{existingTeam=JSON.parse(await readFile(workspaceFile,"utf8")).team}catch{}
      const saved={team:mergeTeam(existingTeam,team),savedAt};
      const temporaryFile=`${workspaceFile}.${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`;
      await writeFile(temporaryFile,JSON.stringify(saved),"utf8");
      await rename(temporaryFile,workspaceFile);
      if(cloudWorkspaceConfigured())await writeCloudWorkspace(saved.team,savedAt);
    });
    workspaceRuntime.__tnlWorkspaceWriteQueue=writeTask.catch(()=>{});
    await writeTask;
    return NextResponse.json({saved:true,savedAt,storage:cloudWorkspaceConfigured()?"supabase":"local"});
  }catch(error){
    return NextResponse.json({error:error instanceof Error?error.message:"Workspace save failed."},{status:500});
  }
}
