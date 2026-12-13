import React, { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Input } from "@openai/apps-sdk-ui/components/Input";
import { Icon, Btn } from "./ui";
import { RadioGroup } from "@openai/apps-sdk-ui/components/RadioGroup";
import { day, details } from "./data";
const names = ["Очень плохо", "Плохо", "Нейтрально", "Хорошо", "Очень хорошо"];
function Face({ n }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="21" />
      {n === 4 ? (
        <path d="M12 20q4-6 8 0m8 0q4-6 8 0" />
      ) : (
        <>
          <circle
            fill="currentColor"
            stroke="none"
            cx="16.5"
            cy="19.5"
            r="2.1"
          />
          <circle
            fill="currentColor"
            stroke="none"
            cx="31.5"
            cy="19.5"
            r="2.1"
          />
        </>
      )}
      {n === 0 && <path d="M12 15l6-3m12 0 6 3" />}
      <path
        d={
          [
            "M14 35Q24 21 34 35",
            "M16 33Q24 27 32 33",
            "M16 31H32",
            "M16 29Q24 35 32 29",
            "M13 27Q24 43 35 27",
          ][n]
        }
      />
    </svg>
  );
}
const light = ["#27835D", "#56836B", "#737373", "#A36E2F", "#B64E5C"];
const dark = ["#78C8A5", "#ADD2B7", "#B0B0B0", "#E2B877", "#E8939B"];
export function FeelScale({ parent, rate, row, refine }) {
  const selected = row?.[7];
  const prompts = parent
    ? ["Как чувствует себя ребёнок?", "Что чувствует ребёнок?", "Отмечено"]
    : ["Как ты сейчас?", "Что чувствуешь?", "Отмечено"];
  const step = selected ? 2 : row ? 1 : 0;
  return (
    <section
      className="scaleBox"
      aria-label={parent ? "Наблюдение родителя" : "Моё состояние"}
    >
      <h1 aria-live="polite">
        <span>{prompts[step]}</span>
        {prompts.map((prompt) => (
          <span key={prompt} aria-hidden="true">{prompt}</span>
        ))}
      </h1>
      <div className="register">
        <div
          className="faces"
          role="group"
          aria-label={row ? "Исправить оценку" : "Выбрать оценку"}
        >
          {[4, 3, 2, 1, 0].map((score, i) => {
            const active = row?.[4] === score;
            const ink = active ? "var(--ink)" : "currentColor";
            return (
              <Btn
                key={score}
                variant="ghost"
                className="face"
                style={{ "--light": light[i], "--dark": dark[i] }}
                aria-label={names[score]}
                aria-pressed={active}
                onClick={() => rate(score)}
              >
                <svg
                  viewBox="0 0 56 56"
                  aria-hidden="true"
                  fill="none"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                >
                  <circle
                    cx="28"
                    cy="28"
                    r="24"
                    stroke="currentColor"
                    fill={active ? "currentColor" : "none"}
                  />
                  <circle cx="20" cy="22" r="2" fill={ink} />
                  <circle cx="36" cy="22" r="2" fill={ink} />
                  <path d={`M16 34 Q28 ${50 - 8 * i} 40 34`} stroke={ink} />
                </svg>
              </Btn>
            );
          })}
        </div>
        <RadioGroup
          className="details"
          direction="col"
          orientation="vertical"
          aria-hidden={!row}
          aria-label="Уточнение"
          value={selected || ""}
          onChange={refine}
        >
          {Object.entries(details).map(([code, label]) => (
            <RadioGroup.Item
              key={code}
              block
              value={code}
              className="detail"
              onClickCapture={(e) => {
                if (selected === code && e.target.closest('[role="radio"]')) {
                  e.preventDefault();
                  e.stopPropagation();
                  refine(code);
                }
              }}
            >
              {label}
            </RadioGroup.Item>
          ))}
        </RadioGroup>
      </div>
    </section>
  );
}
const dateString = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const shift = (d, n) => {
  const t = new Date(d + "T00:00:00");
  t.setDate(t.getDate() + n);
  return t;
};
const shape = ["●", "◆", "▲", "■", "✚", "✦"];
function glyph(i) {
  return (
    shape[i % shape.length] +
    (i >= shape.length ? String(Math.floor(i / shape.length) + 1) : "")
  );
}
export function FeelTimeline() {
  const [plotWidth, resize] = useState(window.innerWidth);
  useEffect(() => {
    const update = () => resize(window.innerWidth);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const [date, set] = useState(dateString(new Date())),
    [rows, load] = useState([]),
    [error, fail] = useState(false);
  const a = +shift(date, 0),
    b = +shift(date, 1);
  useEffect(() => {
    let live = true;
    function read() {
      day(a, b)
        .then((v) => {
          if (live) {
            load(v);
            fail(false);
          }
        })
        .catch(() => {
          if (live) fail(true);
        });
    }
    read();
    window.addEventListener("focus", read);
    return () => {
      live = false;
      window.removeEventListener("focus", read);
    };
  }, [a, b]);
  const authors = [...new Map(rows.map((r) => [r[1], r])).values()].sort(
    (x, y) => x[3].localeCompare(y[3]) || x[1].localeCompare(y[1]),
  );
  const icons = new Map(
    authors.map((r, i) => [
      r[1],
      glyph(
        r[3] === "child"
          ? i
          : Math.max(1, authors.filter((q) => q[3] === "child").length) +
              authors.slice(0, i).filter((q) => q[3] === "parent").length,
      ),
    ]),
  );
  const hour = (x) => new Date(x).toTimeString().slice(0, 8);
  function original(r) {
    if (-new Date(r[5]).getTimezoneOffset() === r[6]) return null;
    const local = new Date(r[5] + r[6] * 60000).toISOString();
    return (
      <small>
        У автора {local.slice(8, 10)}.{local.slice(5, 7)}.{local.slice(0, 4)} ·{" "}
        {local.slice(11, 19)} UTC{r[6] >= 0 ? "+" : "−"}
        {Math.floor(Math.abs(r[6]) / 60)}:
        {String(Math.abs(r[6]) % 60).padStart(2, "0")}
      </small>
    );
  }
  function pick(s) {
    if (
      s !== date &&
      /^\d{4}-\d\d-\d\d$/.test(s) &&
      s >= "1970-01-01" &&
      s <= "9999-12-30"
    ) {
      load([]);
      set(s);
    }
  }
  return (
    <section className="chart">
      <div className="line">
        <Icon
          label="Предыдущий день"
          onClick={() => pick(dateString(shift(date, -1)))}
        >
          <ChevronLeft />
        </Icon>
        <div className="date">
          <strong>
            {new Date(a)
              .toLocaleDateString("ru-RU", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
              .replace(" г.", "")}
          </strong>
          <Input
            size="xl"
            type="date"
            min="1970-01-01"
            max="9999-12-30"
            value={date}
            aria-label="Дата"
            onChange={(e) => pick(e.target.value)}
          />
        </div>
        <Icon
          label="Следующий день"
          onClick={() => pick(dateString(shift(date, 1)))}
        >
          <ChevronRight />
        </Icon>
      </div>
      {error ? (
        <p role="alert">Не удалось открыть записи.</p>
      ) : rows.length === 0 ? (
        <p className="empty">В этот день нет отметок</p>
      ) : (
        <>
          <div className="plot" aria-hidden="true">
            {[4, 3, 2, 1, 0].map((n) => {
              const tracks = [];
              const gap = Math.max(
                0.075,
                (parseFloat(
                  getComputedStyle(document.documentElement).fontSize,
                ) *
                  1.5) /
                  Math.max(120, Math.min(plotWidth, 512) - 126),
              );
              return (
                <div className="band" key={n}>
                  <Face n={n} />
                  <div className="track">
                    {rows
                      .filter((r) => r[4] === n)
                      .map((r) => {
                        const x = (r[5] - a) / (b - a);
                        let slot = tracks.findIndex((last) => x - last > gap);
                        if (slot < 0) slot = tracks.length;
                        tracks[slot] = x;
                        return (
                          <span
                            key={r[0]}
                            style={{ left: x * 100 + "%", gridRow: slot + 1 }}
                          >
                            {icons.get(r[1])}
                          </span>
                        );
                      })}
                  </div>
                </div>
              );
            })}
            <div className="ticks">
              {[0, 0.25, 0.5, 0.75, 1].map((v) => (
                <span key={v}>
                  {v === 1
                    ? "24"
                    : hour(a + (b - a) * v).slice(
                        0,
                        b - a === 86400000 ? 2 : 5,
                      )}
                </span>
              ))}
            </div>
          </div>
          <div className="legend">
            {authors.map((r) => (
              <span key={r[1]}>
                {icons.get(r[1])} {r[2]} ·{" "}
                {r[3] === "child" ? "ребёнок" : "родитель"}
              </span>
            ))}
          </div>
          <ul aria-label="Отметки">
            {rows.map((r) => (
              <li key={r[0]}>
                <span>{hour(r[5])}</span>
                <span>
                  {icons.get(r[1])} {r[2]}
                </span>
                <span aria-label={names[r[4]]} role="img">
                  <Face n={r[4]} />
                </span>
                {r[7] && <small>{details[r[7]]}</small>}
                {original(r)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
