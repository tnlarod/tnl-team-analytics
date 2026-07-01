import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const revalidate = 86400;

export async function GET() {
  try {
    const [itemsRaw, spellsRaw, runesRaw, versionRaw] = await Promise.all([
      readFile(path.join(process.cwd(), "public", "data", "items.json"), "utf8"),
      readFile(path.join(process.cwd(), "public", "data", "summoner.json"), "utf8"),
      readFile(path.join(process.cwd(), "public", "data", "runesReforged.json"), "utf8"),
      readFile(path.join(process.cwd(), "public", "data", "champion-version.txt"), "utf8"),
    ]);
    const itemsPayload = JSON.parse(itemsRaw);
    const spellsPayload = JSON.parse(spellsRaw);
    const runeStyles = JSON.parse(runesRaw);
    const version = versionRaw.trim();
    const items = Object.fromEntries(Object.entries(itemsPayload.data).map(([id, item]: [string, any]) => [id, {
      id:Number(id),name:item.name,description:item.plaintext,
      image:`https://ddragon.leagueoflegends.com/cdn/${version}/img/item/${item.image.full}`,
    }]));
    const spells = Object.fromEntries(Object.values(spellsPayload.data as Record<string, any>).map((spell:any) => [String(spell.key), {
      id:Number(spell.key),name:spell.name,description:spell.description,
      image:`https://ddragon.leagueoflegends.com/cdn/${version}/img/spell/${spell.image.full}`,
    }]));
    const runes:Record<string,any> = {};
    for (const style of runeStyles) {
      runes[String(style.id)]={id:style.id,name:style.name,image:`https://ddragon.leagueoflegends.com/cdn/img/${style.icon}`};
      for (const slot of style.slots) for (const rune of slot.runes) {
        runes[String(rune.id)]={id:rune.id,name:rune.name,description:rune.longDesc,image:`https://ddragon.leagueoflegends.com/cdn/img/${rune.icon}`};
      }
    }
    return NextResponse.json({version,items,spells,runes});
  } catch (error) {
    return NextResponse.json({error:error instanceof Error?error.message:"Game data unavailable."},{status:500});
  }
}
