"""Real IndexedDB checks using the current source (no dist required)."""
from pathlib import Path
import functools, http.server, os, shutil, threading
from playwright.sync_api import sync_playwright
APP=Path(__file__).resolve().parents[1]
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(APP)))
threading.Thread(target=httpd.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('chromium') or None,args=['--no-sandbox'])
  page=browser.new_page();page.goto(f'http://127.0.0.1:{httpd.server_port}/src/')
  result=page.evaluate('''async()=>{
   const db=await import('/src/data.js'),x=await import('/src/observations.js'),{AdultSession}=await import('/src/parent-session.js');
   const results=[];const check=(v,label)=>{if(!v)throw Error(label);results.push(label)};
   const rejects=async fn=>{try{await fn();return false}catch{return true}};
   await db.open();const p={id:crypto.randomUUID(),role:'adult',name:'Взрослый'},c={id:crypto.randomUUID(),role:'child',name:'Ребёнок'};
   await db.saveProfile(p);check((await db.profile()).role==='adult','fresh profile');
   const date='2026-12-14',time=x.parseLocal(date+'T12:00:00'),s=new AdultSession(p,{now:()=>time});
   await Promise.all([s.run({type:'sign',value:'speech'}),s.run({type:'sign',value:'hands'}),s.run({type:'sign',value:'usual'})]);
   check((await x.readAll(p)).observations.length===3&&s.row.sign==='usual','serialized distinct real writes');
   s.updateDraft('После школы');check(await s.run({type:'saveDraft'})==='saved','comment edit');
   check((await db.saveCommentPreset(p,'После прогулки')).includes('После прогулки'),'local preset saved');
   const child=db.mark(c,3).with(5,time),r=s.row;
   const b={children:[[...child,'tired']],observations:[]};
   const a=await x.mergeAll(b,p);check(a.added===1,'child import');
   check((await x.mergeAll(b,p)).duplicate===1,'idempotent import');
   const other={...r,id:crypto.randomUUID(),authorId:crypto.randomUUID()};
   const bad={children:[db.mark(c,1)],observations:[other,{...r,note:'Conflict'}]};
   check(await rejects(()=>x.mergeAll(bad,p)),'conflict rejected');
   const after=await x.readAll(p);check(after.children.length===1&&after.observations.length===3,'atomic conflict');
   const packet=await x.prepareTransfer(p,date);check(packet.counts.children===1&&packet.counts.observations===3,'weekly export');
   check(await rejects(()=>x.adultRepo.edit(r,{...r,note:'Conflict'})),'export lock');
   check((await x.prepareTransfer(p,'2026-12-07')).messages.length===0,'empty previous week');
   check(await rejects(()=>db.saveProfile({...p,role:'child'},p)),'role protected');
   await db.open();check((await x.readAll(p)).observations.some(r=>r.sign==='usual'&&r.note==='После школы'),'persistence on reopen');
   check((await db.commentPresets(p)).includes('После прогулки'),'preset persistence on reopen');
   return results;
  }''')
  for label in result:print('PASS',label)
  print(f'TOTAL {len(result)} PASS');browser.close()
finally:httpd.shutdown()
