"""C7 targeted browser acceptance. Use real built dist and isolated synthetic profiles. No deployment."""
from pathlib import Path
import functools, http.server, os, shutil, tempfile, threading, json
from playwright.sync_api import sync_playwright,expect
APP=Path(__file__).resolve().parents[1]
OUT=Path(os.getenv('OUT','../plain/screens'));OUT.mkdir(exist_ok=True)
assert (APP/'dist/index.html').is_file(), 'Build C7 dist first'
with tempfile.TemporaryDirectory() as tmp:
 root=Path(tmp);shutil.copytree(Path(os.getenv('BUILD','dist')),root/'app');shutil.copytree(APP/'src',root/'raw');(root/'probe.html').write_text('<p>VIBE QA</p>')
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
    for width in [390,320,424]:
     a=browser.new_page(viewport=dict(width=width,height=844),color_scheme=theme,timezone_id='Asia/Tbilisi')
     a.add_init_script("""let seq=10;crypto.randomUUID=()=>'00000000-0000-4000-8000-'+String(seq++).padStart(12,'0')""")
     a.clock.set_fixed_time('2026-12-15T20:45:00+04:00')
     enter(a,'Взрослый','Анна')
     def take(n):
      a.wait_for_timeout(260)
      assert a.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
      a.screenshot(path=str(OUT/f'{theme}-{width}-{n}.png'),full_page=n=='day')
     take('start');mark(a,'Весёлый');take('marked');a.get_by_role('textbox').fill('После школы рассказал, как прошла контрольная.');a.get_by_role('textbox').scroll_into_view_if_needed();take('comment')
     a.set_viewport_size(dict(width=width,height=350));a.get_by_role('textbox').focus();take('keyboard')
     if 'BUILD' not in os.environ:
      for loc in [a.get_by_role('textbox')]:
       box=loc.bounding_box();check(box['y']>=50 and box['y']+box['height']<=350,'editor visible '+theme+str(width)+str(box))
     a.set_viewport_size(dict(width=width,height=844))
     raw(a,"""const id=i=>'00000000-0000-4000-8000-00000000000'+i,t=h=>Date.parse('2026-12-15T'+h+':00+04:00');
     const children=['08:05','12:30','16:10','19:15'].map((h,i)=>[crypto.randomUUID(),id(1),'Матвей','child',[3,4,2,3][i],t(h),240]);
     const observations=['09:10','12:35','12:37','12:39','17:40','19:17'].map((h,i)=>({id:crypto.randomUUID(),authorId:i%2?p.id:id(2),authorName:i%2?p.name:'Андрей',createdAt:t(h),createdOffset:240,sign:['usual','nervous','hands','speech','slow','cheerful'][i],note:['','Перед выходом','Собирал рюкзак.','Хотел рассказать о задаче, несколько раз начинал сначала. Через пару минут продолжил спокойно.','','На прогулке'][i]}));await x.mergeAll({children,observations},p);""")
     button(a,'Посмотреть').click();a.locator('.v-day').wait_for();assert a.locator('[data-row]').count()==11;a.evaluate('scrollTo(0,0)');take('day')
     if 'BUILD' not in os.environ:
      assert a.locator('.g5').count()==2
      a.locator('.v-cluster:has(b)').first.click()
      check(a.locator('li[data-selected=true]').count()==2,'cluster selects pair '+theme+str(width))
     a.close()
   browser.close()
 finally:server.shutdown()
