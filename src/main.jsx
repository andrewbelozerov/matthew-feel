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
import { ParentRecorder } from "./parent";
import { PsychologistWorkspace } from "./workspace.jsx";
import { prepareTransfer } from "./observations";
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
 const [status,set]=useState("");
 return <div><p style={{overflowWrap:"anywhere",userSelect:"text"}}>{url}</p>
 {navigator.share && <Btn onClick={async()=>{try{await navigator.share({url})}catch(e){if(e.name!=="AbortError")set("Скопируйте ссылку вручную")}}}>Отправить ссылку</Btn>}
 <Btn onClick={async()=>{try{await navigator.clipboard.writeText(url);set("Ссылка скопирована")}catch{set("Выделите адрес и скопируйте его")}}}>Скопировать ссылку</Btn><p role="status">{status}</p></div>
}
const menu = {
  profile: ["Профиль", SlidersHorizontal],
  view: ["Посмотреть", ChartNoAxesColumn],
  receive: ["Получить записи", ClipboardPaste],
  send: ["Отправить записи", Share],
  link: ["Поделиться приложением", Share],
  install: ["Как установить", Download],
};
function Workspace({ p, save }) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    viewport();
  }, []);
  const [added, hideInstall] = useState(window.P02.installed());
  useEffect(()=>{const done=()=>{hideInstall(true);go(x=>x==="install"?"root":x)};window.addEventListener("appinstalled",done);return()=>window.removeEventListener("appinstalled",done)},[]);
  const [page, go] = useState(""),
    [row, setRow] = useState(null),
    [error, tell] = useState(""),
    [undoable, allow] = useState(false),
    [batch, prepare] = useState(undefined),
    [mode, choose] = useState("copy");
  const parent = p.role === "parent",
    viewer = p.role === "viewer",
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
      if (row) await db.edit(row, next);
      else await db.add(next);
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
    const next = row.slice(0, 7);
    if (code !== row[7]) next.push(code);
    write(next);
  }
  async function cancel() {
    if (guard.current || performance.now() >= deadline.current) return;
    guard.current = true;
    try {
      await db.undo(row[0]);
      clear();
    } catch {
      tell("Не удалось отменить");
    } finally {
      guard.current = false;
    }
  }
  async function openPage(id) {
    if (opening.current || guard.current) return;
    opening.current = true;
    try {
      if (parent && !await recorder.current?.finish()) return;
      clear();
      go(id);
    } finally { opening.current = false; }
  }
  function close() {
    go("");
    prepare(undefined);
    last.current = "";
    btn.current.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    if (!page) return;
    const el = panel.current;
    el.scrollTop = 0;
    const focus =
      el.querySelector('[data-go="' + last.current + '"]') ||
      el.querySelector("button");
    focus?.focus({ preventScroll: true });
    focus?.scrollIntoView({ block: "nearest" });
    function trap(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        page === "root" ? close() : go("root");
      }
      if (e.key !== "Tab") return;
      const list = [
        btn.current,
        ...el.querySelectorAll("button:not(:disabled),input,textarea,select,[tabindex=\"0\"]"),
      ].filter((b) => b.tabIndex >= 0 && b.getClientRects().length);
      if (e.shiftKey && document.activeElement === list[0]) {
        e.preventDefault();
        list.at(-1)?.focus();
      } else if (!e.shiftKey && document.activeElement === list.at(-1)) {
        e.preventDefault();
        list[0].focus();
      }
    }
    document.addEventListener("keydown", trap);
    return () => document.removeEventListener("keydown", trap);
  }, [page]);
  useEffect(() => {
    if (page !== "root") {
      if (page !== "send") prepare(undefined);
      return;
    }
    let live = true;
    if(last.current!=='send') prepare(undefined);
    if (viewer) return;
    prepareTransfer(p)
      .then((x) => {
        if (live) prepare(x);
      })
      .catch(() => {
        if (live) prepare(null);
      });
    return () => {
      live = false;
    };
  }, [page, p]);
  function enter(id) {
    last.current = id;
    if (id === "send") choose(navigator.share ? "share" : "copy");
    go(id);
  }
  return (
    <>
      <header>
        <Btn
          variant="ghost"
          className="icon"
          uniform
          aria-label={page ? "Закрыть" : "Меню"}
          aria-expanded={!!page}
          ref={btn}
          onClick={() => {
            if (page) close();
            else openPage("root");
          }}
        >
          {page ? <X /> : <Menu />}
        </Btn>
        {(parent || viewer) && !page && (
          <>
            <span>{p.name}</span>
            <Icon
              label="Посмотреть"
              onClick={() => openPage("view")}
            >
              <ChartNoAxesColumn />
            </Icon>
          </>
        )}
      </header>
      <main inert={!!page}>
        {parent ? <ParentRecorder ref={recorder} p={p}/> : viewer ? <section className="flow"><h1>Наблюдения</h1><Btn onClick={()=>openPage("receive")}>Получить записи</Btn><Btn variant="soft" onClick={()=>openPage("view")}>Посмотреть</Btn></section> : <>
        <FeelScale parent={parent} rate={rate} row={row} refine={refine} />
        <div className="actions">
          <span role="status">
            {error || (row && !row[7] ? "Отмечено" : "")}
          </span>
          {undoable && (
            <Btn variant="ghost" onClick={cancel}>
              Отменить
            </Btn>
          )}
          {row && (
            <Btn
              variant="soft"
              onClick={() => {
                if (!guard.current) {
                  clear();
                  document.querySelector(".face")?.focus();
                }
              }}
            >
              Новая отметка
            </Btn>
          )}
        </div></>}
      </main>
      {page && (
        <>
          <div className="shade" onClick={close} />
          <section
            className="panel"
            role="dialog"
            aria-label={menu[page]?.[0] || "Меню"}
            ref={panel}
          >
            {page === "root" ? (
              <>
                
                {Object.entries(menu).map(
                  ([id, [title, Symbol]]) =>
                    (parent || viewer || !["view", "receive"].includes(id)) &&
                    (!viewer || id !== "send") &&
                    (id !== "install" || !added) && (
                      <Btn
                        className="row"
                        variant="ghost"
                        key={id}
                        data-go={id}
                        disabled={id === "send" && batch === undefined}
                        onClick={() => enter(id)}
                      >
                        <Symbol />
                        <span>{title}</span>
                        <ChevronRight />
                      </Btn>
                    ),
                )}
                <footer>
                  <span>{version}</span>
                  <span className="signature">
                    Matthew │ <b>Vibe</b>
                  </span>
                </footer>
              </>
            ) : (
              <>
                <div className="level">
                  <Icon label="Назад" onClick={() => go("root")}>
                    <ChevronLeft />
                  </Icon>
                  <h2>{menu[page][0]}</h2>
                </div>
                {page === "profile" && (
                  <Profile
                    p={p}
                    done={(v) => {
                      save(v);
                      close();
                    }}
                  />
                )}
                {page === "view" && <PsychologistWorkspace p={p}/>}
                {page === "link" && <PublicLink />}{page === "install" && <Install />}
                {page === "receive" && <Receive p={p} />}
                {page === "send" && <Send batch={batch?.messages ?? (batch===null?null:undefined)} preview={batch} initial={mode} />}
              </>
            )}
          </section>
        </>
      )}
    </>
  );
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
  if (stage === "ready") return <Workspace p={p} save={set} />;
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
