const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'public');
fs.mkdirSync(out,{recursive:true});
for(const item of ['index.html'])fs.copyFileSync(path.join(root,item),path.join(out,item));
for(const folder of ['css','js']){
 const dir=path.join(out,folder);fs.mkdirSync(dir,{recursive:true});
 for(const name of fs.readdirSync(path.join(root,folder))){if(!name.endsWith('.js')&&!name.endsWith('.css'))continue;fs.copyFileSync(path.join(root,folder,name),path.join(dir,name));}
}
const source=fs.readFileSync(path.join(root,'js','engine.js'),'utf8');
const start=source.indexOf('(function(root){'),end=source.indexOf(" if(typeof module!=='undefined'&&module.exports)module.exports=api;");
if(start<0||end<0)throw Error('Engine export pattern changed; update the Cloudflare build.');
const inner=source.slice(start+'(function(root){'.length,end);
fs.writeFileSync(path.join(root,'cloudflare','engine.mjs'),`// Generated from js/engine.js by npm run build:cloudflare. Do not edit.\nconst Boundary = (()=>{${inner}return api;\n})();\nexport default Boundary;\n`);
console.log('Prepared public assets and Cloudflare rules module.');
