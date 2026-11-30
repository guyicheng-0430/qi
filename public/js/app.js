(function(){
 'use strict';
 const E=Boundary,R=Render,$=s=>document.querySelector(s),esc=R.esc;
 const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f;}catch{return f;}};
 let prefs={lang:'en',mode:'territory',hints:true,sound:false,...read('boundary.prefs',{})};
 let screen='menu',s=null,initial=null,events=[],frames=[],config=read('boundary.config',{count:2,skills:true,randomFirst:false,casual:false,seed:28471,players:[]}),skillMode=false,busy=false,tutorial=0,replayIndex=null,replayTimer=null,replaySpeed=1,worker=null,job=0,lastArchive=null,onlineMode=false;
 const t=k=>Locale[prefs.lang]?.[k]??Locale.en[k]??k;
 const btn=(key,action,cls='',attrs='')=>`<button class="${cls}" data-action="${action}" ${attrs}>${t(key)}</button>`;
 const skillDesc=k=>t(({BREACH:'breachDesc',RETREAT:'retreatDesc',SPRINT:'sprintDesc',LOCKDOWN:'lockdownDesc'})[k]);
 function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),3500);}
 function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{toast(t('saveFail'));return false;}}
 function pack(){return {format:'BOUNDARY',version:1,config,initial,events,state:s};}
 function save(){if(!tutorial&&s&&!Online.active)write('boundary.save',pack());}
 function savePrefs(){write('boundary.prefs',prefs);}
 function sound(){if(!prefs.sound)return;try{const ctx=sound.ctx||(sound.ctx=new (window.AudioContext||window.webkitAudioContext)());ctx.resume();const osc=ctx.createOscillator(),g=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(s.phase==='BUILD'?420:280,ctx.currentTime);g.gain.setValueAtTime(.07,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.1);osc.connect(g);g.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.1);}catch{}}
 function header(){return `<header class="topbar"><div class="brand"><span class="logo"></span><span class="wordmark">BOUNDARY</span></div><div class="top-actions"><span class="eyebrow">${t('tag')}</span>${screen!=='menu'?btn('home','home','ghost small'):''}<button class="ghost small" data-action="lang">${prefs.lang==='en'?'中文':'EN'}</button>${btn('settings','settings','ghost small')}</div></header>`;}
 function demo(){let d=E.create({count:2});d.players[0].pos=22;d.players[1].pos=58;d.walls=['12:13','21:22','30:31','39:40','48:49','49:58','50:59','51:60','24:33','25:34','26:35','56:57','65:66','74:75'];return R.board(d,{interactive:false,mode:'analysis'});}
 function render(){
  document.documentElement.lang=prefs.lang==='en'?'en':'zh-CN';
  let out=header();
  if(screen==='menu')out+=`<main class="menu"><section><div class="eyebrow">${t('overview')}</div><h1>${t('intro')}</h1><p>${t('introSub')}</p><div class="menu-nav">${btn('local','local','primary')}${btn('ai','ai')}${btn('online','online')}${btn('joinRoom','joinRoom')}</div><div class="menu-secondary">${btn('how','tutorial','ghost small')}${btn('history','history','ghost small')}</div>${read('boundary.save',null)?btn('continue','continue','small'):''}</section><div class="menu-board">${demo()}<span class="menu-board-note">${t('homeHint')}</span></div></main><footer class="footer"><span>${t('version')}</span><span>${t('gameType')} / 81</span></footer>`;
  else if(screen==='setup')out+=setupHTML();
  else if(screen==='game')out+=gameHTML();
  $('#app').innerHTML=out;
  if(screen==='game'&&!busy&&replayIndex===null&&!tutorial&&!Online.active&&s?.status==='PLAYING'&&s.players[s.current].ai)scheduleAI();
 }
 function options(values,selected){return values.map(([v,label])=>`<option value="${v}" ${String(v)===String(selected)?'selected':''}>${esc(label)}</option>`).join('');}
 function setupHTML(){
  const cards=Array.from({length:config.count},(_,i)=>{const p=config.players[i]||{},color=p.color||['#72b5ff','#ff827c','#e8c96b','#80c5a0'][i],selected=p.pos??E.CORNERS[i];return `<section class="setup-player" style="--player:${color}" data-player="${i}"><div class="player-heading"><span class="number">0${i+1}</span><input aria-label="${t('name')} ${i+1}" data-field="name" maxlength="40" value="${esc(p.name||'Player '+(i+1))}"><input aria-label="Color ${i+1}" data-field="color" type="color" value="${color}"></div><div class="setup-fields"><label>${t('control')}<select data-field="ai">${options([['false',t('human')],['true',t('computer')]],!!p.ai)}</select></label><div class="corner-picker"><span>${t('corner')}</span><input type="hidden" data-field="pos" value="${selected}"><div class="corner-board" aria-label="${t('corner')}">${[0,8,72,80].map(c=>`<button type="button" data-corner="${c}" class="corner-choice ${selected===c?'selected':''}" style="grid-row:${c>=72?3:1};grid-column:${c%9===8?3:1}" aria-label="${t(({0:'topLeft',8:'topRight',72:'bottomLeft',80:'bottomRight'})[c])}" aria-pressed="${selected===c}">${i+1}</button>`).join('')}</div></div><label>${t('skill')}<select data-field="skill" ${config.skills?'':'disabled'}>${options([['random',t('random')],...E.SKILLS.map(k=>[k,k])],p.skill||'random')}</select></label><label>${t('difficulty')}<select data-field="difficulty">${options(['easy','normal','hard'].map(k=>[k,t(k)]),p.difficulty||'normal')}</select></label></div></section>`;}).join('');
  return `<main class="setup">${btn('back','home','small')}<div class="eyebrow" style="margin-top:24px">${t('overview')}</div><h1>${t('setup')}</h1><p>${t('setupSub')}</p><div class="setup-controls"><label>${t('players')}</label><div class="segmented">${[2,3,4].map(n=>`<button data-count="${n}" class="${config.count===n?'selected':''}">${n}</button>`).join('')}</div></div><div class="setup-grid">${cards}</div><div class="setup-options"><label><input id="skills" type="checkbox" ${config.skills?'checked':''}>${t('skills')}</label><label><input id="randomFirst" type="checkbox" ${config.randomFirst?'checked':''}>${t('randomFirst')}</label><label><input id="casual" type="checkbox" ${config.casual?'checked':''}>${t('casual')}</label></div><div class="setup-bottom"><div><p>${t('skillChange')}</p><p>${t('aiNote')}</p></div>${btn('start','start','primary')}</div></main>`;
 }
 function readSetup(){
  config.players=[...document.querySelectorAll('[data-player]')].map(el=>{const v=k=>el.querySelector(`[data-field="${k}"]`).value;return {name:v('name').trim(),color:v('color'),ai:v('ai')==='true',pos:+v('pos'),skill:v('skill'),difficulty:v('difficulty')};});
  config.skills=$('#skills').checked;config.randomFirst=$('#randomFirst').checked;config.casual=$('#casual').checked;
 }
 async function start(){
  readSetup();config.seed=crypto.getRandomValues(new Uint32Array(1))[0];const chosen=config.players.filter(p=>p.skill!=='random').map(p=>p.skill);
  if(config.players.some(p=>!p.name)||new Set(config.players.map(p=>p.pos)).size!==config.count||config.skills&&new Set(chosen).size!==chosen.length){toast(t('setupError'));return;}
  const rand=E.rng(config.seed),bag=E.SKILLS.filter(k=>!chosen.includes(k));for(let i=bag.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
  const cfg={...config,players:config.players.map(p=>({...p,skill:!config.skills?null:p.skill==='random'?bag.pop():p.skill}))};
  try{if(onlineMode){cfg.players=cfg.players.map(p=>({...p,ai:false}));const room=await Online.create(cfg);begin(room.state);watchOnline();}else begin(E.create(cfg));write('boundary.config',config);}catch(e){toast(e.message||t('setupError'));}
 }
 function begin(state){stopWork();s=state;initial=E.clone(s);events=[];frames=[E.clone(s)];skillMode=false;replayIndex=null;lastArchive=null;screen='game';save();render();}
 function watchOnline(){Online.watch(data=>{if(data.error){toast(data.error);return;}if(screen!=='game')return;s=data.state;frames.push(E.clone(s));render();});render();}
 function viewed(){return replayIndex===null?s:frames[replayIndex];}
 function gameHTML(){
  const v=viewed(),p=v.players[v.current],ter=E.territory(v),live=replayIndex===null,interactive=live&&!busy&&(!p.ai||!!tutorial)&&v.status==='PLAYING'&&(!Online.active||Online.ready&&Online.seat===v.current);
  const cards=v.players.map((q,i)=>`<article class="player-card ${i===v.current?'current':''}" style="--player:${q.color}"><div class="player-name"><span class="player-badge">${i+1}</span><strong>${esc(q.name)}</strong></div><div class="player-detail"><span>${ter.scores[i]===null?t('contested'):`<span class="score">${ter.scores[i]}</span> ${t('secured')}`}</span><span>${q.ai?'AI':''}</span></div><div class="player-detail"><span>${q.skill||'—'}</span><span class="skill-status">${q.used?t('used'):q.skill?t('ready'):'—'}</span></div></article>`).join('');
  const phase=v.phase==='MOVE'?'move':v.phase==='BUILD'?'build':'post',phaseNum=v.phase==='MOVE'?'01':v.phase==='BUILD'?'02':'03';
  const canSkill=interactive&&!p.used&&p.skill&&(p.skill==='LOCKDOWN'?v.phase==='POST_BUILD':v.phase==='MOVE'&&v.movePath.length===1&&!v.sprint);
  let right=v.status==='PLAYING'?`<div class="phase-block"><div class="phase-step">${busy?t('thinking'):phaseNum+' / '+t('turn')+' '+v.turn}</div><h2>${t(phase)}</h2><p>${skillMode?t('skillPrompt'):t(phase+'Help')}</p>${v.phase==='MOVE'?`<div class="steps"><strong>${v.remaining}</strong><div><div class="eyebrow" style="font-size:10px;margin-bottom:8px">${t('moves')}</div><div class="step-dots">${Array.from({length:v.sprint?5:3},(_,i)=>`<i class="${i>=v.remaining?'off':''}"></i>`).join('')}</div></div></div>`:''}<div class="controls">${interactive&&v.phase==='MOVE'?btn('stay','confirm','primary'):''}${interactive&&v.phase==='POST_BUILD'?btn('end','end','primary'):''}${live&&v.casual&&events.length&&!tutorial?btn('undoTurn','undoTurn','ghost small',busy?'disabled':''):''}</div></div>${p.skill?`<section class="skill-card"><span class="eyebrow">${t('skill')} / ${p.used?t('used'):t('ready')}</span><h3>${p.skill}</h3><p>${skillDesc(p.skill)}</p>${canSkill&&p.skill!=='LOCKDOWN'?btn(skillMode?'cancel':'use','skill',skillMode?'':'primary'):''}${v.temporary.length?`<p style="margin-top:12px;color:#c49cff">${t('temp')}</p>`:''}</section>`:''}`:resultHTML(v);
  right+=`<section class="turn-log"><div class="eyebrow">${t('log')}</div><ol>${events.slice(0,live?events.length:replayIndex).slice(-5).reverse().map(e=>`<li><time>${e.turn.toString().padStart(2,'0')}</time><span>${esc(v.players[e.player].name)} · ${t('action_'+e.action.type)}${e.action.to!==undefined?' '+coordinate(e.action.to):''}</span></li>`).join('')}</ol></section>`;
  const winner=v.status==='OVER'?v.result.winners.map(i=>esc(v.players[i].name)).join(' & '):'';
  return `${tutorial?tutorialHTML():''}${Online.active?`<div class="room-banner"><strong>${t('roomCode')}: ${Online.code}</strong><span>${Online.ready?t('onlineReady'):t('waitingRoom')}</span><button class="small" data-action="copyRoom">${t('copyRoom')}</button></div>`:''}<main class="game-layout"><aside class="left-rail"><div class="eyebrow rail-title">${t('territories')}</div>${cards}<div class="legend"><div><i class="swatch"></i>${t('contested')}</div><div><i class="swatch" style="background:#c4c8c0"></i>${v.walls.length} / 144</div><p>${t('keyboard')}</p></div></aside><section class="board-panel"><div class="board-top"><span class="eyebrow">${live?t('round'):t('replayLabel')} ${live?String(v.round).padStart(2,'0'):replayIndex+' / '+(frames.length-1)}</span><div class="mode-tabs">${['classic','territory','analysis'].map(k=>`<button data-mode="${k}" class="${prefs.mode===k?'selected':''}">${t(k)}</button>`).join('')}</div></div>${R.board(v,{mode:prefs.mode,hints:prefs.hints,skill:skillMode,interactive,label:t('overview')})}<div class="board-caption">${t(prefs.mode+'Note')}</div>${v.status==='OVER'?`<div class="result-banner"><h2>${winner} ${t(v.result.winners.length>1?'tie':'winner')}</h2><p>${t('round')} ${v.round} · ${t('turn')} ${v.turn} · ${t('unclaimed')} ${v.result.unclaimed}</p></div>`:''}${!live?replayHTML():''}</section><aside class="right-rail">${right}</aside></main><footer class="bottom-tools"><div>${btn('rules','rules','ghost small')}${btn('restart','restart','ghost small')}${btn('replay','replay','ghost small')}${btn('history','history','ghost small')}</div><div><span class="saved-label">${t('saved')}</span>${btn('export','export','ghost small')}${btn('import','import','ghost small')}</div></footer>`;
 }
 function resultHTML(v){return `<div class="result-rail"><div class="phase-step">${v.status==='OVER'?'FINALE':t('blocked')}</div><h2>${t(v.status==='OVER'?'result':'blocked')}</h2>${v.status==='STALLED'?`<p>${t('blockedHelp')}</p>`:`<table class="ranking"><thead><tr><th>${t('rank')}</th><th>${t('area')}</th><th>${t('share')}</th></tr></thead><tbody>${v.players.map((p,i)=>({p,area:v.result.scores[i]})).sort((a,b)=>b.area-a.area).map(({p,area},i,arr)=>`<tr><td style="color:${p.color}">${arr.findIndex(x=>x.area===area)+1}. ${esc(p.name)}<br><small>${p.skill||'—'} · ${p.used?t('used'):t('ready')}</small></td><td>${area}</td><td>${(area/81*100).toFixed(1)}%</td></tr>`).join('')}</tbody></table>`}<div class="controls">${btn('again','restart','primary')}${btn('replay','replay')}${btn('home','home','ghost small')}</div></div>`;}
 function coordinate(c){return String.fromCharCode(65+c%9)+(9-Math.floor(c/9));}
 function replayHTML(){return `<div class="replay-bar">${btn('previous','prev','small',replayIndex===0?'disabled':'')}${btn(replayTimer?'pause':'play','play','small')}${btn('next','next','small',replayIndex===frames.length-1?'disabled':'')}<select id="replaySpeed" aria-label="${t('speed')}">${options([[.5,'.5×'],[1,'1×'],[2,'2×'],[4,'4×']],replaySpeed)}</select>${btn('live','live','small')}<input type="range" id="replayRange" min="0" max="${frames.length-1}" value="${replayIndex}" aria-label="${t('progress')}"></div>`;}
 async function perform(action,ai=false){
  if(busy&&!ai||screen!=='game'||replayIndex!==null)return;
  if(Online.active){if(!Online.ready||Online.seat!==s.current)return;busy=true;try{const data=await Online.submit(action);s=data.state;events.push({player:Online.seat,turn:s.turn,action:E.clone(action)});frames.push(E.clone(s));skillMode=false;}catch(e){toast(e.message);}finally{busy=false;render();}return;}
  const before=s;let after;try{after=E.apply(s,action);}catch{toast(t('illegal'));return;}
  const oldCurrent=s.current;busy=true;job++;
  // The committed state remains untouched during animation, preventing duplicate input.
  if(action.type==='MOVE'||action.type==='SKILL'&&['BREACH','RETREAT'].includes(before.players[oldCurrent].skill)){
   const path=action.type==='MOVE'?E.reach(before)[action.to]:E.skillOptions(before).find(o=>o.dir===action.dir)?.path;
   if(path?.length>1&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    const piece=document.querySelector(`[data-piece="${oldCurrent}"]`);
    if(piece){const keys=path.map(c=>{const [x,y]=R.xy(c);return {transform:`translate(${x}px,${y}px)`};});try{await piece.animate(keys,{duration:Math.min(380,path.length*85),easing:'ease-in-out'}).finished;}catch{}}
   }
  }
  if(screen!=='game'){busy=false;return;}
  s=after;events.push({player:oldCurrent,turn:before.turn,action:E.clone(action)});frames.push(E.clone(s));skillMode=false;sound();save();busy=false;
  if(s.status==='OVER'&&!tutorial&&lastArchive!==events.length){const archive=read('boundary.history',[]);archive.unshift({...pack(),date:new Date().toISOString()});write('boundary.history',archive.slice(0,12));lastArchive=events.length;}
  render();
 }
 function stopWork(){job++;busy=false;if(worker){worker.terminate();worker=null;}clearTimeout(scheduleAI.timer);clearInterval(replayTimer);replayTimer=null;}
 function scheduleAI(){
  clearTimeout(scheduleAI.timer);scheduleAI.timer=setTimeout(()=>{
   if(screen!=='game'||replayIndex!==null||tutorial||s.status!=='PLAYING'||!s.players[s.current].ai)return;
   busy=true;render();const id=++job;
   try{worker=worker||new Worker('js/ai-worker.js');worker.onmessage=async e=>{
    if(e.data.id!==id||id!==job)return;if(e.data.error){busy=false;toast(e.data.error);return;}
    for(const action of e.data.actions){if(screen!=='game'||replayIndex!==null)return;busy=false;await perform(action,true);clearTimeout(scheduleAI.timer);}
    busy=false;render();
   };worker.onerror=()=>{busy=false;toast('AI worker failed. Reload to retry.');};worker.postMessage({id,state:s,difficulty:s.players[s.current].difficulty});
   }catch{busy=false;toast('AI worker unavailable. Use a local HTTP server.');}
  },400);
 }
 function restore(data){
  if(!data||data.format!=='BOUNDARY'||data.version!==1||!Array.isArray(data.events)||data.events.length>20000)throw Error('INVALID_SAVE');
  let state=E.validate(data.initial);const states=[E.clone(state)];
  for(const ev of data.events){if(!ev||ev.player!==state.current||ev.turn!==state.turn)throw Error('INVALID_SAVE');state=E.apply(state,ev.action);states.push(E.clone(state));}
  E.validate(data.state);if(JSON.stringify(state)!==JSON.stringify(data.state))throw Error('INVALID_SAVE');
  stopWork();Online.stop();s=state;initial=E.clone(data.initial);events=E.clone(data.events);frames=states;replayIndex=null;skillMode=false;tutorial=0;screen='game';save();render();
 }
 function dialog(html){$('#modal').innerHTML=html+`<div class="dialog-end">${btn('close','close','small')}</div>`;$('#modal').showModal();}
 function settings(){dialog(`<div class="eyebrow">BOUNDARY</div><h2>${t('settings')}</h2><label>${t('language')}<select id="language">${options([['en','English'],['zh','简体中文']],prefs.lang)}</select></label><label>${t('range')}<input type="checkbox" id="hintToggle" ${prefs.hints?'checked':''}></label><label>${t('sound')}<input type="checkbox" id="soundToggle" ${prefs.sound?'checked':''}></label>`);}
 function archives(){const a=read('boundary.history',[]);dialog(`<div class="eyebrow">${t('archives')}</div><h2>${t('history')}</h2>${a.length?a.map((m,i)=>`<div class="archive-row"><div>${m.state.players.map(p=>esc(p.name)).join(' / ')}<p style="margin:4px 0 0;font-size:12px">${new Date(m.date).toLocaleDateString(prefs.lang==='en'?'en-GB':'zh-CN')} · ${m.state.turn} ${t('turn')}</p></div><button data-archive="${i}" class="small">${t('replay')}</button></div>`).join(''):`<p>${t('noHistory')}</p>`}`);}
 function tutorialHTML(){return `<section class="tutorial-banner"><div><span class="eyebrow">${t('tutorial')} / ${tutorial} OF 7</span><h3>${t('lesson'+tutorial)}</h3><p>${t('lesson'+tutorial+'body')}</p>${tutorial===6?`<div class="practice-skills">${E.SKILLS.map(k=>`<button class="small" data-practice="${k}">${k}</button>`).join('')}</div>`:''}</div><div>${btn(tutorial===7?'finishLesson':'nextLesson','nextLesson','primary small')}${btn('quitTutorial','home','ghost small')}</div></section>`;}
 function loadLesson(n,skill='BREACH'){
  tutorial=n;let q=E.create({players:[{name:prefs.lang==='zh'?'你':'You',skill:null},{name:prefs.lang==='zh'?'对手':'Opponent',skill:null}]});
  q.players[0].pos=40;q.players[1].pos=80;q.moveOrigin=40;q.movePath=[40];
  if(n===2)q=E.apply(q,{type:'CONFIRM'});
  if(n===3)q.walls=[E.edge(40,41),E.edge(31,32),E.edge(40,49)];
  if(n===4||n===5){q.players[0].pos=39;q.moveOrigin=39;q.movePath=[39];q.walls=Array.from({length:9},(_,r)=>E.edge(r*9+3,r*9+4)).filter(e=>e!==E.edge(39,40));if(n===5)q=E.apply(q,{type:'CONFIRM'});}
  if(n===6){q.players[0].skill=skill;q.walls=[E.edge(40,41),E.edge(41,42)];if(skill==='LOCKDOWN'){q=E.apply(q,{type:'CONFIRM'});q=E.apply(q,{type:'WALL',edge:E.edge(40,31)});}}
  begin(q);
 }
 document.addEventListener('click',async ev=>{
  const count=ev.target.closest('[data-count]');if(count){readSetup();config.count=+count.dataset.count;render();return;}
  const corner=ev.target.closest('[data-corner]');if(corner){readSetup();config.players[+corner.closest('[data-player]').dataset.player].pos=+corner.dataset.corner;render();return;}
  const mode=ev.target.closest('[data-mode]');if(mode){prefs.mode=mode.dataset.mode;savePrefs();render();return;}
  const practice=ev.target.closest('[data-practice]');if(practice){loadLesson(6,practice.dataset.practice);return;}
  const archive=ev.target.closest('[data-archive]');if(archive){const a=read('boundary.history',[])[+archive.dataset.archive];$('#modal').close();try{restore(a);stopWork();replayIndex=0;render();}catch{toast(t('importFail'));}return;}
  const cell=ev.target.closest('[data-cell]'),wall=ev.target.closest('[data-edge]');
  if((cell||wall)&&screen==='game'&&replayIndex===null&&!busy&&(!s.players[s.current].ai||tutorial)){
   if(wall&&s.phase==='BUILD')await perform({type:'WALL',edge:wall.dataset.edge});
   else if(cell){const to=+cell.dataset.cell;if(skillMode){const o=E.skillOptions(s).find(o=>o.dest===to);if(o)await perform({type:'SKILL',dir:o.dir});}else if(s.phase==='MOVE'&&E.reach(s)[to]){if(to!==s.players[s.current].pos)await perform({type:'MOVE',to});await perform({type:'CONFIRM'});}else if(s.phase==='POST_BUILD')await perform({type:'SKILL',to});}
   return;
  }
  const action=ev.target.closest('[data-action]')?.dataset.action;if(!action)return;
  if(busy&&['confirm','undo','skill','end','undoTurn','restart','home','replay','continue'].includes(action)){if(s?.players[s.current].ai)stopWork();else return;}
  switch(action){
   case 'local':case 'ai':stopWork();Online.stop();onlineMode=false;tutorial=0;config.players=Array.from({length:config.count},(_,i)=>({...config.players[i],ai:action==='ai'&&i>0}));screen='setup';render();break;
   case 'online':stopWork();Online.stop();onlineMode=true;tutorial=0;config.players=Array.from({length:config.count},(_,i)=>({...config.players[i],ai:false}));screen='setup';render();break;
   case 'copyRoom':navigator.clipboard?.writeText(location.origin+'/?room='+Online.code).then(()=>toast(t('copied'))).catch(()=>toast(Online.code));break;
   case 'joinRoom':dialog(`<h2>${t('joinRoom')}</h2><label>${t('roomCode')}<input id="joinCode" maxlength="6" autocomplete="off" style="text-transform:uppercase"></label><label>${t('name')}<input id="joinName" maxlength="40" value="Player"></label>${btn('joinRoom','confirmJoin','primary')}`);break;
   case 'confirmJoin':{const code=$('#joinCode').value.trim().toUpperCase(),name=$('#joinName').value.trim();try{const room=await Online.join(code,name);$('#modal').close();onlineMode=true;begin(room.state);watchOnline();}catch(e){toast(e.message);}break;}
   case 'start':start();break;
   case 'home':stopWork();Online.stop();tutorial=0;screen='menu';render();break;
   case 'lang':if(screen==='setup')readSetup();prefs.lang=prefs.lang==='en'?'zh':'en';savePrefs();render();break;
   case 'settings':settings();break;
   case 'close':$('#modal').close();break;
   case 'confirm':skillMode=false;await perform({type:'CONFIRM'});break;
   case 'undo':await perform({type:'UNDO_MOVE'});break;
   case 'end':await perform({type:'END'});break;
   case 'skill':if(s.players[s.current].skill==='SPRINT')await perform({type:'SKILL'});else {if(!E.skillOptions(s).length){toast(t('noSkillOptions'));break;}skillMode=!skillMode;render();}break;
   case 'rules':dialog(`<h2>${t('rules')}</h2><p>${t('rulesText')}</p>${E.SKILLS.map(k=>`<h3>${k}</h3><p>${skillDesc(k)}</p>`).join('')}`);break;
   case 'restart':if(Online.active){toast(t('onlineRestart'));break;}dialog(`<h2>${t('restart')}</h2><p>${t('confirmRestart')}</p>${btn('yes','doRestart','primary')}`);break;
   case 'doRestart':$('#modal').close();if(tutorial)loadLesson(tutorial);else begin(E.clone(initial));break;
   case 'continue':try{restore(read('boundary.save',null));}catch{toast(t('importFail'));}break;
   case 'export':if(tutorial)break;{const url=URL.createObjectURL(new Blob([JSON.stringify(pack(),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='boundary-match.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}break;
   case 'import':{const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{const f=input.files[0];if(!f)return;if(f.size>10e6){toast(t('importFail'));return;}try{restore(JSON.parse(await f.text()));toast(t('importOk'));}catch{toast(t('importFail'));}};input.click();}break;
   case 'history':archives();break;
   case 'replay':if(Online.active){toast(t('onlineReplay'));break;}stopWork();replayIndex=0;skillMode=false;render();break;
   case 'live':clearInterval(replayTimer);replayTimer=null;replayIndex=null;render();break;
   case 'prev':replayIndex=Math.max(0,replayIndex-1);render();break;
   case 'next':replayIndex=Math.min(frames.length-1,replayIndex+1);render();break;
   case 'play':if(replayTimer){clearInterval(replayTimer);replayTimer=null;render();}else{if(replayIndex>=frames.length-1)replayIndex=0;replayTimer=setInterval(()=>{if(replayIndex>=frames.length-1){clearInterval(replayTimer);replayTimer=null;}else replayIndex++;render();},800/replaySpeed);render();}break;
   case 'undoTurn':{if(Online.active){toast(t('onlineRestart'));break;}let i=frames.length-2;while(i>0&&frames[i].turn===s.turn)i--;while(i>0&&frames[i-1].turn===frames[i].turn)i--;s=E.clone(frames[i]);frames=frames.slice(0,i+1);events=events.slice(0,i);save();render();}break;
   case 'tutorial':loadLesson(1);break;
   case 'nextLesson':if(tutorial===7){tutorial=0;screen='setup';render();}else loadLesson(tutorial+1);break;
  }
 });
 document.addEventListener('change',ev=>{
  if(ev.target.id==='skills'){readSetup();render();}
  if(ev.target.id==='language'){prefs.lang=ev.target.value;savePrefs();render();$('#modal').close();settings();}
  if(ev.target.id==='hintToggle'){prefs.hints=ev.target.checked;savePrefs();render();}
  if(ev.target.id==='soundToggle'){prefs.sound=ev.target.checked;savePrefs();}
  if(ev.target.id==='replaySpeed'){replaySpeed=+ev.target.value;if(replayTimer){clearInterval(replayTimer);replayTimer=null;}render();}
 });
 document.addEventListener('input',ev=>{if(ev.target.id==='replayRange'){replayIndex=+ev.target.value;render();}});
 document.addEventListener('pointerover',ev=>{
  const cell=ev.target.closest('[data-cell]');if(!cell||screen!=='game'||busy||replayIndex!==null||s.phase!=='MOVE')return;
  let path=E.reach(s)[+cell.dataset.cell],broken=[];if(skillMode){const o=E.skillOptions(s).find(o=>o.dest===+cell.dataset.cell);path=o?.path;if(s.players[s.current].skill==='BREACH'&&path)broken=path.slice(1).map((p,i)=>E.edge(path[i],p)).filter(e=>s.walls.includes(e));}
  R.preview(path,broken);
 });
 document.addEventListener('pointerout',ev=>{if(ev.target.closest('[data-cell]'))R.preview([]);});
 document.addEventListener('keydown',ev=>{
  if(['INPUT','SELECT','TEXTAREA'].includes(ev.target.tagName)||$('#modal').open)return;
  if((ev.key==='Enter'||ev.key===' ')&&ev.target.matches('[role=button]')){ev.preventDefault();ev.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));return;}
  if(screen!=='game'||busy||replayIndex!==null||s.status!=='PLAYING'||s.players[s.current].ai&&!tutorial)return;
  const dir=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(ev.key);if(dir>=0&&s.phase==='MOVE'&&!skillMode){ev.preventDefault();const dest=E.step(s.players[s.current].pos,dir);if(dest>=0&&E.reach(s)[dest])perform({type:'MOVE',to:dest}).then(()=>perform({type:'CONFIRM'}));}
  if(ev.key==='Escape'&&skillMode){skillMode=false;render();}
 });
 render();
 const invite=new URLSearchParams(location.search).get('room');if(invite&&/^[A-Z0-9]{6}$/i.test(invite)){dialog(`<h2>${t('joinRoom')}</h2><label>${t('roomCode')}<input id="joinCode" maxlength="6" value="${invite.toUpperCase()}"></label><label>${t('name')}<input id="joinName" maxlength="40" value="Player"></label>${btn('joinRoom','confirmJoin','primary')}`);}else Online.resume().then(data=>{if(data&&screen==='menu'){onlineMode=true;begin(data.state);watchOnline();}}).catch(()=>Online.stop());
})();
