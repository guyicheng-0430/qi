(function(){
 let session=null,timer=null,callback=null,inFlight=false;
 const api=async(path,method='GET',data)=>{const res=await fetch('/api/rooms'+path,{method,headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,cache:'no-store'});const value=await res.json();if(!res.ok)throw Error(value.error||'NETWORK_ERROR');return value;};
 function set(data){session={code:data.code,seat:data.seat,token:data.token,revision:data.revision,ready:data.ready};sessionStorage.setItem('boundary.room',JSON.stringify(session));}
 async function create(config){const data=await api('','POST',{config});set(data);return data;}
 async function join(code,name){const data=await api('/'+code.toUpperCase()+'/join','POST',{name});set(data);return data;}
 async function resume(){let saved;try{saved=JSON.parse(sessionStorage.getItem('boundary.room'));}catch{}if(!saved?.code||!saved?.token)return null;const data=await api('/'+saved.code);session={...saved,revision:data.revision,ready:data.ready};return data;}
 function watch(fn){callback=fn;clearInterval(timer);timer=setInterval(async()=>{if(!session||inFlight)return;try{const data=await api('/'+session.code);if(data.revision!==session.revision||data.ready!==session.ready){session.revision=data.revision;session.ready=data.ready;callback?.(data);} }catch(e){callback?.({error:e.message});}},4000);}
 async function submit(action){if(!session)throw Error('NO_ROOM');inFlight=true;try{const data=await api('/'+session.code+'/actions','POST',{token:session.token,revision:session.revision,action});session.revision=data.revision;session.ready=data.ready;return data;}finally{inFlight=false;}}
 function stop(){clearInterval(timer);timer=null;callback=null;session=null;sessionStorage.removeItem('boundary.room');}
 window.Online={create,join,resume,watch,submit,stop,get active(){return !!session},get seat(){return session?.seat},get code(){return session?.code},get ready(){return !!session?.ready}};
})();
