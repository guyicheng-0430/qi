importScripts('engine.js','ai.js');
self.onmessage=e=>{try{self.postMessage({id:e.data.id,actions:BoundaryAI.choose(e.data.state,e.data.difficulty)});}catch(err){self.postMessage({id:e.data.id,error:err.message});}};
