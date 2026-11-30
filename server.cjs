const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),handleRoom=require('./js/rooms-server.cjs');
const root=__dirname,port=Number(process.env.PORT||8099);
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname.startsWith('/api/'))return handleRoom(req,res,url);let p;try{p=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));}catch{res.writeHead(400).end();return;}
if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}fs.readFile(p,(err,b)=>{if(err){res.writeHead(404).end('Not found');return;}res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'})[path.extname(p)]||'text/plain','Cache-Control':'no-store'});res.end(b);});}).listen(port,process.env.HOST||'0.0.0.0',()=>console.log('BOUNDARY http://localhost:'+port));
module.exports=server;
