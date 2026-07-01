export const D = "https://ddragon.leagueoflegends.com/cdn/16.13.1/img/champion/";
const assetKey = (name: string) => name === "Wukong" ? "MonkeyKing" : name;
export const S = (name: string, skin = 0) => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${assetKey(name)}_${skin}.jpg`;
export const I = (name: string) => `${D}${assetKey(name)}.png`;
export const P = (profileIconId?: number) => profileIconId
  ? `https://ddragon.leagueoflegends.com/cdn/16.13.1/img/profileicon/${profileIconId}.png`
  : "/brand/tnl-avatar.png";

export const champions = [
  { id:"Orianna", name:"Orianna", role:"Mid", games:31, wr:71, pick:34, ban:22 },
  { id:"Wukong", name:"Wukong", role:"Jungle", games:27, wr:67, pick:30, ban:18 },
  { id:"Kaisa", name:"Kai'Sa", role:"Bot", games:25, wr:64, pick:28, ban:26 },
  { id:"Rakan", name:"Rakan", role:"Support", games:23, wr:70, pick:25, ban:41 },
  { id:"Renekton", name:"Renekton", role:"Top", games:21, wr:62, pick:23, ban:17 },
  { id:"Jinx", name:"Jinx", role:"Bot", games:18, wr:39, pick:20, ban:31 },
  { id:"Aurora", name:"Aurora", role:"Mid", games:15, wr:27, pick:17, ban:54 },
  { id:"Nautilus", name:"Nautilus", role:"Support", games:14, wr:43, pick:15, ban:19 },
];

export const trend = [
  {m:"W1",win:54,gold:-120},{m:"W2",win:58,gold:80},{m:"W3",win:55,gold:210},{m:"W4",win:62,gold:340},
  {m:"W5",win:66,gold:610},{m:"W6",win:63,gold:450},{m:"W7",win:68,gold:720},{m:"W8",win:71,gold:860},
];

export const matches = [
  { result:"WIN", opponent:"Northstar", comp:["Renekton","Wukong","Orianna","Kaisa","Rakan"], score:"18 – 9", side:"BLUE", length:"29:14", date:"2h ago" },
  { result:"WIN", opponent:"Apex Five", comp:["KSante","Sejuani","Azir","Ezreal","Nautilus"], score:"14 – 7", side:"RED", length:"32:41", date:"Yesterday" },
  { result:"LOSS", opponent:"Solstice", comp:["Gnar","Vi","Ahri","Jinx","Rell"], score:"8 – 17", side:"RED", length:"27:08", date:"Jun 22" },
  { result:"WIN", opponent:"Vanguard", comp:["Ornn","Wukong","Orianna","Kaisa","Rakan"], score:"22 – 12", side:"BLUE", length:"31:22", date:"Jun 21" },
  { result:"WIN", opponent:"Cerberus", comp:["Renekton","Maokai","Syndra","Aphelios","Thresh"], score:"16 – 11", side:"BLUE", length:"34:06", date:"Jun 20" },
];

export const compositions = [
  {name:"Wombo Teamfight", type:"TEAMFIGHT", picks:["Renekton","Wukong","Orianna","Kaisa","Rakan"], games:14, wr:79, strength:"5v5 engage"},
  {name:"Front-to-Back", type:"SCALING", picks:["Ornn","Sejuani","Azir","Aphelios","Thresh"], games:11, wr:64, strength:"Late game"},
  {name:"Pick & Collapse", type:"PICK", picks:["KSante","Vi","Ahri","Jhin","Nautilus"], games:9, wr:56, strength:"Mid control"},
  {name:"1-3-1 Pressure", type:"SPLIT PUSH", picks:["Jax","LeeSin","TwistedFate","Ezreal","Rakan"], games:7, wr:43, strength:"Side lanes"},
];

export const players = [
  {name:"Atlas", riot:"Atlas#ACE", role:"TOP", champ:"Renekton"},
  {name:"Nova", riot:"Nova#JG1", role:"JUNGLE", champ:"Wukong"},
  {name:"Lumen", riot:"Lumen#MID", role:"MID", champ:"Orianna"},
  {name:"Vexel", riot:"Vexel#ADC", role:"BOT", champ:"Kaisa"},
  {name:"Morrow", riot:"Morrow#SUP", role:"SUPPORT", champ:"Rakan"},
];
