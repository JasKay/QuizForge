const assert = require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {transformSync}=require("esbuild");
const {PGlite}=require("@electric-sql/pglite");
function moduleAt(path, aliases={}) {
  const m={exports:{}};
  new Function("require","module","exports",transformSync(readFileSync(path,"utf8"),{loader:"ts",format:"cjs"}).code)(x=>aliases[x]??require(x),m,m.exports);
  return m.exports;
}
(async()=>{
const db=new PGlite();
try {
  const original=moduleAt("lib/guest-duel-storage.ts");
  const storage=moduleAt("lib/discord-duel-auto-storage.ts");
  const auth=moduleAt("lib/discord-duel-auto-auth.ts");
  const app="111111111111111111", guild="222222222222222222", channel="333333333333333333";
  const a="444444444444444444", b="555555555555555555", outsider="666666666666666666";
  const instance="i-123456789-gc-test";
  const wrongInstance="i-123456789-gc-wrong";
  const missingUser="i-123456789-gc-missing";
  const origin="https://"+app+".discordsays.com";
  const codeA="oauth-code-player-a", codeB="oauth-code-player-b", codeO="oauth-code-outsider";
  Object.assign(process.env,{DISCORD_DUEL_AUTO_ENABLED:"1",DISCORD_ACTIVITY_CLIENT_ID:app,DISCORD_DUEL_GUILD_ID:guild,DISCORD_DUEL_CHANNEL_ID:channel,
    DISCORD_DUEL_TESTER_IDS:[a,b].join(","),DISCORD_DUEL_SESSION_KEY:"not-a-real-key-test-fixture-0123456789-12345678",
    DISCORD_DUEL_CLIENT_SECRET:"fixture-client-secret",DISCORD_DUEL_BOT_TOKEN:"fixture-bot-token"});
  const cfg=auth.autoPilotConfig();
  assert.ok(cfg);
  assert.equal(auth.readSeatSession(cfg,auth.createSeatSession(cfg,instance,a,1000),361001),null);
  const cfgMisbound={...cfg,channel:"888888888888888888"};
  const roster={application_id:app,instance_id:instance,location:{kind:"gc",guild_id:guild,channel_id:channel},users:[a,b,outsider]};
  assert.equal(auth.verifyDiscordMembership(cfg,instance,a,roster),true);
  assert.equal(auth.verifyDiscordMembership(cfgMisbound,instance,a,roster),false);
  assert.equal(auth.verifyDiscordMembership(cfg,"fake-activity",a,roster),false);
  assert.equal(auth.verifyDiscordMembership(cfg,instance,outsider,roster),false);
  let dbUses=0, discordUses=0;
  const database=()=>{dbUses++;return {query:(sql,args)=>db.query(sql,args).then(r=>r.rows),transaction:q=>Promise.all(q)};};
  const deck=Array.from({length:10},(_,i)=>({prompt:"Question "+(i+1),subject:"Test",choices:["A","B","C","D"],answerIndex:i%4}));
  const handler=moduleAt("app/api/discord-duel/route.ts",{
    "@/lib/discord-duel-auto-auth":auth,"@/lib/discord-duel-auto-storage":storage,"@/lib/guest-duel-storage":original,
    "@/lib/league-questions":{rankedQuestions:()=>deck},"@/lib/server/db":{database},
  }).POST;
  const ids={[codeA]:a,[codeB]:b,[codeO]:outsider};
  global.fetch=async (url, opts)=>{
    discordUses++;
    assert.ok(url.startsWith("https://discord.com/api/v10/"));
    if(url.endsWith("oauth2/token")){
      assert.equal(opts.body.get("client_id"),app);
      assert.equal(opts.body.get("client_secret"),"fixture-client-secret");
      const id=ids[opts.body.get("code")];
      return id?Response.json({access_token:"access-for-"+id}):Response.json({}, {status:400});
    }
    if(url.endsWith("users/@me"))return Response.json({id:opts.headers.Authorization.slice("Bearer access-for-".length)});
    assert.equal(opts.headers.Authorization,"Bot fixture-bot-token");
    if(url.endsWith("/"+wrongInstance)) return Response.json({...roster,instance_id:wrongInstance,location:{...roster.location,channel_id:"777777777777777777"}});
    if(url.endsWith("/"+missingUser)) return Response.json({...roster,instance_id:missingUser,users:[b]});
    return url.endsWith("/"+instance)?Response.json(roster):Response.json({}, {status:404});
  };
  async function request(data,status=200,from=origin){
    const out=await handler(new Request("https://isolated.example/api/discord-duel",{method:"POST",headers:{"Content-Type":"application/json",Origin:from},body:JSON.stringify(data)}));
    const json=await out.json();
    assert.equal(out.status,status,JSON.stringify(json));
    assert.equal(out.headers.get("Cache-Control"),"no-store, private");
    assert.ok(!JSON.stringify(json).includes("access-for-"));
    return json;
  }
  const enter=(code, i=instance,status=200)=>request({action:"enter",instance:i,code},status);
  await request({action:"enter",instance,code:codeA},403,"https://attacker.example");
  await enter(codeA,wrongInstance,403); await enter(codeA,missingUser,403);
  await enter(codeA,"i-missing-activity",403);await enter(codeO,instance,403);await enter("invalid-oauth-code",instance,401);
  assert.equal(dbUses,0);
  const first=await enter(codeA), duplicate=await enter(codeA);
  assert.equal(first.snapshot.state,"waiting");
  assert.equal(duplicate.snapshot.state,"waiting","same person cannot claim the second seat");
  const second=await enter(codeB);
  assert.equal(second.snapshot.state,"countdown");
  const p=auth.readSeatSession(cfg,first.ticket),q=auth.readSeatSession(cfg,second.ticket);
  assert.equal(p.room,q.room);assert.notEqual(p.seat,q.seat);
  await request({action:"pulse",ticket:first.ticket.replace(/^[A-Z]/,"Z")+"X"},404);
  const startDiscordUses=discordUses;
  for(let t=0;t<10;t++){
    await db.query("update buzzer.guest_duel_rooms set opens=clock_timestamp()-$1::int*interval '1 second' where id=$2",[t*15+1,p.room]);
    const get=(ticket)=>request({action:"pulse",ticket});
    const [x,y]=await Promise.all([get(first.ticket),get(second.ticket)]);
    assert.deepEqual(x.snapshot.question,y.snapshot.question);
    assert.equal(x.snapshot.index,t);
    assert.equal(x.snapshot.question.answerIndex,undefined);
    await request({action:"answer",ticket:first.ticket,turn:t,choice:t%4});
    await request({action:"answer",ticket:second.ticket,turn:t,choice:(t+1)%4});
  }
  await db.query("update buzzer.guest_duel_rooms set opens=clock_timestamp()-interval '151 seconds' where id=$1",[p.room]);
  const x=(await request({action:"pulse",ticket:first.ticket})).snapshot;
  const y=(await request({action:"pulse",ticket:second.ticket})).snapshot;
  assert.equal(x.state,"finished");assert.equal(x.you,y.other);assert.ok(x.you>1000);assert.equal(x.other,0);
  assert.equal(discordUses,startDiscordUses,"per-answer polling uses the short server ticket instead of Discord tokens");
  console.log("PASS: server-verified Discord roster, private pilot isolation, duplicate-seat prevention, and matched scores over ten rounds.");
} finally {await db.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
