"""Real Chromium acceptance; run after npm ci && npm run build, with playwright installed.
Uses only synthetic profiles and an isolated temporary HTTP origin. Never deploys.
"""
from pathlib import Path
import functools, http.server, os, shutil, tempfile, threading, uuid, json
from playwright.sync_api import sync_playwright
APP=Path(__file__).resolve().parents[1]
OUT=APP/'qa'/'results';OUT.mkdir(exist_ok=True)
if not (APP/'dist'/'index.html').is_file():raise SystemExit('Build dist first')
with tempfile.TemporaryDirectory() as tmp:
 root=Path(tmp);shutil.copytree(APP/'dist',root/'app');shutil.copytree(APP/'src',root/'raw');(root/'probe.html').write_text('<p>VIBE QA</p>')
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=root));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('chromium') or None,args=['--no-proxy-server'])
  def check(ok,label):
   assert ok,label;print('PASS',label,flush=True)
  def ctx(theme='light',width=390,height=844):return browser.new_context(viewport={'width':width,'height':height},color_scheme=theme,permissions=['clipboard-read','clipboard-write'])
  def raw(page,code,arg=None):return page.evaluate('async arg=>{const db=await import("/raw/data.js");const x=await import("/raw/observations.js");await db.open();'+code+'}',arg)
  def enter(page,role,name):
   page.goto(origin+'/app/');page.get_by_role('heading',name='Кто вы?').wait_for();check(page.get_by_role('button',name='Начать',exact=True).is_disabled(),'no preselected role')
   page.get_by_text(role,exact=True).click();page.locator('#name').fill(name);page.get_by_role('button',name='Начать',exact=True).click();page.locator('.face').first.wait_for()
  def menu(page,name):
   page.get_by_role('button',name='Меню',exact=True).click();page.get_by_role('button',name=name,exact=True).click()
  def close(page):page.get_by_role('button',name='Закрыть',exact=True).click()
  def snap(page,name):page.screenshot(path=str(OUT/(name+'.png')),full_page=True)
  def geo(page):return page.locator('.faces .face').evaluate_all('a=>a.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})')
  def records(page):return raw(page,'return await db.runDiary((h,m,s,end)=>{const a=h.getAll(),b=s.getAll();let n=2;const done=()=>{if(!--n)end([a.result,b.result])};a.onsuccess=done;b.onsuccess=done;},"readonly")')
  probe=browser.new_page();probe.goto(origin+'/probe.html');check(probe.locator('p').inner_text()=='VIBE QA','real origin accessible');probe.close()
  for theme in ['light','dark']:
   for width,height in [(320,568),(390,844),(424,924)]:
    cc=ctx(theme,width,height);child=cc.new_page();enter(child,'Ребёнок','Саша');g=geo(child);snap(child,f'{theme}-{width}-child');child.locator('.face').nth(1).click();child.get_by_text('Что чувствуешь?',exact=True).filter(visible=True).wait_for();check(geo(child)==g,'child first/second state geometry');child.get_by_text('Болит живот',exact=True).click();child.get_by_text('Отмечено',exact=True).filter(visible=True).wait_for();check(geo(child)==g,'child detail geometry');child.get_by_role('button',name='Новая отметка').click();
    menu(child,'Профиль');check(child.get_by_text('Ребёнок',exact=True).is_visible() and not child.get_by_role('radio',name='Взрослый').count(),'role locked after record');close(child)
    ac=ctx(theme,width,height);adult=ac.new_page();enter(adult,'Взрослый','Наблюдатель');snap(adult,f'{theme}-{width}-adult');a=geo(adult);check(all(abs(u-v)<=1 for x,y in zip(g,a) for u,v in zip(x,y)),f'shared face geometry {theme}/{width}')
    adult.locator('.face').nth(2).click();adult.get_by_text('Отмечено',exact=True).wait_for();adult.get_by_role('button',name='Трудности с речью: Сильно',exact=True).click();adult.get_by_role('button',name='Повторяющиеся движения рук: Умеренно',exact=True).click();adult.get_by_role('button',name='Трудности с речью: Сильно',exact=True).and_(adult.locator('[aria-pressed=true]')).wait_for();adult.get_by_text('Отмечено',exact=True).wait_for();before=records(adult);adult.get_by_role('button',name='Меню',exact=True).click();close(adult);check(records(adult)==before,'menu has no storage effects');check(geo(adult)==a,'adult geometry unchanged on selection');
    adult.get_by_role('button',name='Посмотреть',exact=True).click();adult.locator('.observation-view').wait_for();adult.locator('.v-day').wait_for();check(adult.locator('.v-day').count()==1 and adult.locator('.w-chronology').count()==1,'one graph and one chronology');check(not adult.locator('.w-controls,.w-period,.w-zoom,.v-nav').count(),'no filters/zoom/duplicate controls');snap(adult,f'{theme}-{width}-view');
    check(adult.get_by_text('Трудности с речью · сильно; Повторяющиеся движения рук · умеренно',exact=True).is_visible(),'intensity preserved in chronology');adult.get_by_role('button',name='Предыдущая неделя').click();date=adult.locator('input[type=date]').input_value();adult.get_by_role('button',name='Отметить',exact=True).click();adult.get_by_role('button',name='Посмотреть',exact=True).click();check(adult.locator('input[type=date]').input_value()==date,'date retained after tab switch');adult.get_by_role('button',name='Отметить',exact=True).click();adult.get_by_role('button',name='Нервничает: Слабо').click();adult.get_by_text('Отмечено',exact=True).wait_for();adult.get_by_role('button',name='Как обычно',exact=True).click();adult.get_by_role('button',name='Как обычно',exact=True).and_(adult.locator('[aria-pressed=true]')).wait_for();check(adult.locator('.matrix-cell[aria-pressed=true]').count()==0,'usual exclusive');snap(adult,f'{theme}-{width}-matrix-selected');
    for page in [child,adult]:
     page.evaluate('document.documentElement.style.fontSize="200%"');check(page.evaluate('document.documentElement.scrollWidth<=innerWidth'),'no horizontal overflow at 200%')
    ac.close();cc.close()
  # Fresh profile, permitted correction before records, immutable role afterwards.
  c=ctx();p=c.new_page();p.goto(origin+'/probe.html');ids={'id':str(uuid.uuid4()),'name':'Тест','role':'adult'}
  result=raw(p,"await db.saveProfile(arg);const allowed=await db.canCorrectProfile(arg);const child={...arg,role:'child'};await db.saveProfile(child,arg);const row=db.mark(child,2);await db.add(row,child);let rejected=false;try{await db.saveProfile({...child,role:'adult'},child)}catch{rejected=true}return {allowed,rejected,profile:await db.profile(),rows:await db.day(row[5],row[5]+1)};",ids)
  check(result['allowed'] and result['rejected'] and len(result['rows'])==1,'role correction only before records');c.close();browser.close()
 server.shutdown()
