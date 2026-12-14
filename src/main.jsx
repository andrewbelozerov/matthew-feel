import "./install.js";
import "./style.css";
import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ChartNoAxesColumn,
  Share,
  ClipboardPaste,
  SlidersHorizontal,
  Download,
} from "lucide-react";
import * as db from "./data";
import { Install, Profile, Receive, Send, standalone, Btn, Icon } from "./ui";
import { FeelScale } from "./feel";
import { AdultRecorder } from "./parent";
import {RecorderActions} from "./registrar";
import { ObservationView } from "./workspace.jsx";
import "./simple.css";
import { prepareTransfer, localDate, transferWeek, adjacentWeek } from "./observations";
const theme = matchMedia("(prefers-color-scheme: dark)");
function sync() {
  document.documentElement.dataset.theme = theme.matches ? "dark" : "light";
}
sync();
theme.addEventListener("change", sync);
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js", { updateViaCache: "none" })
    .catch(() => (document.documentElement.dataset.cache = "error"));
// Compensate only for a zoom left behind by setup. Never lock pinch zoom.
let setupFocus = false;
document.addEventListener("focusin", (e) => {
  if (e.target.matches(".setup input, .setup textarea")) setupFocus = true;
});
window.addEventListener(
  "touchstart",
  (e) => {
    if (e.touches.length > 1) {
      setupFocus = false;
      viewport();
    }
  },
  { passive: true },
);
function viewport() {
  const v = window.visualViewport;
  const fit = setupFocus && v && v.scale > 1.01 && v.width >= 264;
  const style = document.documentElement.style;
  style.setProperty("--left", (fit ? v.offsetLeft : 0) + "px");
  style.setProperty(
    "--right",
    (fit ? Math.max(0, innerWidth - v.offsetLeft - v.width) : 0) + "px",
  );
  style.setProperty("--screen", fit ? v.height + "px" : "100dvh");
  document.documentElement.style.setProperty(
    "--vh",
    (v?.height || innerHeight) + "px",
  );
  document.documentElement.style.setProperty(
    "--offset",
    (v?.offsetTop || 0) + "px",
  );
}
viewport();
for (const t of ["scroll", "resize"])
  window.visualViewport?.addEventListener(t, viewport);
import {version} from "../package.json";
function PublicLink(){
 const url="https://andrewbelozerov.github.io/matthew-feel/";
 const [status,set]=useState(''),[show,reveal]=useState(false);
 return <div className="flow">{navigator.share&&<Btn onClick={async()=>{try{await navigator.share({url})}catch(e){if(e.name!=='AbortError'){reveal(true);set('Используйте копирование.')}}}}>Отправить ссылку</Btn>}
 <Btn variant={navigator.share?'outline':'solid'} onClick={async()=>{try{await navigator.clipboard.writeText(url);set('Ссылка скопирована')}catch{reveal(true);set('Выделите адрес и скопируйте.')}}}>Копировать ссылку</Btn>
 <Btn size="sm" variant="ghost" onClick={()=>reveal(v=>!v)}>{show?'Скрыть адрес':'Показать адрес'}</Btn>{show&&<p className="public-address">{url}</p>}<p>Записи не передаются.</p><p role="status">{status}</p></div>;
}
const weekFormat=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
function weekText(day){const {start,end}=transferWeek(day),a=new Date(start+'T00:00:00Z'),b=new Date(end+'T00:00:00Z');return weekFormat.formatRange?weekFormat.formatRange(a,b):weekFormat.format(a)+' — '+weekFormat.format(b);}
const menu={send:['Отправить записи',Share],receive:['Получить записи',ClipboardPaste],profile:['Профиль',SlidersHorizontal],link:['Поделиться приложением',Share],install:['Как установить',Download]};
function Workspace({ p, save }) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    viewport();
    const h=document.querySelector('.app-header');
    const syncHeight=()=>{if(h)document.documentElement.style.setProperty('--ux-head-height',h.getBoundingClientRect().height+'px')};
    syncHeight();const observer=new ResizeObserver(syncHeight);if(h)observer.observe(h);
    return()=>observer.disconnect();
  }, []);
  const [added, hideInstall] = useState(window.P02.installed());
  useEffect(()=>{const done=()=>{hideInstall(true);go(x=>x==="install"?"root":x)};window.addEventListener("appinstalled",done);return()=>window.removeEventListener("appinstalled",done)},[]);
  const [page, go] = useState(""),
    [row, setRow] = useState(null),
    [error, tell] = useState(""),
    [undoable, allow] = useState(false),
    [batch, prepare] = useState(undefined),
    [sendDay,setSendDay]=useState(()=>localDate(Date.now())),
    [tab,setTab]=useState("record"),[refreshKey,reload]=useState(0),[viewDay,setViewDay]=useState(()=>localDate(Date.now()));
  const parent = p.role === "adult",
    recorder = useRef(null),
    opening = useRef(false),
    btn = useRef(),
    panel = useRef(),
    last = useRef(""),
    guard = useRef(false),
    deadline = useRef(0),
    epoch = useRef(0),
    timer = useRef();
  useEffect(() => {
    const exit = () => {
      if (document.hidden) clear();
    };
    document.addEventListener("visibilitychange", exit);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", exit);
    };
  }, []);
  function clear() {
    ++epoch.current;
    clearTimeout(timer.current);
    deadline.current = 0;
    allow(false);
    setRow(null);
    tell("");
  }
  async function write(next) {
    if (guard.current) return;
    guard.current = true;
    const session = epoch.current;
    tell("");
    try {
      if (row) await db.edit(row, next,p);
      else await db.add(next,p);
      if (session !== epoch.current || document.hidden) return;
      setRow(next);
      if (!row) {
        deadline.current = performance.now() + 5000;
        allow(true);
        timer.current = setTimeout(() => allow(false), 5000);
      }
    } catch {
      if (session === epoch.current)
        tell(row ? "Изменение не сохранено" : "Не удалось сохранить");
    } finally {
      guard.current = false;
    }
  }
  function rate(score) {
    if (!row) return write(db.mark(p, score));
    if (row[4] !== score) write(row.map((v, i) => (i === 4 ? score : v)));
  }
  function refine(code) {
    if(!row)return;
    const next = row.slice(0, 7);
    if (code !== row[7]) next.push(code);
    write(next);
  }
  async function cancel() {
    if (guard.current || performance.now() >= deadline.current) return;
    guard.current = true;
    try {
      await db.undo(row[0],p);
      clear();
    } catch {
      tell("Не удалось отменить");
    } finally {
      guard.current = false;
    }
  }
  async function finishRecord(){
    if(opening.current||guard.current)return false;
    opening.current=true;
    try{if(parent&&tab==='record'&&!await recorder.current?.finish())return false;clear();return true;}
    finally{opening.current=false;}
  }
  async function switchTab(next){if(next===tab||page)return;if(tab==='record'&&!await finishRecord())return;setTab(next);window.scrollTo(0,0);}
  function close(){go('');prepare(undefined);last.current='';requestAnimationFrame(()=>btn.current?.focus({preventScroll:true}));}
  function back(){go('root');prepare(undefined);}
  async function enter(id){
    if(['send','receive','profile'].includes(id)&&!await finishRecord()){close();return;}
    last.current=id;prepare(undefined);if(id==='send')setSendDay(localDate(Date.now()));go(id);
  }
  useLayoutEffect(()=>{
    if(!page)return;const el=panel.current;if(!el)return;if(!el.open)el.showModal();el.scrollTop=0;
    const focus=page==='root'&&last.current?el.querySelector('[data-go="'+last.current+'"]'):null;
    (focus||el.querySelector('button'))?.focus({preventScroll:true});
  },[page]);
  useEffect(()=>{
    if(page!=='send')return;
    let live=true;prepare(undefined);
    prepareTransfer(p,sendDay).then(x=>{if(live)prepare(x)}).catch(()=>{if(live)prepare(null)});
    return()=>{live=false};
  },[page,p,sendDay]);
  function nextChild(){if(!guard.current){clear();document.querySelector('.face')?.focus();}}
  return <>
    <header className="app-header">
      {parent&&<div className="app-tabs" role="group" aria-label="Раздел"><Btn size="sm" variant="ghost" aria-pressed={tab==='record'} onClick={()=>switchTab('record')}>Отметить</Btn><Btn size="sm" variant="ghost" aria-pressed={tab==='view'} onClick={()=>switchTab('view')}>Посмотреть</Btn></div>}
      <Btn variant="ghost" className="icon app-menu" uniform aria-label="Меню" aria-expanded={!!page} ref={btn} onClick={()=>go('root')}><Menu/></Btn>
    </header>
    <main className={parent&&tab==='view'?'app-view':'app-record'}>
      {parent?(tab==='view'?<ObservationView p={p} refreshKey={refreshKey} day={viewDay} setDay={setViewDay}/>:<AdultRecorder ref={recorder} p={p}/>):<FeelScale rate={rate} row={row} refine={refine}><RecorderActions status={error||(row&&!row[7]?'Отмечено':'')} undoable={undoable} hasRow={!!row} onUndo={cancel} onNew={nextChild}/></FeelScale>}
    </main>
    {page&&<dialog className="family-dialog" aria-label={menu[page]?.[0]||'Меню'} ref={panel} onCancel={e=>{e.preventDefault();page==='root'?close():back();}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}}}>
      <div className="family-dialog-head">{page!=='root'?<Icon label="Назад" onClick={back}><ChevronLeft/></Icon>:<span/>}<h2>{menu[page]?.[0]||'Vibe'}</h2><Icon label="Закрыть" onClick={close}><X/></Icon></div>
      {page==='root'?<><nav className="family-menu">{Object.entries(menu).map(([id,[title,Symbol]])=>(parent||id!=='receive')&&(id!=='install'||!added)&&<Btn key={id} className="family-menu-row" variant="ghost" data-go={id} onClick={()=>enter(id)}><Symbol/><span>{title}</span><ChevronRight/></Btn>)}</nav><footer className="family-footer"><span>Matthew │ Vibe</span><span>{version}</span></footer></>:<div className="family-dialog-body">
        {page==='profile'&&<Profile p={p} done={v=>{save(v);close();}}/>}
        {page==='link'&&<PublicLink/>}{page==='install'&&<Install/>}
        {page==='receive'&&<Receive p={p} onReceived={()=>reload(v=>v+1)}/>}
        {page==='send'&&<><div className="flow"><div className="transfer-week" role="group" aria-label="Неделя передачи"><Icon label="Предыдущая неделя" disabled={transferWeek(sendDay).start==='1970-01-01'} onClick={()=>{prepare(undefined);setSendDay(adjacentWeek(sendDay,-1));}}><ChevronLeft/></Icon><span>{weekText(sendDay)}</span><Icon label="Следующая неделя" disabled={transferWeek(sendDay).start>=transferWeek(localDate(Date.now())).start} onClick={()=>{prepare(undefined);setSendDay(adjacentWeek(sendDay,1));}}><ChevronRight/></Icon></div></div><Send key={transferWeek(sendDay).start} batch={batch?.messages??(batch===null?null:undefined)} preview={batch} adult={parent}/></>}
      </div>}
    </dialog>}
  </>;
}
function App() {
  const [p, set] = useState(null),
    [stage, show] = useState("loading");
  useEffect(() => {
    db.open()
      .then(db.profile)
      .then(async (v) => {
        if (v) {
          set(v);
          show("ready");
        } else show(window.P02.first() ? "install" : "profile");
      })
      .catch(() => show("error"));
  }, []);
  if (stage === "ready") return <Workspace key={p.id+":"+p.role} p={p} save={set} />;
  return (
    <main className="setup">
      {stage === "error" ? (
        <p role="alert">
          Хранилище недоступно. Откройте приложение по HTTPS и проверьте доступ
          к данным сайта.
        </p>
      ) : stage === "install" ? (
        <Install next={() => show("profile")} />
      ) : stage === "profile" ? (
        <Profile
          done={(v) => {
            set(v);
            show("ready");
          }}
        />
      ) : null}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
