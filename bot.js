const fs=require("node:fs"), readline=require("node:readline");
const cfg=JSON.parse(fs.readFileSync(process.env.CONFIG_PATH||"./config.json","utf8"));
const poll=Math.max(10,Number(cfg.poll_seconds||30)), cooldown=Math.max(30,Number(cfg.start_cooldown_seconds||180));
const webhook=cfg.discord_webhook_url||"", servers=(cfg.servers||[]).map(s=>({...s,_state:"not checked",_lastStart:0,_requested:false}));
if(!servers.length){console.error("No servers configured in config.json");process.exit(1)}
const base=s=>String(s.panel_url||"").trim().replace(/\/+$/,"");
function root(s){if(!["pterodactyl","pelican"].includes(String(s.provider).toLowerCase()))throw Error(`Unsupported provider: ${s.provider}`);return base(s)}
function headers(s){return {Authorization:`Bearer ${s.api_key}`,Accept:"Application/vnd.pterodactyl.v1+json","Content-Type":"application/json"}}
async function jsonRequest(url,opts={}) {
 const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
 try {
  const r=await fetch(url,{...opts,signal:c.signal,redirect:"follow"}),body=await r.text(),ct=r.headers.get("content-type")||"";
  if(!ct.includes("application/json"))throw Error(`Expected JSON, received HTTP ${r.status} (${ct||"unknown"}): ${body.replace(/\s+/g," ").slice(0,140)}`);
  const d=JSON.parse(body);if(!r.ok)throw Error(`API HTTP ${r.status}: ${d.errors?.[0]?.detail||d.message||"request failed"}`);return d;
 } finally {clearTimeout(t)}
}
async function state(s){if(!s.server_id||!s.api_key||!base(s))throw Error("Missing panel_url, server_id or api_key");const d=await jsonRequest(`${root(s)}/api/client/servers/${encodeURIComponent(s.server_id)}/resources`,{headers:headers(s)});return {state:String(d.attributes?.current_state||d.attributes?.state||"unknown").toLowerCase(),suspended:!!d.attributes?.is_suspended}}
async function power(s){await jsonRequest(`${root(s)}/api/client/servers/${encodeURIComponent(s.server_id)}/power`,{method:"POST",headers:headers(s),body:JSON.stringify({signal:"start"})})}
async function notify(msg){if(!webhook||webhook==="PASTE_DISCORD_WEBHOOK_URL_HERE")throw Error("Discord webhook is not configured");const r=await fetch(webhook,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({content:msg})});if(!r.ok)throw Error(`Discord HTTP ${r.status}: ${(await r.text()).slice(0,120)}`)}
const startable=["offline","stopped","hibernating","sleeping","asleep"],busy=["starting","stopping","restarting","installing","restoring","transferring"];
async function check(s,manual=false){try{
 const x=await state(s),old=s._state;s._state=x.state;if(old!==x.state)console.log(`${s.name}: ${old} -> ${x.state}`);else if(manual)console.log(`${s.name}: ${x.state}`);
 if(x.suspended)return;
 if(x.state==="running"){if(s._requested){s._requested=false;if(s.notifications!==false)await notify(`🟢 **${s.name} is online!**`)}return}
 if(busy.includes(x.state)||!startable.includes(x.state)||s.auto_wake===false||Date.now()-s._lastStart<cooldown*1000)return;
 await power(s);s._lastStart=Date.now();s._requested=true;console.log(`${s.name}: start request sent`);
 if(s.notifications!==false)await notify(`🔄 **${s.name}:** ${x.state}; start request sent.`);
 }catch(e){console.error(`${s.name}: ${e.message}`)}}
async function all(manual=false){for(const s of servers)await check(s,manual)}
function status(){for(const s of servers)console.log(`${s.name} | ${s.provider} | ${s.game||"minecraft"} | ${s._state}`)}
let timer;const rl=readline.createInterface({input:process.stdin,output:process.stdout});
rl.on("line",async l=>{const c=l.trim().toLowerCase();if(c==="status")status();else if(c==="check")await all(true);else if(c==="servers")servers.forEach((s,i)=>console.log(`${i+1}. ${s.name}`));else if(c==="test"){try{await notify("🧪 **Universal Minecraft Bot test successful!** Discord webhook is connected.");console.log("Discord test sent.")}catch(e){console.error(`Discord test failed: ${e.message}`)}}else if(c==="help")console.log("Commands: status, check, test, servers, help, stop");else if(["stop","off","quit","exit"].includes(c)){clearInterval(timer);console.log("Bot stopped.");rl.close()}else if(c)console.log("Unknown command. Type help.")});
console.log(`Universal Minecraft Server Bot running; monitoring ${servers.length} server(s).`);
console.log("Commands: status, check, test, servers, help, stop");
all();timer=setInterval(()=>all(),poll*1000);
process.on("SIGINT",()=>{clearInterval(timer);console.log("Bot stopped.");process.exit(0)});
