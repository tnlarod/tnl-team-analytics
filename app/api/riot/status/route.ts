import { NextResponse } from "next/server";

export async function GET() {
  const globalRiot=globalThis as typeof globalThis&{__tnlRiotRuntime?:{cache?:Map<string,unknown>;inflight?:Map<string,unknown>;blockedUntil?:number;lastSuccessAt?:number;lastErrorAt?:number;lastErrorStatus?:number}};
  const runtime=globalRiot.__tnlRiotRuntime;
  return NextResponse.json({configured:Boolean(process.env.RIOT_API_KEY),activeRequests:runtime?.inflight?.size||0,cachedRequests:runtime?.cache?.size||0,blockedUntil:runtime?.blockedUntil||0,lastSuccessAt:runtime?.lastSuccessAt||null,lastErrorAt:runtime?.lastErrorAt||null,lastErrorStatus:runtime?.lastErrorStatus||null});
}
