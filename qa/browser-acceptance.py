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
   for theme in ['light','dark']:
    for width,height in [(320,568),(390,844),(424,924)]:
     suffix=f'{theme}-{width}';cc=browser.new_context(viewport={'width':width,'height':height},color_scheme=theme,permissions=['clipboard-read','clipboard-write']);child=cc.new_page();enter(child,'Ребёнок','Ребёнок');g=geo(child,'.face');child.locator('.face').nth(1).click();child.get_by_text('Что чувствуешь?',exact=True).filter(visible=True).wait_for();check(geo(child,'.face')==g,'child geometry '+suffix);child.get_by_text('Болит живот',exact=True).click();child.get_by_text('Отмечено',exact=True).filter(visible=True).wait_for();check(geo(child,'.face')==g,'child detail '+suffix);snap(child,suffix+'-child');cc.close()
     ac=browser.new_context(viewport={'width':width,'height':height},color_scheme=theme,permissions=['clipboard-read','clipboard-write']);adult=ac.new_page();enter(adult,'Взрослый','Наблюдатель');check(adult.locator('.adult-tile').count()==6 and not adult.locator('.face,.matrix-cell').count(),'only six tiles '+suffix);check(adult.get_by_role('textbox').is_disabled(),'comment not required');a=geo(adult,'.adult-tile');snap(adult,suffix+'-adult')
     mark(adult,'Трудности с речью');mark(adult,'Повторяющиеся движения рук');check(geo(adult,'.adult-tile')==a,'stable tile geometry '+suffix);snap(adult,suffix+'-marked');r=records(adult)['observations'];check(len(r)==2 and {x['sign'] for x in r}=={'speech','hands'},'separate events '+suffix)
     field=adult.get_by_role('textbox',name='Комментарий');field.press_sequentially('После прогулки');expect(field).to_have_value('После прогулки');snap(adult,suffix+'-comment');r=records(adult)['observations'];check(len(r)==2 and next(x for x in r if x['sign']=='hands')['note']=='После прогулки' and next(x for x in r if x['sign']=='speech')['note']=='','comment bound to event '+suffix)
     mark(adult,'Как обычно');button(adult,'Отменить').click();expect(adult.locator('.adult-feedback [role=status]')).to_have_text('');check(len(records(adult)['observations'])==2,'undo latest only '+suffix)
     before=records(adult);button(adult,'Меню').click();button(adult,'Закрыть').click();check(records(adult)==before,'menu has no storage effects '+suffix)
     button(adult,'Посмотреть').click();adult.locator('.v-day').wait_for();check(adult.locator('.v-mark[data-level="5"]').count()==2 and not adult.locator('.v-lines line,.v-guide.g0').count(),'adult-only timeline '+suffix);check(adult.get_by_text('Трудности с речью',exact=True).is_visible() and adult.get_by_text('Повторяющиеся движения рук',exact=True).is_visible(),'chronology labels '+suffix);snap(adult,suffix+'-view-adult')
     raw(adult,"const c={id:crypto.randomUUID(),role:'child',name:'Ребёнок'};await x.mergeAll({children:[db.mark(c,3),db.mark(c,1)],observations:[]},p);")
     button(adult,'Отметить').click();button(adult,'Посмотреть').click();adult.locator('.v-guide.g0').wait_for();check(adult.locator('.v-mark[data-level="5"]').count()==2 and adult.locator('.v-lines line').count()==1,'mixed graph separates adult events '+suffix);snap(adult,suffix+'-view-mixed')
     button(adult,'Предыдущая неделя').click();date=adult.locator('input[type=date]').input_value();button(adult,'Отметить').click();button(adult,'Посмотреть').click();check(adult.locator('input[type=date]').input_value()==date,'retained date '+suffix)
     button(adult,'Отметить').click();mark(adult,'Весёлый');expect(field).to_have_value('');field.fill('Проверка');button(adult,'Нервничает').click();expect(field).to_have_value('');check(any(v['note']=='Проверка' and v['sign']=='cheerful' for v in records(adult)['observations']),'next tile preserves comment '+suffix)
     adult.evaluate('document.documentElement.style.fontSize="200%"');check(adult.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'no horizontal overflow 200% '+suffix);ac.close()
   browser.close()
 finally:server.shutdown()
