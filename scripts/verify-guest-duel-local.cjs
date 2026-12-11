
// Run from the patch checkout: node scripts/verify-guest-duel-local.cjs
// No production credentials, real network services, or fixture database provisioning are used.
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const root = resolve(__dirname, "..");
process.chdir(root);
const read = (path) => readFileSync(resolve(root, path), "utf8");
const discordAuto = process.argv.includes("--discord-auto");
const discordMode = discordAuto || process.argv.includes("--discord");
const discordId = "123456789012345678";
const discordOrigin = "https://" + discordId + ".discordsays.com";
const pilotKey = "private-local-test-fixture-not-a-secret";
const discordInstance="i-local-fixture-activity", users={a:"444444444444444444",b:"555555555555555555"};
const discordUI = read("app/arcade/discord-duel/discord-duel.tsx")
  .replace('"use client";','')
  .replace('import { useEffect, useState } from "react";','')
  .replace(/^import GuestDuel[^;]*;/m,'')
  .replace('export default function DiscordDuel','function DiscordDuel');
const ui = read("app/arcade/guest-duel/guest-duel.tsx");
const api = read("app/api/guest-duel/route.ts");
const sql = read("lib/guest-duel-storage.ts").replace("export const", "const").replace("] as const;", "];");
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const esbuild = require("esbuild");
const { compile } = require("@tailwindcss/node");
const { PGlite } = require("@electric-sql/pglite");
const { chromium } = require("playwright");

(async () => {
  let browser, server, db;
  try {
    db = new PGlite();
    const guestDuelSchema = new Function(sql + ";return guestDuelSchema")();
    await db.exec("create schema buzzer");
    for (const statement of guestDuelSchema) await db.exec(statement);
    const fixture = Array.from({length:10}, (_, i) => ({
      prompt: "Local duel question " + (i + 1) + ": Which answer is correct?",
      choices: ["Alpha", "Bravo", "Charlie", "Delta"], subject: "General", answerIndex: i % 4
    }));
    const apiCode = (await esbuild.transform(api, {loader:"ts",format:"cjs"})).code;
    const apiModule = {exports:{}};
    class AppError extends Error { constructor(message,status=400){super(message);this.status=status;} }
    const database = () => ({query:(...q)=>db.query(...q).then(r=>r.rows),transaction:queries=>Promise.all(queries)});
    const deps = {
      "@/lib/server/account": {
        AppError, privateHeaders:{"Cache-Control":"private, no-store"},
        readAction: async req => {
          if(req.headers.get("origin")!==new URL(req.url).origin) throw new AppError("Invalid origin",403);
          const raw=await req.text();
          if(raw.length>8192) throw new AppError("Too large",413);
          return JSON.parse(raw);
        },
        apiError: e => Response.json({error:e.message},{status:e.status??503})
      },
      "@/lib/server/db":{database},
      "@/lib/guest-duel-storage":{guestDuelSchema},
      "@/lib/league-questions":{rankedQuestions:()=>fixture}
    };
    process.env.GUEST_DUEL_ENABLED=discordMode ? "0" : "1";
    process.env.DISCORD_DUEL_ENABLED=discordMode ? "1" : "0";
    process.env.DISCORD_ACTIVITY_CLIENT_ID=discordId;
    process.env.DISCORD_DUEL_PILOT_KEY=pilotKey;
    new Function("require","module","exports",apiCode)(x=>deps[x]??require(x),apiModule,apiModule.exports);
    let autoPOST;
    if(discordAuto){
      function load(path,aliases={}){
        const m={exports:{}};
        const code=esbuild.transformSync(read(path),{loader:"ts",format:"cjs"}).code;
        new Function("require","module","exports",code)(n=>aliases[n]??require(n),m,m.exports);
        return m.exports;
      }
      const autoAuth=load("lib/discord-duel-auto-auth.ts");
      const autoStorage=load("lib/discord-duel-auto-storage.ts");
      const guild="222222222222222222",channel="333333333333333333";
      Object.assign(process.env,{
        DISCORD_DUEL_AUTO_ENABLED:"1",DISCORD_DUEL_ENABLED:"0",DISCORD_DUEL_GUILD_ID:guild,DISCORD_DUEL_CHANNEL_ID:channel,
        DISCORD_DUEL_TESTER_IDS:Object.values(users).join(","),DISCORD_DUEL_SESSION_KEY:"auto-qa-key-with-valid-length-not-a-secret-123",
        DISCORD_DUEL_CLIENT_SECRET:"local-testing-only",DISCORD_DUEL_BOT_TOKEN:"local-testing-only"
      });
      const originalFetch=global.fetch;
      global.fetch=async(url,opts)=>{
        if(!String(url).startsWith("https://discord.com/api/v10/")) return originalFetch(url,opts);
        if(String(url).endsWith("/oauth2/token")){
          const id=users[opts.body.get("code").slice(-1)];
          return id?Response.json({access_token:id}):Response.json({}, {status:401});
        }
        if(String(url).endsWith("/users/@me")) return Response.json({id:opts.headers.Authorization.slice(7)});
        if(String(url).endsWith("/"+discordInstance))
          return Response.json({application_id:discordId,instance_id:discordInstance,location:{kind:"gc",guild_id:guild,channel_id:channel},users:Object.values(users)});
        return Response.json({}, {status:404});
      };
      autoPOST=load("app/api/discord-duel/route.ts",{...deps,"@/lib/discord-duel-auto-auth":autoAuth,"@/lib/discord-duel-auto-storage":autoStorage}).POST;
    }
    const component=ui.replace('import Link from "next/link";','const Link = ({children,...props}:any) => <a {...props}>{children}</a>;');
    const bundle=await esbuild.build({
      stdin:{contents:component+(discordMode ? discordUI : "")+'\nimport { createRoot } from "react-dom/client"; createRoot(document.getElementById("root")!).render('+(discordMode ? '<DiscordDuel clientId="'+discordId+'" auto={'+discordAuto+'} />' : '<GuestDuel />')+');',
        resolveDir:process.cwd(),loader:"tsx"}, bundle:true,write:false,jsx:"automatic",define:{"process.env.NODE_ENV":'"production"'}
    });
    const cssCompiler=await compile('@import "tailwindcss" source(none); body{margin:0;font-family:system-ui} input{min-height:50px;width:100%;background:white;border-radius:12px;padding:10px} a{color:inherit}',{base:process.cwd(),onDependency(){}});
    const candidates=[...new Set([...(ui+(discordMode ? discordUI : "")).matchAll(/"([^"\n]+)"/g)].flatMap(m=>m[1].trim().split(/\s+/)))];
    const css=cssCompiler.build(candidates);
    const pagePath=discordMode ? "/arcade/discord-duel" : "/arcade/guest-duel";
    let base;
    server=createServer(async(req,res)=>{
      try {
        const url=new URL(req.url,base);
        if (url.pathname==="/mock-discord") {
          res.setHeader("Content-Type","text/html");
          res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><iframe title="Discord Activity" src="'+discordOrigin+pagePath+(discordAuto ? '?testSeat='+(url.searchParams.get('seat')==="b"?"b":"a") : '')+'" style="position:fixed;inset:0;border:0;width:100%;height:100%"></iframe>'); return;
        }
        if (url.pathname==="/discord-activity-sdk.js") {
          res.setHeader("Content-Type","application/javascript");
          res.end("window.TriviaDiscordSDK=class { constructor(id){ if (id!=='"+discordId+"') throw Error('Unexpected app'); this.instanceId='"+discordInstance+"'; this.commands={authorize:async()=>({code:'local-discord-oauth-'+new URLSearchParams(location.search).get('testSeat')})}; } ready(){ return Promise.resolve(); } close(){} };"); return;
        }
        if(url.pathname===pagePath){
          res.setHeader("Content-Type","text/html");
          res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Local Friend Duel</title><link rel="stylesheet" href="/test.css"><div id="root"></div><script src="/bundle.js"></script>');return;
        }
        if(url.pathname==="/test.css"){res.setHeader("Content-Type","text/css");res.end(css);return;}
        if(url.pathname==="/bundle.js"){res.setHeader("Content-Type","application/javascript");res.end(bundle.outputFiles[0].text);return;}
        if((url.pathname==="/api/guest-duel" || (autoPOST && url.pathname==="/api/discord-duel")) &&req.method==="POST"){
          let chunks=[];for await(const chunk of req) chunks.push(chunk);
          const out=await (url.pathname==="/api/discord-duel"?autoPOST:apiModule.exports.POST)(new Request(url,{method:"POST",headers:req.headers,body:Buffer.concat(chunks)}));
          res.statusCode=out.status;out.headers.forEach((v,k)=>res.setHeader(k,v));res.end(await out.text());return;
        }
        res.statusCode=404;res.end("Not found");
      } catch(e){console.error(e);res.statusCode=500;res.end("Harness error");}
    });
    await new Promise((resolve,reject)=>{server.once("error",reject); server.listen(0,"127.0.0.1",resolve);});
    base="http://127.0.0.1:"+server.address().port;
    console.log("Local in-memory game server ready; launching Chromium.");
    browser=await chromium.launch({
      ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : require("node:fs").existsSync("/usr/bin/chromium") ? {executablePath:"/usr/bin/chromium"} : {}),
      timeout:15000,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--renderer-process-limit=2"]
    });
    console.log("Chromium launched:",browser.version());
    const ctxA=await browser.newContext({viewport:{width:1440,height:900}});
    const ctxB=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
    if (discordMode) {
      const checks = [
        [discordOrigin, undefined, 404], ["https://example.com", pilotKey, 403],
        ["https://987654321098765432.discordsays.com", pilotKey, 403],
        [discordOrigin, "wrong-key", 403], [discordOrigin,pilotKey,200],
      ];
      for (const [origin,key,status] of discordAuto ? [] : checks) {
        const r = await fetch(base+"/api/guest-duel",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json",...(key?{"X-Trivia-Discord-Pilot":key}:{})},body:'{"action":"pilot-check"}'});
        assert.equal(r.status,status);
      }
      for(const ctx of [ctxA,ctxB]) await ctx.route(discordOrigin+"/**",async (route) => {
        const req = route.request();
        const url = new URL(req.url());
        const response = await route.fetch({url:base+url.pathname+url.search,headers:{...(await req.allHeaders()),host:new URL(base).host,...(req.method()==="POST"?{origin:discordOrigin}:{})}});
        await route.fulfill({response});
      });
    }
    const pageA=await ctxA.newPage(), pageB=await ctxB.newPage();
    let a=pageA,b=pageB;
    a.setDefaultTimeout(8000); b.setDefaultTimeout(8000);
    const pageErrors=[];
    for(const page of [a,b]) page.on("pageerror",error=>pageErrors.push(error.message));
    if (discordMode) {
      await pageA.goto(base+pagePath);
      await pageA.getByText("Open Trivia Clan from Discord’s Activity Launcher.").waitFor();
      await Promise.all([pageA.goto(base+"/mock-discord?seat=a"),pageB.goto(base+"/mock-discord?seat=b")]);
      a=pageA.frame({url:discordOrigin+pagePath+(discordAuto?"?testSeat=a":"")});
      b=pageB.frame({url:discordOrigin+pagePath+(discordAuto?"?testSeat=b":"")});
      assert.ok(a&&b);
      for(const frame of discordAuto ? [] : [a,b]) {
        await frame.getByLabel("Private pilot key").fill(pilotKey);
        await frame.getByRole("button",{name:"Enter pilot"}).click();
        await frame.getByRole("heading",{name:"Challenge a friend"}).waitFor();
      }
    } else await a.goto(base+pagePath);
    let room;
    if(discordAuto) {
      for(const frame of [a,b]) {
        assert.equal(await frame.getByLabel("Private pilot key").count(),0);
        assert.equal(await frame.getByRole("textbox",{name:"Have an invite code?"}).count(),0);
      }
      await a.getByRole("button",{name:"Play Friend Duel"}).click();
      await a.getByRole("heading",{name:"Waiting for your friend"}).waitFor();
      await b.getByRole("button",{name:"Play Friend Duel"}).tap();
      const rows=await db.query("select id from buzzer.guest_duel_rooms");
      assert.equal(rows.rows.length,1);
      room=rows.rows[0].id;
    } else {
    await a.getByRole("button",{name:"Create private room"}).click();
    const invite=await a.getByRole("textbox",{name:discordMode?"Private room code":"Private invite link"}).inputValue();
    room=discordMode ? invite : new URL(invite).hash.slice(6);
    assert.match(room,/^[a-f0-9-]{36}$/);
    if(discordMode) {
      await b.getByRole("textbox",{name:"Have an invite code?"}).fill(room);
      assert.equal(await a.getByRole("link",{name:"Back to Trivia Clan"}).count(),0);
    } else {
      assert.equal(new URL(invite).search,"");
      await b.goto(invite);
      await b.waitForURL(base+pagePath);
      assert.equal(await b.getByRole("textbox",{name:"Have an invite code?"}).inputValue(),room);
    }
    await b.getByRole("button",{name:"Join room"}).tap();
    }
    await Promise.all([a.getByRole("heading",{name:"Get ready"}).waitFor(),b.getByRole("heading",{name:"Get ready"}).waitFor()]);
    assert.deepEqual(await ctxA.cookies(),[]);
    assert.deepEqual(await ctxB.cookies(),[]);
    console.log(discordAuto ? "PASS: two Discord frames needed only the Play button, no key or code." : discordMode ? "PASS: authenticated private pilot, two simulated Discord frames joined by room code, no cookies." : "PASS: independent desktop and touch-mobile Chrome sessions created/joined with a fragment-only invite and no cookies.");
    const clock=async(seconds)=>db.query("update buzzer.guest_duel_rooms set opens=clock_timestamp()-$1::int*interval '1 second' where id=$2",[seconds,room]);
    const findAnswers=p=>p.getByRole("button",{name:/^(Alpha|Bravo|Charlie|Delta)$/});
    for(let i=0;i<10;i++){
      await clock(i*15+1);
      const title=fixture[i].prompt;
      await Promise.all([a.getByRole("heading",{name:title,exact:true}).waitFor({timeout:5000}),b.getByRole("heading",{name:title,exact:true}).waitFor({timeout:5000})]);
      assert.deepEqual(await findAnswers(a).allTextContents(),await findAnswers(b).allTextContents());
      const width=await b.evaluate(()=>({window:innerWidth,doc:document.documentElement.scrollWidth}));
      assert.deepEqual(width,{window:320,doc:320});
      const box=await findAnswers(b).last().boundingBox();
      assert.ok(box&&box.x>=0&&box.x+box.width<=320&&box.height>=44,"mobile answer box "+JSON.stringify(box));
      await Promise.all([findAnswers(a).nth(i%4).click(),findAnswers(b).nth((i+1)%4).tap()]);
      await Promise.all([a.locator('button[aria-pressed="true"]:disabled').waitFor(),b.locator('button[aria-pressed="true"]:disabled').waitFor()]);
      if(i===4&&!discordMode){
        await ctxB.setOffline(true);
        await new Promise(r=>setTimeout(r,1100));
        await ctxB.setOffline(false);
      }
      await clock(i*15+13);
      const answerLabel="Answer: "+fixture[i].choices[i%4];
      await Promise.all([a.getByText(answerLabel,{exact:true}).waitFor({timeout:5000}),b.getByText(answerLabel,{exact:true}).waitFor({timeout:5000})]);
      console.log("PASS round",i+1,i===4&&!discordMode?"(mobile offline → online, room resumed)":"");
    }
    await clock(151);
    await Promise.all([a.getByRole("heading",{name:"You win."}).waitFor(),b.getByRole("heading",{name:"Your opponent wins."}).waitFor()]);
    const resultA=(await a.getByTestId("guest-score").innerText()).match(/\d+/g).map(Number);
    const resultB=(await b.getByTestId("guest-score").innerText()).match(/\d+/g).map(Number);
    assert.deepEqual(resultA,[resultB[1],resultB[0]]);
    assert.ok(resultA[0]>=1000&&resultA[0]<=1500);
    assert.equal(resultA[1],0);
    if(discordMode&&!discordAuto) {
      await a.getByRole("button",{name:"Start another duel"}).click();
      await a.getByRole("button",{name:"Create private room"}).click();
      assert.notEqual(await a.getByRole("textbox",{name:"Private room code"}).inputValue(),room);
    }
    assert.deepEqual(pageErrors,[]);
    console.log("PASS: ten real browser rounds, mirrored final score",resultA,resultB,", no page errors.");
  } finally {
    await browser?.close();
    if(server) await new Promise(r=>server.close(r));
    await db?.close();
  }
})().catch(e=>{console.error(e);process.exit(1);});
