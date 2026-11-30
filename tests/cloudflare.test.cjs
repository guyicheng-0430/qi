const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{execFileSync}=require('node:child_process');
execFileSync(process.execPath,['scripts/build-cloudflare.cjs'],{cwd:path.resolve(__dirname,'..')});
test('Durable Object persists both seats and rejects stale or unauthorized moves',async()=>{
 const {default:app,BoundaryRoom}=await import('../cloudflare/worker.mjs');
 const objects=new Map(),env={ASSETS:{fetch:()=>new Response('asset')},ROOMS:{idFromName:c=>c,get(c){if(!objects.has(c)){const map=new Map();objects.set(c,new BoundaryRoom({storage:{get:async k=>map.get(k),put:async(k,v)=>map.set(k,structuredClone(v))}},{}));}return objects.get(c);}}};
 const call=async(path,body)=>{const r=await app.fetch(new Request('https://game.example'+path,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined}),env);return {status:r.status,data:await r.json()};};
 const host=await call('/api/rooms',{config:{count:2,seed:1,players:[{name:'Host',pos:0,color:'#72b5ff',skill:'BREACH',difficulty:'normal'},{name:'Guest',pos:80,color:'#ff827c',skill:'SPRINT',difficulty:'normal'}]}});
 assert.equal(host.status,201);const route='/api/rooms/'+host.data.code;
 const guest=await call(route+'/join',{name:'Guest'});assert.equal(guest.data.ready,true);
 assert.equal((await call(route+'/actions',{token:guest.data.token,revision:1,action:{type:'CONFIRM'}})).status,409);
 assert.equal((await call(route+'/actions',{token:'stranger',revision:1,action:{type:'CONFIRM'}})).status,403);
 assert.equal((await call(route+'/actions',{token:host.data.token,revision:0,action:{type:'CONFIRM'}})).status,409);
 assert.equal((await call(route+'/actions',{token:host.data.token,revision:1,action:{type:'MOVE',to:80}})).status,400);
 const moved=await call(route+'/actions',{token:host.data.token,revision:1,action:{type:'MOVE',to:1}});
 assert.equal(moved.status,200);assert.equal((await call(route)).data.state.players[0].pos,1);
 const confirmed=await call(route+'/actions',{token:host.data.token,revision:2,action:{type:'CONFIRM'}});assert.equal(confirmed.data.state.phase,'BUILD');
 const w=await call(route+'/actions',{token:host.data.token,revision:3,action:{type:'WALL',edge:'1:2'}});assert.equal(w.data.state.current,1);
});
