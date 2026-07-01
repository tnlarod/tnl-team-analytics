import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const revalidate = 86400;

export async function GET() {
  try {
    let version = "16.13.1";
    let payload: any;
    let source = "riot-live";
    try {
      const versionsResponse = await fetch("https://ddragon.leagueoflegends.com/api/versions.json", {
        next: { revalidate: 86400 },
      });
      if (!versionsResponse.ok) throw new Error();
      const versions: string[] = await versionsResponse.json();
      version = versions[0];
      const championsResponse = await fetch(
        `https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`,
        { next: { revalidate: 86400 } },
      );
      if (!championsResponse.ok) throw new Error();
      payload = await championsResponse.json();
    } catch {
      source = "bundled-fallback";
      const [cachedData, cachedVersion] = await Promise.all([
        readFile(path.join(process.cwd(), "public", "data", "champions.json"), "utf8"),
        readFile(path.join(process.cwd(), "public", "data", "champion-version.txt"), "utf8"),
      ]);
      payload = JSON.parse(cachedData);
      version = cachedVersion.trim();
    }
    const champions = Object.values(payload.data as Record<string, any>)
      .map((champion: any) => ({
        id: champion.id,
        key: champion.key,
        name: champion.name,
        title: champion.title,
        tags: champion.tags,
        image: `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champion.image.full}`,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json({ version, source, champions });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Champion data unavailable." },
      { status: 502 },
    );
  }
}
