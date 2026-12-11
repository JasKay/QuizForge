import { autoPilotConfig, createSeatSession, readSeatSession, validDiscordInstance, verifyDiscordMembership } from "@/lib/discord-duel-auto-auth";
import { discordAutoSchema } from "@/lib/discord-duel-auto-storage";
import { guestDuelSchema } from "@/lib/guest-duel-storage";
import { rankedQuestions } from "@/lib/league-questions";
import { database } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (payload: object, status = 200) => Response.json(payload,{status,headers:{"Cache-Control":"no-store, private"}});
let schema: Promise<unknown> | undefined;
function ready() {
  const db = database();
  return schema ||= db.transaction([
    db.query("select pg_advisory_xact_lock(761544213)"), db.query("create schema if not exists buzzer"),
    ...[...guestDuelSchema,...discordAutoSchema].map(s=>db.query(s)),
  ]).catch(e=>{ schema=undefined; throw e; });
}
async function body(req: Request) {
  const reader = req.body?.getReader();
  if (!reader || (req.headers.get("content-type") || "").split(";")[0] !== "application/json") return null;
  const decoder = new TextDecoder();
  let text = "", length = 0;
  try {
    for (;;) {
      const {value,done}=await reader.read();
      if(done)break;
      if((length+=value.byteLength)>4000){void reader.cancel().catch(()=>undefined);return null;}
      text+=decoder.decode(value,{stream:true});
    }
    const obj=JSON.parse(text+decoder.decode());
    return !obj || typeof obj!=="object" || Array.isArray(obj) ? null : obj as Record<string,unknown>;
  } catch { return null; }
}
async function discord(url:string, init:RequestInit) {
  return fetch("https://discord.com/api/v10/"+url, {...init,cache:"no-store",signal:AbortSignal.timeout(6000),redirect:"error"});
}
export async function POST(req:Request) {
  const cfg=autoPilotConfig();
  if (!cfg) return reply({error:"This Activity is not available here."},404);
  if (req.headers.get("origin")!=="https://"+cfg.app+".discordsays.com") return reply({error:"Open the game in Discord."},403);
  const b=await body(req);
  if (!b) return reply({error:"Invalid request."},400);
  try {
    if(b.action==="enter") {
      if(!validDiscordInstance(b.instance) || typeof b.code!=="string" || !/^[A-Za-z0-9_-]{10,256}$/.test(b.code))
        return reply({error:"Reopen the Activity and try again."},400);
      const [tokens, roster] = await Promise.all([
        discord("oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
          body:new URLSearchParams({client_id:cfg.app,client_secret:cfg.secret,grant_type:"authorization_code",code:b.code})}),
        discord("applications/"+cfg.app+"/activity-instances/"+encodeURIComponent(b.instance),{headers:{Authorization:"Bot "+cfg.bot}}),
      ]);
      if(roster.status===404) return reply({error:"That Discord Activity has ended. Open it again."},403);
      if(roster.status===429 || tokens.status===429) return reply({error:"Discord is busy. Try again shortly."},503);
      if(!roster.ok) return reply({error:"The private Activity could not be verified."},503);
      if(!tokens.ok) return reply({error:"Discord could not authorize this attempt. Try again."},401);
      const access=(await tokens.json()).access_token;
      if(typeof access!=="string" || access.length>1024) return reply({error:"Discord could not authorize this attempt."},401);
      const me=await discord("users/@me",{headers:{Authorization:"Bearer "+access}});
      if(!me.ok) return reply({error:"Discord could not verify your account."},401);
      const user=(await me.json()).id;
      if(typeof user!=="string" || !verifyDiscordMembership(cfg,b.instance,user,await roster.json()))
        return reply({error:"You must be an invited player in this Discord Activity."},403);
      const ticket=createSeatSession(cfg,b.instance,user), session=readSeatSession(cfg,ticket)!;
      await ready();
      const [row]=await database().query("select buzzer.discord_duel_attach($1,$2,$3) as snapshot",
        [session.room,session.seat,JSON.stringify(rankedQuestions(session.room,10))]);
      const snapshot=row.snapshot as {state:string};
      if(snapshot.state==="full"||snapshot.state==="busy"||snapshot.state==="missing") return reply({error:"This duel is unavailable. Close and reopen the Activity."},409);
      return reply({ticket,snapshot});
    }
    const session=readSeatSession(cfg,b.ticket);
    if (!session) return reply({error:"This session ended. Reopen the Activity and play again."},404);
    if (b.action!=="pulse"&&b.action!=="answer") return reply({error:"Invalid action."},400);
    if(b.action==="answer"&&(!Number.isInteger(b.turn)||Number(b.turn)<0||Number(b.turn)>9||!Number.isInteger(b.choice)||Number(b.choice)<0||Number(b.choice)>3))
      return reply({error:"Invalid answer."},400);
    await ready();
    const [row]=await database().query("select buzzer.guest_duel_action($1,$2,$3,$4,$5,$6) as snapshot",
      [session.room,session.seat,b.action,null,b.action==="answer"?b.turn:null,b.action==="answer"?b.choice:null]);
    const snapshot=row.snapshot as {state:string};
    if(snapshot.state==="missing"||snapshot.state==="invalid") return reply({error:"This session ended. Reopen the Activity and play again."},404);
    if(snapshot.state==="late") return reply({error:"That question closed."},409);
    return reply({snapshot});
  } catch { return reply({error:"Discord Friend Duel is temporarily unavailable."},503); }
}
