export type CompStyle = "Teamfight" | "Hard Dive" | "Pick" | "Poke / Siege" | "Split Push";

export const STYLE_META: Record<CompStyle,{short:string;description:string}> = {
  Teamfight:{short:"5V5",description:"Layer engage, area control, protection, and sustained damage in grouped fights."},
  "Hard Dive":{short:"DIVE",description:"Commit onto priority targets with fast back-line access and layered follow-up."},
  Pick:{short:"PICK",description:"Create number advantages through catches, vision denial, and long-range initiation."},
  "Poke / Siege":{short:"POKE",description:"Control space, soften targets from range, and pressure towers before committing."},
  "Split Push":{short:"1-3-1",description:"Create side-lane pressure and force the opponent to answer multiple map threats."},
};

const pools:Record<CompStyle,Set<string>>={
  Teamfight:new Set("Alistar Amumu Anivia Annie Aphelios AurelionSol Azir Braum Brand Cassiopeia Chogath Diana Fiddlesticks Galio Gangplank Gnar Gragas Hwei Illaoi JarvanIV Jinx Karthus Kennen Lillia Lissandra Lulu Malphite Maokai MissFortune Mordekaiser Morgana Nami Neeko Nilah Nunu Olaf Orianna Ornn Rakan Rell Renata Rumble Sejuani Seraphine Sett Shyvana Sion Sona Swain Syndra TahmKench Taric Twitch Varus Velkoz Viktor Vladimir Volibear Wukong Xayah Yasuo Yone Zac Zyra".split(" ")),
  "Hard Dive":new Set("Akali Ambessa Briar Camille Diana Ekko Elise Evelynn Fizz Galio Gragas Hecarim Irelia JarvanIV Jax Kaisa Katarina Kayn Kennen Khazix Kled Leblanc LeeSin Leona Lillia Malphite Naafiri Nocturne Olaf Pantheon Qiyana Rakan RekSai Renekton Rengar Samira Sejuani Sylas Talon Tristana Tryndamere Vi Viego Vladimir Volibear Wukong XinZhao Yasuo Yone Zac Zed".split(" ")),
  Pick:new Set("Ahri Ashe Bard Blitzcrank Caitlyn Elise Evelynn Fiddlesticks Gragas Jhin Khazix Leblanc LeeSin Leona Lissandra Lux Malzahar Maokai Morgana Nautilus Neeko Nidalee Nocturne Pantheon Poppy Pyke Qiyana Rakan Rell Renata Rengar Sejuani Seraphine Skarner Syndra TahmKench Taliyah Thresh TwistedFate Varus Veigar Vi Zoe Zyra".split(" ")),
  "Poke / Siege":new Set("Ahri Ashe Azir Caitlyn Corki Ezreal Jayce Jhin Karma KogMaw Lux Milio MissFortune Nidalee Orianna Seraphine Smolder Sona Taliyah Tristana Varus Velkoz Viktor Xerath Ziggs Zoe Zyra Hwei".split(" ")),
  "Split Push":new Set("Akali Ambessa Camille Darius Fiora Gangplank Garen Gwen Illaoi Irelia Jax Jayce Kayle Kennen Kled Mordekaiser Nasus Olaf Quinn Renekton Riven Sett Shen Singed Sion Trundle Tryndamere TwistedFate Udyr Vayne Yorick".split(" ")),
};

const specialistWeights:Partial<Record<string,Partial<Record<CompStyle,number>>>>={
  Fiora:{"Split Push":3},Jax:{"Split Push":3},Camille:{"Split Push":3,"Hard Dive":2},Tryndamere:{"Split Push":3},Yorick:{"Split Push":3},
  Orianna:{Teamfight:3},Seraphine:{Teamfight:3,"Poke / Siege":2},Amumu:{Teamfight:3},Malphite:{Teamfight:3,"Hard Dive":2},
  Nocturne:{"Hard Dive":3,Pick:2},Vi:{"Hard Dive":3,Pick:2},Akali:{"Hard Dive":3},
  Jayce:{"Poke / Siege":3,"Split Push":2},Xerath:{"Poke / Siege":3},Ziggs:{"Poke / Siege":3},
  Ashe:{Pick:3,"Poke / Siege":2},Jhin:{Pick:3,"Poke / Siege":2},Blitzcrank:{Pick:3},Thresh:{Pick:3},
};

export type ClassifiedComp={
  key:string;label:string;primary:CompStyle;secondary:CompStyle|null;confidence:number;
  scores:Record<CompStyle,number>;contributors:Record<CompStyle,string[]>;description:string;
};

export function classifyComposition(champions:string[]):ClassifiedComp {
  const styles=Object.keys(STYLE_META) as CompStyle[];
  const scores=Object.fromEntries(styles.map(style=>[style,0])) as Record<CompStyle,number>;
  const contributors:Record<CompStyle,string[]>={Teamfight:[],"Hard Dive":[],Pick:[],"Poke / Siege":[],"Split Push":[]};
  champions.forEach(champion=>styles.forEach(style=>{
    if(pools[style].has(champion)){scores[style]+=2;contributors[style].push(champion)}
    const specialist=specialistWeights[champion]?.[style]||0;if(specialist)scores[style]+=specialist;
  }));
  const ranked=styles.sort((a,b)=>scores[b]-scores[a]);
  const primary=ranked[0];const runnerUp=ranked[1];
  const secondary=scores[runnerUp]>=4&&scores[runnerUp]>=scores[primary]*.78?runnerUp:null;
  const label=secondary?`${primary} + ${secondary}`:primary;
  const confidence=Math.min(96,Math.round(48+scores[primary]*4+(secondary?4:0)));
  const core=contributors[primary].slice(0,3);
  const description=core.length?`${core.join(", ")} provide the clearest ${primary.toLowerCase()} signals. ${STYLE_META[primary].description}`:`Balanced lineup with no strong specialist signal. ${STYLE_META[primary].description}`;
  return {key:label,label,primary,secondary,confidence,scores,contributors,description};
}
