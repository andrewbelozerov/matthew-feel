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
