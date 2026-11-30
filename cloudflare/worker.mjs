import Engine from './engine.mjs';

const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const randomHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
const snapshot=r=>({code:r.code,state:r.state,ready:r.seats.every(Boolean),joined:r.seats.map(Boolean),revision:r.revision});
async function parse(req){const raw=await req.text();if(raw.length>8192)throw Error('BODY_TOO_LARGE');try{return JSON.parse(raw||'{}');}catch{throw Error('BAD_JSON');}}

export class BoundaryRoom {
  constructor(ctx,env){this.ctx=ctx;this.env=env;}
  async fetch(req){
    try{
      const url=new URL(req.url),route=url.pathname.split('/').filter(Boolean),op=route[3];
      let r=await this.ctx.storage.get('room');
      if(req.method==='POST'&&op==='create'){
        if(r)return json({error:'ROOM_EXISTS'},409);
        const data=await parse(req),c=route[2],cfg=data.config;
        if(!cfg||![2,3,4].includes(cfg.count)||!Array.isArray(cfg.players)||cfg.players.length!==cfg.count)throw Error('INVALID_SETUP');
        if(cfg.players.some(p=>typeof p.name!=='string'||!p.name.trim()||p.name.length>40||!/^#[0-9a-f]{6}$/i.test(p.color)))throw Error('INVALID_PLAYER');
        const config={...cfg,players:cfg.players.map((p,i)=>({...p,ai:false,name:i===0?p.name.trim():'Player '+(i+1)}))};
        const state=Engine.create(config);Engine.validate(state);
        const secret=randomHex(24);r={code:c,state,seats:Array(cfg.count).fill(null),revision:0,created:Date.now()};r.seats[0]=secret;
        await this.ctx.storage.put('room',r);return json({...snapshot(r),seat:0,token:secret},201);
      }
      if(!r||Date.now()-r.created>24*60*60*1000)return json({error:'ROOM_NOT_FOUND'},404);
      if(req.method==='GET'&&!op)return json(snapshot(r));
      if(req.method==='POST'&&op==='join'){
        const data=await parse(req),seat=r.seats.findIndex(x=>!x);
        if(seat<0)return json({error:'ROOM_FULL'},409);
        if(typeof data.name!=='string'||!data.name.trim()||data.name.length>40)return json({error:'INVALID_NAME'},400);
        const secret=randomHex(24);r.seats[seat]=secret;r.state.players[seat].name=data.name.trim();r.revision++;
        await this.ctx.storage.put('room',r);return json({...snapshot(r),seat,token:secret});
      }
      if(req.method==='POST'&&op==='actions'){
        const data=await parse(req),seat=r.seats.indexOf(data.token);
        if(seat<0||!data.token)return json({error:'NOT_A_PLAYER'},403);
        if(!r.seats.every(Boolean))return json({error:'WAITING_FOR_PLAYERS'},409);
        if(seat!==r.state.current)return json({error:'NOT_YOUR_TURN'},409);
        if(data.revision!==r.revision)return json({error:'STALE_STATE',...snapshot(r)},409);
        try{r.state=Engine.apply(r.state,data.action);}catch(e){return json({error:e.message},400);}
        r.revision++;await this.ctx.storage.put('room',r);return json(snapshot(r));
      }
      return json({error:'METHOD_NOT_ALLOWED'},405);
    }catch(e){return json({error:e.message||'SERVER_ERROR'},400);}
  }
}

export default {
  async fetch(req,env){
    const url=new URL(req.url);
    if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(req);
    if(req.method==='POST'&&url.pathname==='/api/rooms'){
      const body=await req.text();if(body.length>8192)return json({error:'BODY_TOO_LARGE'},400);
      for(let attempt=0;attempt<5;attempt++){
        const code=randomHex(3).toUpperCase(),stub=env.ROOMS.get(env.ROOMS.idFromName(code));
        const result=await stub.fetch(new Request(new URL('/api/rooms/'+code+'/create',url.origin),{method:'POST',body,headers:{'Content-Type':'application/json'}}));
        if(result.status!==409)return result;
      }
      return json({error:'TRY_AGAIN'},503);
    }
    const match=/^\/api\/rooms\/([A-Z0-9]{6})(?:\/(join|actions))?$/.exec(url.pathname);
    if(!match)return json({error:'NOT_FOUND'},404);
    return env.ROOMS.get(env.ROOMS.idFromName(match[1])).fetch(req);
  }
};
