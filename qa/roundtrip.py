"""C7 targeted browser acceptance. Use real built dist and isolated synthetic profiles. No deployment."""
from pathlib import Path
import functools, http.server, os, shutil, tempfile, threading, json
from playwright.sync_api import sync_playwright,expect
APP=Path(__file__).resolve().parents[1]
OUT=APP/'qa'/'results';OUT.mkdir(exist_ok=True)
assert (APP/'dist/index.html').is_file(), 'Build C7 dist first'
with tempfile.TemporaryDirectory() as tmp:
 root=Path(tmp);shutil.copytree(APP/'dist',root/'app');shutil.copytree(APP/'src',root/'raw');(root/'probe.html').write_text('<p>VIBE QA</p>')
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=root));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('chromium') or None,args=['--no-sandbox'])
   def check(ok,label):
    assert ok,label;print('PASS',label,flush=True)
   def raw(page,code):return page.evaluate('async()=>{const db=await import("/raw/data.js");const x=await import("/raw/observations.js");await db.open();const p=await db.profile();'+code+'}')
   def records(page):return raw(page,'return await x.readAll(p)')
   def button(page,name):return page.get_by_role('radio' if name in ('Посмотреть','Отметить') else 'button',name=name,exact=True)
   def enter(page,role,name):
    page.set_default_timeout(4500)
    page.goto(origin+'/app/');page.get_by_role('heading',name='Кто вы?').wait_for();check(button(page,'Начать').is_disabled(),'explicit role');page.get_by_text(role,exact=True).click();page.locator('#name').fill(name);button(page,'Начать').click();page.locator('.adult-tile' if role=='Взрослый' else '.face').first.wait_for()
   def geo(page,selector):return page.locator(selector).evaluate_all('a=>a.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})')
   def snap(page,name):
    page.wait_for_timeout(180)
    if name.endswith('comment'):page.locator('textarea').last.scroll_into_view_if_needed()
    page.screenshot(path=str(OUT/(name+'.png')),full_page=not name.endswith('comment'))
    if name.endswith('adult') and not 'view' in name:
     check(page.locator('.adult-tile').evaluate_all('''a=>a.every(b=>{let r=b.getBoundingClientRect();return [...b.querySelectorAll('.tile-content span,svg')].every(c=>{let t=c.getBoundingClientRect();return t.left>=r.left&&t.right<=r.right&&t.top>=r.top&&t.bottom<=r.bottom&&c.scrollWidth<=c.clientWidth+1})})'''),'content fits '+name)

   def mark(page,name):button(page,name).click();page.locator('.adult-feedback [role=status]').get_by_text('Отмечено').wait_for();page.locator('.adult-tile').first.wait_for(state='visible');page.wait_for_function('!document.querySelector(".adult-tile").disabled')
   probe=browser.new_page();probe.goto(origin+'/probe.html');check(probe.locator('p').inner_text()=='VIBE QA','real origin accessible');probe.close()
   def user(name):
    p=browser.new_page(viewport=dict(width=390,height=844),permissions=['clipboard-read','clipboard-write']);enter(p,'Взрослый',name);return p
   def click(p,n):button(p,n).click()
   def note(p,n):
    mark(p,'Весёлый');p.get_by_role('textbox').fill(n)
   a=user('Алиса')
   note(a,'Комментарий А')
   click(a,'Посмотреть');a.locator('.v-day').wait_for();click(a,'Отметить')
   check(records(a)['observations'][0]['note']=='Комментарий А','draft protected and saved')
   raw(a,"const c={id:crypto.randomUUID(),role:'child',name:'Дима'};await x.mergeAll({children:[db.mark(c,3)],observations:[]},p);")
   note(a,'Комментарий Б');click(a,'Меню');click(a,'Отправить записи');click(a,'Копировать');a.get_by_text('Скопировано. Вставьте в чат.',exact=True).wait_for()
   data=a.evaluate('navigator.clipboard.readText()');check('Локальный шаблон' not in data,'no custom template in message')
   b=user('Ирина');note(b,'Мой комментарий');click(b,'Меню');click(b,'Получить записи')
   for msg in ['Записи добавлены: 3','Новых записей нет.']:
    b.evaluate('v=>navigator.clipboard.writeText(v)',data);click(b,'Вставить');b.get_by_text(msg,exact=True).wait_for();check(True,msg)
   r=records(b);check(len(r['children'])==1 and len(r['observations'])==3 and {(v['authorName'],v['note']) for v in r['observations']}=={('Алиса','Комментарий А'),('Алиса','Комментарий Б'),('Ирина','Мой комментарий')},'authors and comments intact')
   check('Локальный шаблон' not in raw(b,'return await db.commentPresets(p)'),'recipient templates unchanged')
   browser.close()
 finally:server.shutdown()
