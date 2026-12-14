import React, { useState, useRef, useEffect } from "react";
import { Button } from "@openai/apps-sdk-ui/components/Button";
import { Input } from "@openai/apps-sdk-ui/components/Input";
import { Textarea } from "@openai/apps-sdk-ui/components/Textarea";
import { SegmentedControl as Switch } from "@openai/apps-sdk-ui/components/SegmentedControl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as db from "./data";
import { unpackAll, mergeAll } from "./observations";
export const Btn = (props) => (
  <Button color="primary" size="xl" type="button" {...props} />
);
export const Icon = ({ label, children, ...props }) => (
  <Btn variant="ghost" aria-label={label} uniform className="icon" {...props}>
    {children}
  </Btn>
);
const privateInput = {
  autoComplete: "off",
  autoCorrect: "off",
  spellCheck: false,
  autoCapitalize: "none",
  size: "xl",
};
const Choice = ({ label, value, set, items }) => (
  <div className="choice">
    <Switch size="xl" block aria-label={label} value={value} onChange={set}>
      {Object.entries(items).map(([v, t]) => (
        <Switch.Option value={v} key={v}>
          {t}
        </Switch.Option>
      ))}
    </Switch>
    <div className="stacked" role="group" aria-label={label}>
      {Object.entries(items).map(([v, t]) => (
        <Btn
          aria-pressed={value === v}
          key={v}
          variant={value === v ? "solid" : "outline"}
          onClick={() => set(v)}
        >
          {t}
        </Btn>
      ))}
    </div>
  </div>
);
let promptEvent;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptEvent = e;
  window.dispatchEvent(new Event("installready"));
});
export const standalone = () =>
  navigator.standalone || matchMedia("(display-mode: standalone)").matches;
export function Install({ next }) {
  const [os, set] = useState(
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)
      ? "iPhone"
      : "Android",
  );
  const [native, ready] = useState(!!promptEvent);
  useEffect(() => {
    const f = () => ready(true);
    window.addEventListener("installready", f);
    return () => window.removeEventListener("installready", f);
  }, []);
  const ios = os === "iPhone";
  return (
    <section className="flow install">
      {next && (
        <div className="identity">
          <img src="./assets/vibe-1/icon-192.png" width="60" height="60" alt="" />
          <div>
            <h1>Vibe</h1>
            <p>Самочувствие ребёнка</p>
          </div>
        </div>
      )}
      {next && <h2>Установка на телефон</h2>}
      <Choice
        label="Телефон"
        value={os}
        set={set}
        items={{ iPhone: "iPhone", Android: "Android" }}
      />
      <ol aria-live="polite">
        {(ios
          ? [
              "В Safari нажмите «Поделиться».",
              "Выберите «На экран Домой».",
              "Включите «Открывать как веб-приложение», если есть такой переключатель. Нажмите «Добавить».",
            ]
          : [
              "В Chrome откройте меню ⋮.",
              "Выберите «Добавить на главный экран» или «Установить приложение».",
              "Подтвердите установку.",
            ]
        ).map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
      {!ios && native && (
        <Btn
          onClick={async () => {
            const e = promptEvent;
            promptEvent = null;
            ready(false);
            try {
              await e.prompt();
            } catch {}
          }}
        >
          Установить
        </Btn>
      )}
      {next && (
        <Btn variant={!ios && native ? "ghost" : "solid"} onClick={next}>
          Продолжить в браузере
        </Btn>
      )}
    </section>
  );
}
function Copy({ value, label = "Копировать" }) {
  const ref = useRef(),
    [msg, set] = useState("");
  return (
    <>
      <Textarea
        {...privateInput}
        ref={ref}
        aria-label="Сообщение Vibe"
        readOnly
        value={value}
        rows={label === "Копировать" ? 4 : 3}
        autoResize={false}
        onClick={(e) => e.target.select()}
      />
      <Btn
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set("Скопировано");
          } catch {
            ref.current.focus();
            ref.current.select();
            set("Выберите «Скопировать» в меню телефона.");
          }
        }}
      >
        {label}
      </Btn>
      <p role="status">{msg}</p>
    </>
  );
}
export function Profile({ p, done }) {
  const [role, setRole] = useState(p?.role || "parent"),
    [name, setName] = useState(p?.name || ""),
    [msg, error] = useState(""),
    [busy, lock] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (e.currentTarget.contains(document.activeElement))
      document.activeElement.blur();
    const displayName = name.trim() || (role === "viewer" ? "Психолог" : "");
    if (!db.nameOK(displayName))
      return error("Введите имя или псевдоним до 32 знаков.");
    lock(true);
    try {
      const value = {
        id: p?.id || crypto.randomUUID(),
        role,
        name: displayName,
        ...(p?.secret ? { secret: p.secret } : {}),
      };
      await db.save(value);
      done(value);
    } catch {
      error("Не удалось сохранить профиль. Проверьте хранилище.");
      lock(false);
    }
  }
  return (
    <form className="flow" onSubmit={submit}>
      {p ? (
        <p>{p.role === "child" ? "Ребёнок" : p.role === "viewer" ? "Психолог · только просмотр" : "Родитель"}</p>
      ) : (
        <>
          <h1>Как будете пользоваться?</h1>
          <Choice
            label="Роль"
            value={role}
            set={setRole}
            items={{ parent: "Родитель", child: "Ребёнок", viewer: "Просмотр" }}
          />
          {role==="viewer"&&<p>Для психолога: получение и просмотр записей без собственных оценок.</p>}
        </>
      )}
      <label htmlFor="name">Имя или псевдоним</label>
      <Input
        {...privateInput}
        id="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={32}
      />
      <p role="alert">{msg}</p>
      <Btn type="submit" disabled={busy}>
        {p ? "Сохранить" : "Начать"}
      </Btn>
    </form>
  );
}
export function Receive({ p }) {
  const [text, change] = useState(""),
    [msg, set] = useState(""),
    [busy, lock] = useState(false);
  async function read() {
    lock(true);
    try {
      const rows = await unpackAll(text, p.secret);
      const {added:n, duplicate:d, updated:u, contextAdded:c} = await mergeAll(rows,p);
      change("");
      set(
        "Добавлено: " +
          n +
          (u ? " · Дополнено: " + u : "") +
          " · Уже было: " +
          d + (c ? " · Дней контекста: " + c : ""),
      );
    } catch (error) {
      set(
        error.message === "Conflict"
          ? "Записи или школьный контекст различаются. Сообщение не добавлено."
          : "Не добавлено. Проверьте текст и свободное место.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <div className="flow">
      <label htmlFor="received">Вставьте сообщение из чата</label>
      <Textarea
        {...privateInput}
        autoResize={false}
        rows={4}
        id="received"
        readOnly={busy}
        value={text}
        onChange={(e) => {
          change(e.target.value);
          set("");
        }}
      />
      <Btn disabled={!text.trim() || busy} onClick={read}>
        Добавить
      </Btn>
      <p className="response" role="status">
        {msg}
      </p>
    </div>
  );
}
export function Send({ batch, initial, preview }) {
  const [i, move] = useState(0),
    [mode, set] = useState(initial),
    [busy, lock] = useState(false);
  useEffect(() => set(initial), [initial]);
  if (!batch?.length)
    return (
      <p role="status">
        {batch ? "Пока нет отметок." : "Не удалось подготовить сообщение."}
      </p>
    );
  const value = batch[i];
  return (
    <div className="flow">
      {preview&&<><p>Будет передано: {preview.counts.legacy+preview.counts.observations} отметок{preview.counts.contexts?` · ${preview.counts.contexts} дней контекста`:""}.</p><p>Авторы: {preview.authors.join(", ")||"нет отметок"}.</p><p>Вы сами выбираете, кому отправить. Отправляйте только доверенным людям: текст не зашифрован. {batch.length>1?"Передайте все сообщения.":""}</p>{batch.some(s=>s.startsWith("VIBE3:"))&&<p>Получателю нужна версия VIBE с поддержкой VIBE3.</p>}</>}
      {batch.length > 1 && (
        <div className="line">
          <Icon
            label="Предыдущее сообщение"
            disabled={!i || busy}
            onClick={() => move(i - 1)}
          >
            <ChevronLeft />
          </Icon>
          <span>
            Сообщение {i + 1} из {batch.length}
          </span>
          <Icon
            disabled={i === batch.length - 1 || busy}
            label="Следующее сообщение"
            onClick={() => move(i + 1)}
          >
            <ChevronRight />
          </Icon>
        </div>
      )}
      {mode === "copy" ? (
        <>
          <p>Скопируйте текст и вставьте в семейный чат.</p>
          <Copy key={i} value={value} />
        </>
      ) : (
        <>
          <Btn
            disabled={busy}
            onClick={async () => {
              lock(true);
              try {
                await navigator.share({ text: value });
              } catch (e) {
                if (e.name !== "AbortError") set("copy");
              } finally {
                lock(false);
              }
            }}
          >
            Отправить сообщение
          </Btn>
          <Btn variant="ghost" onClick={() => set("copy")}>
            Копировать вручную
          </Btn>
        </>
      )}
    </div>
  );
}
