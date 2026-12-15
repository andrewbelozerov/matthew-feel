const namespace="matthew-feel:{scope}:", suffix="", files=[["LICENSE-QR.txt","5656f144e8ccdfe6261205b57e9f3d793a5a7d7b373b359f2bec42d3d20137c7",["text/plain"]],["assets/index-1KNsPc2Y.js","593f5663f358a202bfb0709af6fe3b9ce820441cf5e62fb993409d52810bcff4",["application/javascript","text/javascript"]],["assets/index-Dhp71aiQ.css","f40304b84429f41a8c78be00ccb69d922ae6192ef119edc90f23d99bfa248973",["text/css"]],["assets/logo-wordmark.svg","79148ece1d2dda300e96435910869b29cd819a50e5f8f0a391f46cd8e8a811ec",["image/svg+xml"]],["assets/vibe-1/apple-touch-icon.png","9ae2f27122280551d62155071523c851e3a886c573def6f3a7b05207070a587e",["image/png"]],["assets/vibe-1/favicon.ico","81fe5f1a93aa1fbe2f46f7b714606c50f0d03413219a4d01bc2bde4655830744",["image/vnd.microsoft.icon","image/x-icon","image/ico"]],["assets/vibe-1/favicon.svg","24232be1868d1ef3f2705509e929552454d61a3fc3fc3e25c7f6066cffe048d6",["image/svg+xml"]],["assets/vibe-1/icon-192.png","3af01fd75611482397dcc0a501e9d1282b080c08306ebc29aa9503764d0c0968",["image/png"]],["assets/vibe-1/icon-512.png","91d43e4f3a71cb4cdb791bcb3114de10798b9ff172d9e08f116380ada822929f",["image/png"]],["assets/vibe-1/maskable-192.png","f1e902af042e26d75228d51af70adca66bf19197f6c4f59665b01fbe1573ffd4",["image/png"]],["assets/vibe-1/maskable-512.png","68fff80a3f0ba629e36ae27ddd5a0daa7be2282f6a069f1560e4f3f949009678",["image/png"]],["index.html","fa329b3d8735cbe23b5722bd5ca0f45a7b6c0cfea763961c3b0ce55258b8719a",["text/html"]],["manifest.webmanifest","1d345bbd515d274f14f71e85ef2777a63bc2d0d2be20c2efbaaf1ec940b76606",["application/manifest+json","application/json"]]];
const revision="56b79f672153046d419e414d0838c6c345a03f8e658643af96387ee0d217d9a1";
// Generated from the common template. Release URLs are resolved within this app only.
const scope = self.registration.scope;
const prefix = namespace.replace('{scope}', scope);
const key = prefix + 'verified-' + revision + suffix;
const entries = new Map(files.map(([path, hash, types]) => [
  new URL(path,scope).href, {hash,types}
]));
const shell = new URL('index.html',scope).href;
const downloads = new Map();

async function download(url) {
  const expected = entries.get(url);
  for (let attempt=0; attempt<2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(), 20000);
    try {
      const response = await fetch(url,{cache:'no-store',redirect:'error',
        credentials:'same-origin',signal:controller.signal});
      const mime = (response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
      if(response.status!==200 || response.redirected || response.url!==url ||
         !expected.types.includes(mime)) throw Error('Unexpected response for '+url);
      const bytes = await response.clone().arrayBuffer();
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      const hex = Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
      if(hex!==expected.hash) throw Error('Release mismatch at '+url);
      return response;
    } catch(e) {
      if(attempt || !(e instanceof TypeError || e.name==='AbortError')) throw e;
    } finally { clearTimeout(timer); }
  }
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  // A unique key per asset set AND template. Never delete the active cache here.
  const cache=await caches.open(key);
  try {
    for(const url of entries.keys()) await cache.put(url,await download(url));
  } catch(e) {
    await caches.delete(key);
    throw e;
  }
})()));
// Activation waits for all old clients, including any open profile editors.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()) {
    if(name.startsWith(prefix) && name!==key) await caches.delete(name);
  }
  await self.clients.claim();
})()));
async function serve(url) {
  try {
    const cache=await caches.open(key);
    const hit=await cache.match(url);
    if(hit) return hit;
    if(!downloads.has(url)) {
      const repair=download(url).then(async response=>{
        await cache.put(url,response.clone());
        return response;
      }).finally(()=>downloads.delete(url));
      downloads.set(url,repair);
    }
    return (await downloads.get(url)).clone();
  } catch(e) {
    return new Response('Не удалось загрузить файл. Проверь соединение и открой приложение ещё раз.',
      {status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
  }
}
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET'||!r.url.startsWith(scope)) return;
  const url=new URL(r.url);
  if(r.mode==='navigate') {
    url.search='';
    if(url.href===scope || url.href===shell) return event.respondWith(serve(shell));
  }
  if(entries.has(r.url)) event.respondWith(serve(r.url));
});
