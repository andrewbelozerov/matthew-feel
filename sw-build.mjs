import {readFileSync as read,writeFileSync as write,readdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,extname} from 'node:path';
const hash=x=>createHash('sha256').update(x).digest('hex');
const types={
 '.ico':['image/vnd.microsoft.icon','image/x-icon','image/ico'],'.png':['image/png'],
 '.svg':['image/svg+xml'],'.html':['text/html'],'.css':['text/css'],
 '.js':['application/javascript','text/javascript'],
 '.webmanifest':['application/manifest+json','application/json'],'.txt':['text/plain']
};
const root='dist';
const names=readdirSync(root,{recursive:true})
 .filter(n=>n!=='NOTICE.txt' && n!=='sw.js' && statSync(join(root,n)).isFile())
 .map(n=>n.replaceAll('\\','/')).sort();
const html=read(join(root,'index.html'),'utf8');
const manifest=JSON.parse(read(join(root,'manifest.webmanifest'),'utf8'));
for(const path of [...manifest.icons.map(i=>i.src),...Array.from(html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g),m=>m[1])]){
 if(!names.includes(path.replace(/^\.\//,'')))throw Error('Missing resource '+path);
}
const files=names.map(path=>{
 const allowed=types[extname(path)];
 if(!allowed)throw Error('Unknown type: '+path);
 return [path,hash(read(join(root,path))),allowed];
});
const worker=read(new URL('worker.js',import.meta.url),'utf8');
const header='const namespace="matthew-feel:{scope}:", suffix="", files='+JSON.stringify(files)+';\n';
const js=header+'const revision="'+hash(header+worker)+'";\n'+worker;
const dest=join(root,'sw.js');
if(process.argv.includes('--check')){if(read(dest,'utf8')!==js)throw Error('Regenerate '+dest);}
else write(dest,js);
console.log(files.length,'assets',hash(js));
