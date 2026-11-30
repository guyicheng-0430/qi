(function(){
 const E=Boundary,esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const xy=p=>[42+(p%9)*56,42+Math.floor(p/9)*56];
 function wallLine(e){let [a,b]=e.split(':').map(Number),[x,y]=xy(a);return b-a===1?[x+28,y-28,x+28,y+28]:[x-28,y+28,x+28,y+28];}
 function line(e,cls,extra=''){const [x1,y1,x2,y2]=wallLine(e);return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}" ${extra}/>`;}
 function board(s,{mode='territory',hints=true,skill=false,interactive=true,label='Board'}={}){
  const player=s.players[s.current],paths=s.phase==='MOVE'&&interactive?E.reach(s):{},opts=skill?E.skillOptions(s):[],terr=E.territory(s),influence=mode==='analysis'?E.influence(s):null;
  let out=`<svg class="board" viewBox="-12 -12 556 556" role="group" aria-label="${esc(label)}" style="--active:${player.color}"><defs><pattern id="grain" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".45" fill="#fff" opacity=".035"/></pattern></defs><rect class="board-base" x="10" y="10" width="508" height="508"/>`;
  for(let r=0;r<9;r++)out+=`<text x="0" y="${46+r*56}" class="coord">${9-r}</text><text x="${42+r*56}" y="537" class="coord">${String.fromCharCode(65+r)}</text>`;
  for(let c=0;c<81;c++){
   const [x,y]=xy(c),g=terr.groups.find(g=>g.cells.includes(c)),owner=mode==='analysis'?influence[c]:g.owners.length===1?g.owners[0]:null;
   const fill=mode!=='classic'&&owner!==null?s.players[owner].color:!g.owners.length&&mode!=='classic'?'#9aa3a7':null;
   const can=interactive&&(skill?opts.some(o=>o.dest===c):s.phase==='MOVE'?!!paths[c]:s.phase==='POST_BUILD'&&!s.players.some(p=>p.pos===c));
   out+=`<g class="cell ${can?'can':''}" data-cell="${c}" ${can?`role="button" tabindex="0" aria-label="${String.fromCharCode(65+c%9)}${9-Math.floor(c/9)}"`:''}><rect x="${x-27}" y="${y-27}" width="54" height="54" fill="${fill||'#20272b'}" fill-opacity="${fill?.length?mode==='analysis'?'.14':'.22':'1'}"/>`;
   if(can&&(hints||skill||s.phase==='POST_BUILD'))out+=`<rect class="reach ${paths[c]?.length-1>3?'extra':''}" x="${x-23}" y="${y-23}" width="46" height="46"/><circle class="reach-dot" cx="${x}" cy="${y}" r="2.3"/>`;
   out+='</g>';
  }
  out+='<rect x="14" y="14" width="504" height="504" fill="url(#grain)" pointer-events="none"/><g id="path-preview" pointer-events="none"></g>';
  for(const e of s.walls)out+=line(e,'wall');
  for(const t of s.temporary)for(const e of t.edges)out+=line(e,'temporary');
  if(s.phase==='BUILD'&&interactive)for(const e of E.legalWalls(s))out+=`<g class="wall-option" data-edge="${e}" role="button" tabindex="0" aria-label="Build wall ${e}">${line(e,'wall-hint')}${line(e,'wall-hit')}</g>`;
  for(const p of s.players){const [x,y]=xy(p.pos);out+=`<g class="piece ${p.id===player.id?'active':''}" data-piece="${p.id}" transform="translate(${x},${y})" style="--piece:${p.color}" pointer-events="none"><circle r="23" class="piece-ring"/>${p.id%2===0?'<rect x="-15" y="-15" width="30" height="30" rx="3"/>':'<path d="M0 -20 L20 0 L0 20 L-20 0Z"/>'}<text y="5">${p.id+1}</text></g>`;}
  return out+'</svg>';
 }
 function preview(path,broken=[]){const el=document.getElementById('path-preview');if(!el)return;el.innerHTML=path?.length?`<polyline points="${path.map(p=>xy(p).join(',')).join(' ')}" class="path-line"/>`+broken.map(e=>line(e,'break-preview')).join(''):'';}
 window.Render={board,preview,xy,esc};
})();
