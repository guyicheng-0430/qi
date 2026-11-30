const test=require('node:test'),assert=require('node:assert/strict');
process.env.PORT='18391';process.env.HOST='127.0.0.1';const server=require('../server.cjs');
const url='http://127.0.0.1:18391/api/rooms';
async function call(path='',body,method=body?'POST':'GET'){const res=await fetch(url+path,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:res.status,data:await res.json()};}
test('two clients join by code; server rejects spectators, stale and illegal moves',async()=>{
 await new Promise(resolve=>server.listening?resolve():server.once('listening',resolve));
 try{
  const host=await call('',{config:{count:2,seed:42,players:[{name:'Host',pos:0,skill:'BREACH'},{name:'Guest',pos:80,skill:'SPRINT'}]}});
  assert.equal(host.status,201);assert.equal(host.data.ready,false);const room='/'+host.data.code;
  assert.equal((await call(room+'/actions',{token:host.data.token,revision:0,action:{type:'CONFIRM'}})).status,409);
  const guest=await call(room+'/join',{name:'Visitor'});assert.equal(guest.data.ready,true);assert.equal(guest.data.seat,1);
  assert.equal((await call(room+'/actions',{token:'fake',revision:1,action:{type:'CONFIRM'}})).status,403);
  assert.equal((await call(room+'/actions',{token:guest.data.token,revision:1,action:{type:'CONFIRM'}})).status,409);
  assert.equal((await call(room+'/actions',{token:host.data.token,revision:0,action:{type:'CONFIRM'}})).status,409);
  assert.equal((await call(room+'/actions',{token:host.data.token,revision:1,action:{type:'WALL',edge:'0:1'}})).status,400);
  const moved=await call(room+'/actions',{token:host.data.token,revision:1,action:{type:'MOVE',to:1}});assert.equal(moved.status,200);assert.equal(moved.data.state.players[0].pos,1);
  const built=await call(room+'/actions',{token:host.data.token,revision:2,action:{type:'CONFIRM'}});assert.equal(built.data.state.phase,'BUILD');
  const wall=await call(room+'/actions',{token:host.data.token,revision:3,action:{type:'WALL',edge:'1:2'}});assert.equal(wall.data.state.current,1);
  assert.equal((await call(room)).data.state.walls.includes('1:2'),true);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
