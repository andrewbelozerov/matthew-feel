"""Targeted real-browser C2 acceptance on built dist; no deployment or real data."""
from pathlib import Path
import functools, http.server, os, shutil, tempfile, threading, json
from playwright.sync_api import sync_playwright
APP=Path(__file__).resolve().parents[1]
assert (APP/'dist/index.html').is_file(), 'Build C2 dist first'
with tempfile.TemporaryDirectory() as tmp:
 root=Path(tmp);shutil.copytree(APP/'dist',root/'app');shutil.copytree(APP/'src',root/'raw')
 (root/'probe.html').write_text('<p>QA</p>')
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=root));threading.Thread(target=server.serve_forever,daemon=True).start()
 origin=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('chromium') or None,args=['--no-sandbox'])
   for role in ['child','adult']:
    context=browser.new_context(viewport={'width':320,'height':568},permissions=['clipboard-read','clipboard-write'],timezone_id='America/New_York')
    page=context.new_page();page.goto(origin+'/probe.html')
    data=page.evaluate('''async role=>{const db=await import('/raw/data.js'),x=await import('/raw/observations.js');await db.open();const p={id:crypto.randomUUID(),name:'Тест',role};await db.saveProfile(p);const today=x.localDate(Date.now()),previous=x.adjacentWeek(today,-1),dates=[previous,today];const records=[];for(const d of dates){const time=x.parseLocal(d+'T12:00:00');if(role==='child'){const r=db.mark(p,2).with(5,time);await db.add(r,p);records.push(r[0]);}else{const r={id:crypto.randomUUID(),authorId:p.id,authorName:p.name,createdAt:time,createdOffset:240,score:2,signs:[["speech",2]],note:'',source:null,eventAt:null};await x.adultRepo.add(r);records.push(r.id);}}return records;}''',role)
    page.goto(origin+'/app/');page.get_by_role('button',name='Меню',exact=True).click();page.get_by_role('button',name='Отправить записи',exact=True).click()
    def copy_ids():
     page.get_by_role('button',name='Копировать',exact=True).click();page.get_by_text('Скопировано. Вставьте в чат.',exact=True).wait_for()
     v=page.evaluate('navigator.clipboard.readText()');payload=json.loads(v.split(':',1)[1]);return [r[0] for r in payload['children']]+[r['id'] for r in payload['observations']]
    assert copy_ids()==[data[1]],'Default current week only'
    assert page.get_by_role('button',name='Следующая неделя').is_disabled()
    page.get_by_role('button',name='Предыдущая неделя').click();assert copy_ids()==[data[0]],'Previous week only'
    page.get_by_role('button',name='Предыдущая неделя').click();page.get_by_text('За эту неделю нет записей.',exact=True).wait_for();assert not page.get_by_role('button',name='Копировать',exact=True).count()
    page.get_by_role('button',name='Следующая неделя').click();assert copy_ids()==[data[0]],'Return to week'
    page.evaluate('document.documentElement.style.fontSize="200%"');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector(".family-dialog").scrollWidth<=document.querySelector(".family-dialog").clientWidth+1'),'Horizontal overflow'
    print('PASS weekly UI '+role,flush=True);context.close()
   browser.close()
 finally:server.shutdown()
