import os,threading,http.server,functools,shutil,tempfile,pathlib,json
from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path(tempfile.mkdtemp())
site=root/'matthew-feel'
def deploy(path):
    shutil.copytree(path,site,dirs_exist_ok=True)
deploy('dist')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        del self.headers["If-Modified-Since"]
        super().do_GET()
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/matthew-feel/'
pw=sync_playwright().start()
b=pw.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),args=['--no-proxy-server'])
Path('results').mkdir(exist_ok=True)
def start(role,theme):
    global p,L,tag
    tag=theme+'-'+role
    p=b.new_context(viewport={'width':424,'height':924},is_mobile=True,has_touch=True,color_scheme=theme).new_page()
    p.set_default_timeout(3500)
    p.on('pageerror',lambda e:print(e))
    L=p.locator
    p.goto(url)
    shot("install")
    click('Продолжить в браузере')
    if role=='child':click('Ребёнок')
    p.fill('#name','Тест')
    click('Начать')
    L('.face').first.wait_for()
def click(t):p.get_by_text(t,exact=True).first.click()
def shot(n):
    p.wait_for_timeout(130)
    p.screenshot(path=f'results/{tag}-{n}.png')
def face(i):L('.face').nth(i).click()
def detail(i):L('.detail').nth(i).click()
def rows():
    return p.evaluate("""async()=>new Promise(resolve=>{
      const db=indexedDB.open("matthew-feel");
      db.onsuccess=()=>{const r=db.result.transaction("history").objectStore("history").getAll();r.onsuccess=()=>{resolve(r.result);db.result.close()}}
    })""")
def check(cond,msg):
    assert cond,msg
    print("PASS",msg,flush=True)
def button(s):p.get_by_role("button",name=s,exact=True).click()
def menu():button('Меню')
def close():button('Закрыть')
def wait(n):p.wait_for_timeout(n)
def geo():return L('.face').evaluate_all('els=>els.map(e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])')
def view():button("Посмотреть");L('.chart').wait_for()
def receive(text):
    menu();click("Получить");L('#received').fill(text);click("Добавить");L(".response:not(:empty)").wait_for()
    return L('.response').inner_text()
def export():
    menu();click("Поделиться");return L('textarea').input_value()
def changeVersion(path):
    deploy(path)
    p.evaluate("""async()=>{const r=await navigator.serviceWorker.ready;await r.update()}""")
    p.wait_for_function("async()=>!!(await navigator.serviceWorker.ready).waiting")
    ctx=p.context
    p.close()
    waitpage=ctx.new_page()
    waitpage.wait_for_timeout(850)
    return waitpage
print('Chromium',b.version)
for theme in ['light','dark']:
    start('child',theme)
    g=geo()
    check(not L('.face[aria-pressed=true]').count() and not L('.detail').first.is_visible(),'initial '+theme)
    shot('first');face(1);shot('second');assert geo()==g
    detail(2);shot('third')
    check(geo()==g and p.evaluate('document.documentElement.scrollHeight<=innerHeight') and L('.detail').evaluate_all('els=>els.every(e=>e.offsetHeight>=44)'),'geometry '+theme)
    before=rows()[0]
    detail(2);wait(60);assert not rows()[0].get('detail')
    detail(3);face(0);wait(60);after=rows()[0]
    assert after['detail']=='angry' and after['row'][4]==4
    check(before['row'][:4]+before['row'][5:]==after['row'][:4]+after['row'][5:],'edit identity')
    click('Отменить');wait(60);assert rows()==[]
    L('.face').first.dblclick();wait(80);assert len(rows())==1
    menu();shot('menu');assert not L('[data-go=view],[data-go=receive]').count()
    click('Профиль');shot('profile');close()
    plain=export();shot('copy');click("Копировать");wait(150);shot('clipboard');close()
    assert plain.startswith("VIBE1:")
    menu();p.keyboard.press('Escape')
    check(p.evaluate("document.activeElement.getAttribute('aria-label')==='Меню'"),'focus restored')
    face(0)
    L('[role=radio]').first.wait_for();L('[role=radio]').first.focus()
    p.keyboard.press('Space');L('[aria-checked=true]').wait_for()
    p.keyboard.press('ArrowDown',delay=80);wait(120)
    check(L('[aria-checked=true]').get_attribute('value')=='sad','keyboard radio')
    print('contrast',theme,p.evaluate("""()=>{
      const rgb=s=>s.match(/[0-9]+/g).slice(0,3).map(Number);
      function lum(s){return rgb(s).map(x=>x/255).map(x=>x<=0.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0)+.05}
      const bg=lum(getComputedStyle(document.body).backgroundColor);
      const ratio=c=>Math.max(bg/c,c/bg);
      return ['.face:last-child','.detail:first-of-type'].map(s=>ratio(lum(getComputedStyle(document.querySelector(s)).color)))
    }"""))
    click('Новая отметка')
    for w,h,scale in [(320,568,1),(375,812,1),(844,390,1),(320,568,2)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.evaluate(f'document.documentElement.style.fontSize="{scale*100}%"')
        face(2);detail(2);wait(80)
        check(p.evaluate('document.documentElement.scrollWidth<=innerWidth'),str((w,h,scale)))
        shot(str(w)+'-'+str(scale));click('Новая отметка')
    p.close()
    start('parent',theme)
    view();shot('empty');close()
    face(3);detail(5);shot('record')
    menu();shot('menu');close()
    check('Добавлено: 1' in receive(plain),'RC3 packet');shot('received');close()
    view();L('li small').first.wait_for();shot('history')
    check(L('li').count()==2 and 'Болит живот' in L('.chart').inner_text(),'history + authors')
    close()
    assert 'Не добавлено' in receive(plain[:-2]);shot('error');close()
    rich=export();assert rich.startswith('VIBE2:');close()
    p.close()
start('child','light')
for i in range(5):
    for j in range(7):
        face(i);L('.actions button').last.wait_for()
        if j<6:
            detail(j);L('[aria-checked=true]').wait_for()
        click('Новая отметка')
data=rows()
assert len(data)==35
for score in range(5):
    assert {x.get('detail') for x in data if x['row'][4]==score}=={None,'worried','sad','company','angry','tired','stomach'}
check(True,'35 UI combinations')
p.evaluate("""()=>{for(const k of ['add','put']){let orig=IDBObjectStore.prototype[k];IDBObjectStore.prototype[k]=function(...args){let r=orig.apply(this,args);if(this.name=='history'&&window.abortWrite===k)this.transaction.abort();return r}}window.abortWrite='add'}""")
face(0);L('text=Не удалось сохранить').wait_for();assert len(rows())==35
p.evaluate("window.abortWrite='put'");face(1);detail(1);L('text=Изменение не сохранено').wait_for()
check(len(rows())==36 and sum(bool(x.get('detail')) for x in rows())==30,'transaction abort')
p.evaluate("window.abortWrite=''");detail(2);wait(5100)
assert not L('text=Отменить').count()
p.context.set_offline(True);p.reload();face(0);wait(120)
check(len(rows())==37,'undo expiry + offline restart/write')
p.close()
# Replay the real RC3 distribution, without mocking SW or IndexedDB.
rc3=os.getenv('RC3','../RC3')
deploy(rc3)
start('parent','light')
face(1);wait(150)
original=export();close()
assert original.startswith('VIBE1:')
check('Не добавлено' in receive(rich) and len(rows())==1,'RC3 rejects VIBE2 intact')
def switch(path):
    global p,L
    p=changeVersion(path)
    L=p.locator
    p.set_default_timeout(4000)
    p.goto(url)
    L('.face').first.wait_for()
switch('dist')
assert L('.register').count()==1
check(export()==original,'SW RC3 to RC4 + profile and exact VIBE1')
close()
assert 'Добавлено: 2' in receive(rich)
close()
check(len(rows())==3,'combined RC3 and VIBE2')
switch(rc3)
check(not L('.register').count() and len(json.loads(export()[6:]))==3,'rollback RC3 reads base tuples')
close()
switch('dist')
check(any(x.get('detail') for x in rows()),'SW re-upgrade keeps refinements')
p.close()
deploy('dist')
shutil.copy('src/data.js',root/'db.js')
start('parent','dark')
print(p.evaluate("""async()=>{
const d=await import('/db.js');await d.open();
const person=await d.profile();
function ok(v){if(!v) throw Error("merge invariant")}
const a=d.mark(person,2), z=[...a,'sad'], other=[...a,'angry'];
await d.merge([a]);ok((await d.merge([z]))[2]===1);
ok((await d.merge([a]))[1]===1);
const b=[crypto.randomUUID(),...a.slice(1)];
await d.merge([[...b,'company']]);await d.merge([b]);
const c=d.mark(person,0);
for(const r of [other,a.with(4,3),a.with(1,crypto.randomUUID()),a.with(5,1)]){
  let rejected=false;
  try{await d.merge([c,r])}catch(e){rejected=e.message==='Conflict'}
  ok(rejected);
}
const snapshot=()=>d.snapshot(person);
let saved=await snapshot();ok(saved.length===2&&saved.every(r=>r[7]));
const packets=await d.pack(Array.from({length:85},()=>d.mark(person,1)));
const read=async t=>d.merge(await d.unpack(t));
for(const t of packets.slice(1).reverse()){await read(t);await read(t)}
ok((await snapshot()).length<87);
await read(packets[0]);ok((await snapshot()).length===87);
await d.add(c);await d.undo(c[0]);ok((await snapshot()).length===87);
await d.add(c);await snapshot();let blocked=false;
try{await d.undo(c[0])}catch{blocked=true}ok(blocked);
await d.edit(c,[...c,'tired']);ok((await snapshot()).find(r=>r[0]===c[0])[7]==='tired');
return 'PASS merge both orders, atomic conflicts, twins, '+packets.length+' batches, duplicate, missing, late, snapshot and undo'
}"""))
p.close()
b.close()
pw.stop()
server.shutdown()
shutil.rmtree(root)
