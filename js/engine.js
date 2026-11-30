/* BOUNDARY — pure, serializable rules. No DOM, clock, or ambient randomness. */
(function(root){
 'use strict';
 const N=9, CORNERS=[0,80,8,72], SKILLS=['BREACH','RETREAT','SPRINT','LOCKDOWN'];
 const DIRS=[[-1,0],[0,1],[1,0],[0,-1]];
 const clone=x=>JSON.parse(JSON.stringify(x));
 const edge=(a,b)=>a<b?a+':'+b:b+':'+a;
 const step=(p,d,n=1)=>{let r=Math.floor(p/9)+DIRS[d][0]*n,c=p%9+DIRS[d][1]*n;return r>=0&&r<9&&c>=0&&c<9?r*9+c:-1;};
 const neighbors=p=>DIRS.map((_,d)=>step(p,d)).filter(p=>p>=0);
 function rng(seed){let v=seed>>>0;return ()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296;};}
 function create(config={}){
  const rand=rng(config.seed??12345),count=config.count||2,bag=SKILLS.slice();
  for(let i=3;i>0;i--){let j=Math.floor(rand()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
  if(![2,3,4].includes(count))throw Error('PLAYER_COUNT');
  const players=Array.from({length:count},(_,i)=>({id:i,name:'Player '+(i+1),color:['#72b5ff','#ff827c','#e8c96b','#80c5a0'][i],pos:CORNERS[i],skill:config.skills===false?null:bag[i],used:false,ai:false,difficulty:'normal',...config.players?.[i]}));
  if(new Set(players.map(p=>p.pos)).size!==count||players.some(p=>!CORNERS.includes(p.pos)||p.skill!==null&&!SKILLS.includes(p.skill)))throw Error('SETUP');
  const first=config.randomFirst?Math.floor(rand()*count):0;
  const s={version:'0.1.0',boardSize:9,seed:config.seed??12345,players,walls:[],temporary:[],current:first,first,turn:1,round:1,phase:'MOVE',remaining:3,moveOrigin:players[first].pos,movePath:[players[first].pos],sprint:false,status:'PLAYING',result:null,stall:0,casual:!!config.casual};
  return s;
 }
 const occupied=(s,p,except=s.current)=>s.players.some((v,i)=>i!==except&&v.pos===p);
 const blocked=(s,a,b,temp=true)=>s.walls.includes(edge(a,b))||(temp&&s.temporary.some(t=>t.edges.includes(edge(a,b))));
 function reach(s,from=s.players[s.current].pos,budget=s.remaining,index=s.current,territory=false){
  const paths={[from]:[from]},q=[from];
  for(let h=0;h<q.length;h++){let a=q[h];if(paths[a].length-1>=budget)continue;
   for(const b of neighbors(a))if(!paths[b]&&!blocked(s,a,b,!territory)&&(territory||!occupied(s,b,index))){paths[b]=[...paths[a],b];q.push(b);}
  }return paths;
 }
 function regions(s){
  const seen=new Set(),result=[];
  for(let p=0;p<81;p++){if(seen.has(p))continue;const cells=[p];seen.add(p);
   for(let i=0;i<cells.length;i++)for(const b of neighbors(cells[i]))if(!seen.has(b)&&!blocked(s,cells[i],b,false)){seen.add(b);cells.push(b);}
   const owners=s.players.filter(v=>cells.includes(v.pos)).map(v=>v.id);result.push({cells,owners});
  }return result;
 }
 function territory(s){const groups=regions(s);return {groups,over:groups.every(g=>g.owners.length<=1),scores:s.players.map(p=>{let g=groups.find(g=>g.owners.includes(p.id));return g.owners.length===1?g.cells.length:null;})};}
 function legalWalls(s,pos=s.players[s.current].pos){return neighbors(pos).map(b=>edge(pos,b)).filter(e=>!s.walls.includes(e));}
 function skillOptions(s){
  const p=s.players[s.current];if(s.phase!=='MOVE'||p.used||s.movePath.length>1||s.sprint)return [];
  if(!['BREACH','RETREAT'].includes(p.skill))return [];
  return DIRS.map((_,d)=>{let dest=step(p.pos,d,3),wallSide=step(p.pos,(d+2)%4);return {dir:d,dest,wall:wallSide<0?null:edge(p.pos,wallSide),path:[0,1,2,3].map(n=>step(p.pos,d,n))};})
   .filter(o=>o.dest>=0&&!occupied(s,o.dest)&&(p.skill!=='RETREAT'||o.wall&&!s.walls.includes(o.wall)));
 }
 function finishCheck(s){const t=territory(s);if(t.over){s.status='OVER';s.phase='GAME_OVER';const max=Math.max(...t.scores);s.result={scores:t.scores,winners:s.players.filter((p,i)=>t.scores[i]===max).map(p=>p.id),unclaimed:t.groups.filter(g=>!g.owners.length).reduce((n,g)=>n+g.cells.length,0)};return true;}return false;}
 function next(s){
  s.current=(s.current+1)%s.players.length;s.turn++;if(s.current===s.first)s.round++;
  s.temporary=s.temporary.filter(t=>t.owner!==s.players[s.current].id);
  s.phase='MOVE';s.remaining=3;s.sprint=false;s.moveOrigin=s.players[s.current].pos;s.movePath=[s.moveOrigin];
 }
 function afterBuild(s,built){
  s.stall=built?0:s.stall+1;if(finishCheck(s))return;
  // No extra scoring rule is invented for a blocked match.
  if(s.stall>=s.players.length&&s.players.every(p=>legalWalls(s,p.pos).length===0)){s.status='STALLED';s.phase='STALLED';return;}
  if(s.players[s.current].skill==='LOCKDOWN'&&!s.players[s.current].used)s.phase='POST_BUILD';else next(s);
 }
 function buildPhase(s){s.phase='BUILD';if(!legalWalls(s).length)afterBuild(s,false);}
 function apply(input,a){
  if(input.status!=='PLAYING')throw Error('GAME_FINISHED');
  const s=clone(input),p=s.players[s.current];
  switch(a.type){
   case 'MOVE': {if(s.phase!=='MOVE')throw Error('WRONG_PHASE');let path=reach(s)[a.to];if(!path)throw Error('ILLEGAL_MOVE');s.remaining-=path.length-1;s.movePath.push(...path.slice(1));p.pos=a.to;break;}
   case 'UNDO_MOVE': if(s.phase!=='MOVE')throw Error('WRONG_PHASE');p.pos=s.moveOrigin;s.remaining=s.sprint?5:3;s.movePath=[s.moveOrigin];break;
   case 'CONFIRM': if(s.phase!=='MOVE')throw Error('WRONG_PHASE');buildPhase(s);break;
   case 'WALL': if(s.phase!=='BUILD'||!legalWalls(s).includes(a.edge))throw Error('ILLEGAL_WALL');s.walls.push(a.edge);afterBuild(s,true);break;
   case 'SKILL': {
    if(!p.skill||p.used)throw Error('SKILL_USED');
    if(p.skill==='LOCKDOWN'){
     if(s.phase!=='POST_BUILD'||!Number.isInteger(a.to)||a.to<0||a.to>80||s.players.some(p=>p.pos===a.to))throw Error('ILLEGAL_LOCKDOWN');
     s.temporary.push({owner:p.id,cell:a.to,edges:neighbors(a.to).map(b=>edge(a.to,b))});p.used=true;next(s);
    }else{
     if(s.phase!=='MOVE'||s.movePath.length!==1||s.sprint)throw Error('SKILL_TIMING');
     if(p.skill==='SPRINT'){p.used=true;s.sprint=true;s.remaining=5;}
     else {const o=skillOptions(s).find(o=>o.dir===a.dir);if(!o)throw Error('ILLEGAL_SKILL');
      if(p.skill==='BREACH')for(let i=1;i<o.path.length;i++)s.walls=s.walls.filter(e=>e!==edge(o.path[i-1],o.path[i]));
      else s.walls.push(o.wall);
      p.pos=o.dest;s.movePath=o.path;s.remaining=0;p.used=true;buildPhase(s);
     }
    }break;
   }
   case 'END': if(s.phase!=='POST_BUILD')throw Error('WRONG_PHASE');next(s);break;
   default:throw Error('UNKNOWN_ACTION');
  }
  return s;
 }
 function influence(s){
  const distances=s.players.map((p,i)=>reach(s,p.pos,81,i,true));
  return Array.from({length:81},(_,c)=>{const ds=distances.map(d=>d[c]?.length??Infinity),min=Math.min(...ds);return min===Infinity||ds.filter(d=>d===min).length!==1?null:ds.indexOf(min);});
 }
 function validate(s){
  const fail=()=>{throw Error('INVALID_SAVE');};
  if(!s||s.version!=='0.1.0'||s.boardSize!==9||!Array.isArray(s.players)||![2,3,4].includes(s.players.length))fail();
  const validCell=n=>Number.isInteger(n)&&n>=0&&n<81;
  if(s.players.some((p,i)=>p.id!==i||!validCell(p.pos)||typeof p.name!=='string'||p.name.length>40||!/^#[0-9a-f]{6}$/i.test(p.color)||p.skill!==null&&!SKILLS.includes(p.skill)||typeof p.used!=='boolean'||typeof p.ai!=='boolean'||!['easy','normal','hard'].includes(p.difficulty)))fail();
  if(new Set(s.players.map(p=>p.pos)).size!==s.players.length)fail();
  const validEdge=e=>{if(typeof e!=='string')return false;const [a,b]=e.split(':').map(Number);return validCell(a)&&validCell(b)&&neighbors(a).includes(b)&&edge(a,b)===e;};
  if(!Array.isArray(s.walls)||s.walls.length>144||s.walls.some(e=>!validEdge(e))||new Set(s.walls).size!==s.walls.length)fail();
  if(!Array.isArray(s.temporary)||s.temporary.length>4||s.temporary.some(t=>!Number.isInteger(t.owner)||!s.players[t.owner]||!validCell(t.cell)||!Array.isArray(t.edges)||JSON.stringify(t.edges)!==JSON.stringify(neighbors(t.cell).map(b=>edge(t.cell,b)))))fail();
  if(!Number.isInteger(s.current)||!s.players[s.current]||!Number.isInteger(s.first)||!s.players[s.first]||!Number.isInteger(s.turn)||s.turn<1||!Number.isInteger(s.round)||s.round<1||!Number.isInteger(s.remaining)||s.remaining<0||s.remaining>5||typeof s.sprint!=='boolean'||!Number.isInteger(s.stall)||s.stall<0||!validCell(s.moveOrigin)||!Array.isArray(s.movePath)||!s.movePath.length||s.movePath.length>6||s.movePath.some(c=>!validCell(c))||s.movePath[0]!==s.moveOrigin||s.movePath.at(-1)!==s.players[s.current].pos)fail();
  if(!['MOVE','BUILD','POST_BUILD','GAME_OVER','STALLED'].includes(s.phase)||!['PLAYING','OVER','STALLED'].includes(s.status))fail();
  if((s.status==='OVER')!==(s.phase==='GAME_OVER')||(s.status==='STALLED')!==(s.phase==='STALLED'))fail();
  if(s.status==='OVER'){const copy=clone(s);if(!finishCheck(copy)||JSON.stringify(copy.result)!==JSON.stringify(s.result))fail();}
  return clone(s);
 }
 const api={N,CORNERS,SKILLS,DIRS,clone,edge,step,neighbors,rng,create,occupied,blocked,reach,regions,territory,legalWalls,skillOptions,apply,influence,validate};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Boundary=api;
})(typeof self!=='undefined'?self:this);
