(function(root){
 'use strict';
 const E=typeof module!=='undefined'&&module.exports?require('./engine.js'):root.Boundary;
 function evaluate(s,index){
  const t=E.territory(s),mine=t.scores[index],others=t.scores.filter((_,i)=>i!==index);
  if(s.status==='OVER')return (s.result.winners.includes(index)?10000:-10000)+(mine-Math.max(...others))*100;
  const inf=E.influence(s),area=inf.filter(i=>i===index).length,mob=Object.keys(E.reach(s,s.players[index].pos,3,index)).length;
  const p=s.players[index].pos,center=8-Math.abs(p%9-4)-Math.abs(Math.floor(p/9)-4);
  return (mine===null?area:mine)*12+mob*1.3+center*.3-(mine!==null&&mine<12?120:0)-Math.max(0,...others.map(n=>n??0))*2;
 }
 function candidates(s){
  if(s.phase!=='MOVE')return [];
  const res=[],add=(state,actions)=>{
   if(state.phase==='MOVE') {state=E.apply(state,{type:'CONFIRM'});actions=[...actions,{type:'CONFIRM'}];}
   if(state.phase==='BUILD')for(const edge of E.legalWalls(state))res.push({state:E.apply(state,{type:'WALL',edge}),actions:[...actions,{type:'WALL',edge}]});
   else res.push({state,actions});
  };
  for(const cell of Object.keys(E.reach(s)))add(E.apply(s,{type:'MOVE',to:+cell}),[{type:'MOVE',to:+cell}]);
  const p=s.players[s.current];
  if(!p.used&&s.movePath.length===1){
   if(p.skill==='SPRINT') {const a={type:'SKILL'},ss=E.apply(s,a);for(const cell of Object.keys(E.reach(ss)))add(E.apply(ss,{type:'MOVE',to:+cell}),[a,{type:'MOVE',to:+cell}]);}
   for(const o of E.skillOptions(s)){const a={type:'SKILL',dir:o.dir};add(E.apply(s,a),[a]);}
  }
  return res;
 }
 function choose(s,difficulty='normal'){
  const rand=E.rng(s.seed+s.turn*7879+s.walls.length*17),index=s.current;
  if(s.phase==='BUILD'){return [{type:'WALL',edge:E.legalWalls(s).sort((a,b)=>evaluate(E.apply(s,{type:'WALL',edge:b}),index)-evaluate(E.apply(s,{type:'WALL',edge:a}),index))[0]}];}
  if(s.phase==='POST_BUILD'){
   const rivals=s.players.filter((_,i)=>i!==index),target=rivals[0];
   const cells=E.neighbors(target.pos).filter(c=>!s.players.some(p=>p.pos===c));
   // Use the public temporary obstacle only when there is an opponent nearby.
   if(cells.length&&s.turn>4)return [{type:'SKILL',to:cells[Math.floor(rand()*cells.length)]}];
   return [{type:'END'}];
  }
  const choices=candidates(s);if(!choices.length)return [{type:'CONFIRM'}];
  for(const c of choices)c.score=evaluate(c.state,index)+(difficulty==='easy'?rand()*100:rand()*.5)-(c.actions.some(a=>a.type==='SKILL')?2:0);
  choices.sort((a,b)=>b.score-a.score);
  if(difficulty==='hard'){
   // Depth-two beam: own best six actions, next opponent's strongest replies.
   for(const c of choices.slice(0,6)){
    let ss=c.state;if(ss.phase==='POST_BUILD')ss=E.apply(ss,{type:'END'});
    if(ss.status!=='PLAYING')continue;
    const replies=candidates(ss).map(r=>({...r,score:evaluate(r.state,ss.current)})).sort((a,b)=>b.score-a.score).slice(0,4);
    if(replies.length)c.score=.35*c.score+.65*Math.min(...replies.map(r=>evaluate(r.state,index)));
   }
   return choices.slice(0,6).sort((a,b)=>b.score-a.score)[0].actions;
  }
  return choices[0].actions;
 }
 const api={choose,evaluate,candidates};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BoundaryAI=api;
})(typeof self!=='undefined'?self:this);
