const crypto=require('node:crypto'),Engine=require('./engine.js');
const rooms=new Map(),code=()=>crypto.randomBytes(4).toString('hex').slice(0,6).toUpperCase(),token=()=>crypto.randomBytes(24).toString('hex');
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
function body(req){return new Promise((resolve,reject)=>{let b='';req.on('data',c=>{b+=c;if(b.length>8192){reject(Error('BODY_TOO_LARGE'));req.destroy();}});req.on('end',()=>{try{resolve(JSON.parse(b||'{}'));}catch{reject(Error('BAD_JSON'));}});req.on('error',reject);});}
function snapshot(room){return {code:room.code,state:room.state,ready:room.seats.every(Boolean),joined:room.seats.map(Boolean),revision:room.revision};}
async function handle(req,res,url){
 try{
  if(req.method==='POST'&&url.pathname==='/api/rooms'){
   const data=await body(req);if(!data.config||![2,3,4].includes(data.config.count)||!Array.isArray(data.config.players)||data.config.players.length!==data.config.count)throw Error('INVALID_SETUP');
   const config={...data.config,players:data.config.players.map((p,i)=>({...p,ai:false,name:i===0?p.name:'Player '+(i+1)}))};
   const state=Engine.create(config);let c=code();while(rooms.has(c))c=code();
   const room={code:c,state,seats:Array(config.count).fill(null),revision:0,updated:Date.now()},secret=token();room.seats[0]=secret;rooms.set(c,room);
   return json(res,201,{...snapshot(room),seat:0,token:secret});
  }
  const m=/^\/api\/rooms\/([A-Z0-9]{6})(?:\/(join|actions))?$/.exec(url.pathname);
  if(!m)return json(res,404,{error:'NOT_FOUND'});
  const room=rooms.get(m[1]);if(!room)return json(res,404,{error:'ROOM_NOT_FOUND'});room.updated=Date.now();
  if(req.method==='POST'&&m[2]==='join'){
   const data=await body(req),seat=room.seats.findIndex(x=>!x);
   if(seat<0)return json(res,409,{error:'ROOM_FULL'});
   if(typeof data.name!=='string'||!data.name.trim()||data.name.length>40)return json(res,400,{error:'INVALID_NAME'});
   const secret=token();room.seats[seat]=secret;room.state.players[seat].name=data.name.trim();room.revision++;
   return json(res,200,{...snapshot(room),seat,token:secret});
  }
  if(req.method==='GET'&&!m[2])return json(res,200,snapshot(room));
  if(req.method==='POST'&&m[2]==='actions'){
   const data=await body(req),seat=room.seats.indexOf(data.token);
   if(seat<0||!data.token)return json(res,403,{error:'NOT_A_PLAYER'});
   if(!room.seats.every(Boolean))return json(res,409,{error:'WAITING_FOR_PLAYERS'});
   if(seat!==room.state.current)return json(res,409,{error:'NOT_YOUR_TURN'});
   if(data.revision!==room.revision)return json(res,409,{error:'STALE_STATE',...snapshot(room)});
   try{room.state=Engine.apply(room.state,data.action);}catch(e){return json(res,400,{error:e.message});}
   room.revision++;return json(res,200,snapshot(room));
  }
  return json(res,405,{error:'METHOD_NOT_ALLOWED'});
 }catch(e){return json(res,400,{error:e.message});}
}
setInterval(()=>{for(const [k,r] of rooms)if(Date.now()-r.updated>24*60*60*1000)rooms.delete(k);},60*60*1000).unref();
module.exports=handle;
