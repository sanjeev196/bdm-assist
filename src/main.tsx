import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Store,
  CalendarDays,
  Plus,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  Route,
  MapPin,
  Trash2,
  CalendarClock,
  X,
  ArrowLeftRight,
  TriangleAlert,
  Check,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip } from "recharts";
import {
  useApi,
  request,
  Manager,
  Card,
  Plan,
  Profile,
  Visit,
  Page,
  Summary,
  Stop,
} from "./api";
import "./style.css";

const now = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });
const date = (day: string) => new Date(day + "T12:00:00");
function shift(day: string, n: number) {
  const d = date(day);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("sv-SE");
}
const label = (day: string) =>
  date(day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const month = (m: string) =>
  date(m + "-01").toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
const money = (v: number | null) =>
  v === null ? "No record" : "₹" + v.toLocaleString("en-IN");
const route = () => location.hash.slice(1) || "home";
function State({ q }: { q: { error?: string; retry: () => void } }) {
  return q.error ? (
    <div role="alert" className="box">
      Could not load · {q.error} <button onClick={q.retry}>Retry</button>
    </div>
  ) : (
    <p role="status">Loading…</p>
  );
}
function Brand() {
  return (
    <strong className="brand">
      <i>
        <Route />
      </i>
      BDM Assist
    </strong>
  );
}
function App() {
  const managers = useApi<Manager[]>("bdms");
  const [id, setId] = useState(localStorage.bdm || "");
  if (!managers.data) return <State q={managers} />;
  const me = managers.data.find((x) => x.code === id);
  function choose(code: string) {
    localStorage.bdm = code;
    location.hash = "home";
    setId(code);
  }
  if (!me)
    return (
      <main className="picker">
        <Brand />
        <h1>Choose your territory</h1>
        <p>
          {id ? "Unknown BDM. Choose again. " : ""}Demo profiles · Select a BDM
          to view their week.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {managers.data.map((m) => (
            <button
              className="identity"
              key={m.code}
              onClick={() => choose(m.code)}
            >
              <i>
                <MapPin />
              </i>
              <span>
                {m.name || m.code}
                <small>{m.territory}</small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
      </main>
    );
  return (
    <Workspace
      key={id}
      me={me}
      managers={managers.data}
      change={() => choose("")}
    />
  );
}
type Edit = { item: Card | Plan; remove?: boolean };
type Add = (item: Card) => void;
function Workspace({
  me,
  managers,
  change,
}: {
  me: Manager;
  managers: Manager[];
  change: () => void;
}) {
  const [page, setPage] = useState(route);
  const [today, setToday] = useState(now);
  const [day, setDay] = useState<string>(
    () => (page === "beat" && sessionStorage[me.code]) || now(),
  );
  useEffect(() => {
    sessionStorage[me.code] = day;
  }, [day, me.code]);
  const [edit, setEdit] = useState<Edit>();
  const [notice, setNotice] = useState("");
  const start = shift(day, -((date(day).getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => shift(start, i));
  const base = "bdms/" + me.code;
  const summary = useApi<Summary>(base + "/summary");
  const plans = useApi<Plan[]>(
    base + "/plans?start=" + start + "&end=" + days[6],
  );
  const [screen, code] = page.split("/");
  useEffect(() => {
    function navigate() {
      setPage(route());
      setEdit(undefined);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", navigate);
    const timer = setInterval(() => setToday(now()), 30000);
    return () => {
      window.removeEventListener("hashchange", navigate);
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (screen === "home") setDay(today);
  }, [screen, today]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 4500);
      return () => clearTimeout(t);
    }
  }, [notice]);
  const add: Add = (item) => setEdit({ item });
  const s = summary.data;
  const active = screen === "home" ? today : day;
  const selected = plans.data?.filter((p) => p.day === active);
  const schedule = selected ? (
    <>
      {selected.length === 0 ? (
        <div className="empty">
          <CalendarDays />
          No stops planned for {active === today ? "today" : label(active)}.
          <a href="#outlets">
            Find outlets <ArrowRight />
          </a>
        </div>
      ) : (
        selected.map((p, i) => (
          <article key={p.id} className="stop">
            <i>{i + 1}</i>
            <div className="grow">
              <a href={"#outlets/" + p.outlet}>{p.name || p.outlet}</a>
              <small>
                {p.outlet} · {p.town}
              </small>
              <Warnings item={p} />
            </div>
            <button
              aria-label="Reschedule"
              onClick={() => setEdit({ item: p })}
            >
              <CalendarClock />
            </button>
            <button
              aria-label="Remove"
              onClick={() => setEdit({ item: p, remove: true })}
            >
              <Trash2 />
            </button>
          </article>
        ))
      )}
    </>
  ) : (
    <State q={plans} />
  );
  return (
    <>
      <aside>
        <Brand />
        <nav>
          {(
            [
              ["home", "Home", House],
              ["outlets", "Outlets", Store],
              ["beat", "My Beat", CalendarDays],
            ] as const
          ).map(([key, title, Icon]) => (
            <a
              key={key}
              href={"#" + key}
              aria-current={screen === key ? "page" : undefined}
            >
              <Icon />
              {title}
            </a>
          ))}
        </nav>
        <button className="account" aria-label="Switch BDM" onClick={change}>
          <i>{(me.name || me.code)[0]}</i>
          <span>
            {me.name || me.code}
            <small>{me.territory}</small>
          </span>
          <ArrowLeftRight />
        </button>
      </aside>
      <main key={screen}>
        <div className="row over">
          <span>
            <MapPin />
            {me.territory} · {me.name}
          </span>
          {label(today)}
        </div>
        {screen === "outlets" && code ? (
          <Detail code={code} managers={managers} add={add} />
        ) : !s ? (
          <State q={summary} />
        ) : screen === "outlets" ? (
          <Directory managers={managers} me={me} period={s.month} add={add} />
        ) : screen === "beat" ? (
          <>
            <div className="row">
              <h1>My Beat</h1>
              <a className="primary" href="#outlets">
                <Plus />
                Add outlet
              </a>
            </div>
            <section className="box">
              <div className="row">
                <button
                  aria-label="Previous week"
                  onClick={() => setDay(shift(day, -7))}
                >
                  <ChevronLeft />
                </button>
                <b>
                  {label(start)} – {label(days[6])}
                </b>
                <button
                  aria-label="Next week"
                  onClick={() => setDay(shift(day, 7))}
                >
                  <ChevronRight />
                </button>
              </div>
              <div className="days">
                {days.map((d) => (
                  <button
                    key={d}
                    aria-label={d}
                    aria-pressed={day === d}
                    onClick={() => setDay(d)}
                  >
                    {date(d).toLocaleDateString("en", { weekday: "short" })}
                    <strong>{date(d).getDate()}</strong>
                    {plans.data?.filter((p) => p.day === d).length ?? "–"}
                  </button>
                ))}
              </div>
              <div className="row">
                <small>{plans.data?.length ?? "–"} planned this week</small>
                <button onClick={() => setDay(today)}>Today</button>
              </div>
            </section>
            <h2>
              {label(day)} · {selected?.length ?? "–"} planned
            </h2>
            {schedule}
            <Recommendations me={me} add={add} period={s.month} planned={selected} />
          </>
        ) : (
          <>
            <div className="row">
              <h1>My day</h1>
              <a className="primary" href="#beat">
                <CalendarDays />
                Plan week
              </a>
            </div>
            <section className="stats">
              <div>
                <small>Today’s stops</small>
                <strong>{selected?.length ?? "–"}</strong>
              </div>
              <div>
                <small>This week</small>
                <strong>{plans.data?.length ?? "–"}</strong> planned
              </div>
              <div>
                <small>Territory outlets</small>
                <strong>{s.outlets}</strong>
              </div>
              <div>
                <small>Historical · {month(s.month)}</small>
                <strong>{s.latest_positive}</strong> billed
              </div>
            </section>
            <div className="row">
              <h2>Today’s plan</h2>
              <a href="#beat">
                My Beat <ArrowRight />
              </a>
            </div>
            {schedule}
            <Recommendations me={me} add={add} period={s.month} planned={selected} />
          </>
        )}
      </main>
      {edit && (
        <Editor
          edit={edit}
          base={base}
          day={day}
          close={() => setEdit(undefined)}
          done={(d, msg) => {
            setEdit(undefined);
            setNotice(msg);
            plans.retry();
            if (d) {
              setDay(d);
              location.hash = "beat";
            }
          }}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          <Check />
          {notice}
        </div>
      )}
    </>
  );
}
function Warnings({ item }: { item: Stop }) {
  return (
    <>
      {["Hold", "Inactive"].includes(item.master_status || "") && (
        <small className="warn">
          <TriangleAlert />
          {item.master_status} · Confirm eligibility
        </small>
      )}
      {item.availability && (
        <small className="warn">
          Past closure or absence · Check availability
        </small>
      )}
    </>
  );
}
function Editor({
  edit,
  base,
  day,
  close,
  done,
}: {
  edit: Edit;
  base: string;
  day: string;
  close: () => void;
  done: (d: string, msg: string) => void;
}) {
  const p = edit.item;
  const moving = "id" in p;
  const [when, set] = useState(moving ? p.day : day);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const title = edit.remove
    ? "Remove stop"
    : moving
      ? "Reschedule"
      : "Add to Beat";
  async function save() {
    wait(true);
    try {
      await request(
        base + "/plans" + (moving ? "/" + p.id : ""),
        edit.remove ? "DELETE" : moving ? "PATCH" : "POST",
        edit.remove
          ? undefined
          : moving
            ? { day: when }
            : { outlet: p.code, day: when },
      );
      done(
        edit.remove ? "" : when,
        edit.remove ? "Stop removed" : "Plan saved · " + label(when),
      );
    } catch (e) {
      fail(
        e instanceof TypeError
          ? "Check the server and retry."
          : (e as Error).message,
      );
      wait(false);
    }
  }
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="row">
        <h2>{title}</h2>
        <button disabled={busy} aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        {p.name || "Outlet"} · {moving ? p.outlet : p.code}
      </p>
      <Warnings item={p} />
      {edit.remove ? (
        <p>Remove this stop from {label(when)}?</p>
      ) : (
        <label>
          Planned date
          <input
            type="date"
            value={when}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button
        disabled={!when || busy}
        className="primary w-full"
        onClick={save}
      >
        {busy ? "Saving…" : title}
      </button>
    </dialog>
  );
}
function Outlet({
  item,
  add,
  period,
}: {
  item: Card;
  add: Add;
  period: string;
}) {
  const p = item.priority;
  return (
    <article className="box outlet">
      <div className="row">
        <small>
          {item.code} · {item.town}
        </small>
        <em className={p.category}>{p.category} priority</em>
      </div>
      <a className="title" href={"#outlets/" + item.code}>
        {item.name || item.code}
        <ChevronRight />
      </a>
      <small>
        {item.category || "Unknown type"} · {month(period)} ·{" "}
        {money(item.latest_value)}
      </small>
      <p>
        <b>{p.segment}</b> ·{" "}
        {p.focus.find(
          (t) => !t.startsWith("Confirm") && !t.startsWith("Check"),
        ) || p.reasons[2]}
      </p>
      <Warnings item={item} />
      <small className="warn">
        {p.warnings
          .filter((w) => /GPS|Phone|Review master/.test(w))
          .join(" · ")}
      </small>
      <button onClick={() => add(item)}>
        <Plus />
        Add to Beat
      </button>
    </article>
  );
}
function Recommendations({
  planned,
  me,
  add,
  period,
}: {
  planned?: Plan[];
  me: Manager;
  add: Add;
  period: string;
}) {
  const limit = Math.min(100, 3 + (planned?.length ?? 0));
  const q = useApi<Page<Card>>("outlets?bdm_code=" + me.code + "&limit=" + limit);
  const suggestions = q.data?.items.filter(item =>
    !planned?.some(stop => stop.outlet === item.code)
  ).slice(0, 3);
  return (
    <>
      <div className="row">
        <h2>Recommended stops</h2>
        <a href="#outlets">
          View all <ArrowRight />
        </a>
      </div>
      {!q.data ? (
        <State q={q} />
      ) : !suggestions?.length ? (
        <p>No more assigned outlets for this day.</p>
      ) : (
        <div className="cards">
          {suggestions.map((item) => (
            <Outlet key={item.code} {...{ item, add, period }} />
          ))}
        </div>
      )}
    </>
  );
}
function Pager({
  total,
  offset,
  set,
}: {
  total: number;
  offset: number;
  set: (n: number) => void;
}) {
  return total > 10 ? (
    <div className="row">
      <button disabled={!offset} onClick={() => set(offset - 10)}>
        Previous
      </button>
      {offset + 1}–{Math.min(offset + 10, total)} of {total}
      <button disabled={offset + 10 >= total} onClick={() => set(offset + 10)}>
        Next
      </button>
    </div>
  ) : null;
}
function Directory({
  me,
  managers,
  period,
  add,
}: {
  me: Manager;
  managers: Manager[];
  period: string;
  add: Add;
}) {
  const [filters, set] = useState<Record<string, string>>({
    territory: me.territory,
    sort: "priority",
  });
  const [offset, move] = useState(0);
  const change = (key: string, value: string) => {
    set({ ...filters, [key]: value });
    move(0);
  };
  const q = useApi<Page<Card>>(
    "outlets?" +
      new URLSearchParams({ ...filters, limit: "10", offset: String(offset) }),
  );
  return (
    <>
      <h1>Outlets</h1>
      <label className="search">
        <Search />
        <input
          placeholder="Search by name or outlet code"
          onChange={(e) => change("search", e.target.value)}
        />
      </label>
      <div className="filters">
        {Object.entries({
          territory: managers.map((m) => m.territory),
          category: [
            "Premium Reseller",
            "Mobile Specialist",
            "General Trade",
            "Multi-Yard",
          ],
          segment: [
            "At risk",
            "Growing",
            "High-value active",
            "Stable active",
            "Reactivation opportunity",
            "No observed billing",
            "Review history",
          ],
          priority: ["High", "Medium", "Low"],
          sort: ["priority", "value", "name", "code"],
        }).map(([key, list]) => (
          <select
            key={key}
            aria-label={key}
            value={filters[key] || ""}
            onChange={(e) => change(key, e.target.value)}
          >
            {key !== "sort" && <option value="">Any {key}</option>}
            {list.map((x) => (
              <option key={x} value={x}>
                {key === "sort" ? "Sort by " : ""}
                {x}
              </option>
            ))}
          </select>
        ))}
      </div>
      {filters.territory !== me.territory && (
        <p>Outside your inferred territory · Your plans stay with {me.name}.</p>
      )}
      {!q.data ? (
        <State q={q} />
      ) : !q.data.total ? (
        <p>No matches. Try a different name or clear a filter.</p>
      ) : (
        <>
          <p>
            {q.data.total} {q.data.total === 1 ? "outlet" : "outlets"} ·
            Historical billing {month(period)}
          </p>
          <div className="cards">
            {q.data.items.map((item) => (
              <Outlet key={item.code} {...{ item, add, period }} />
            ))}
          </div>
          <Pager
            total={q.data.total}
            offset={offset}
            set={(n) => {
              move(n);
              window.scrollTo(0, 0);
            }}
          />
        </>
      )}
    </>
  );
}

function Detail({
  code,
  managers,
  add,
}: {
  code: string;
  managers: Manager[];
  add: Add;
}) {
  const q = useApi<Profile>("outlets/" + encodeURIComponent(code));
  const [offset, set] = useState(0);
  const visits = useApi<Page<Visit>>(
    "outlets/" + encodeURIComponent(code) + "/visits?limit=10&offset=" + offset,
  );
  if (!q.data) return <State q={q} />;
  const o = q.data,
    b = o.billing,
    p = o.priority,
    h = o.history;
  return (
    <>
      <div className="row">
        <a href="#outlets">
          <ArrowLeft />
          Outlets
        </a>
        <button className="primary" onClick={() => add(o)}>
          <Plus />
          Add to Beat
        </button>
      </div>
      <h1>{o.name || code}</h1>
      <p>
        {code} · {o.town} · {o.category || "Unknown type"} · Master status{" "}
        {o.raw_status || "Unknown"}
      </p>
      <section className="box">
        <h2>
          {p.segment} · {p.category} priority
        </h2>
        <Warnings item={o} />
        <p className="warn">{p.warnings.filter(w => !p.focus.includes(w)).join(" · ")}</p>
        <p>
          {p.signals.join(" · ")} · {p.reasons[2]}
        </p>
        <b>Suggested discussion</b>
        <ul>
          {p.focus.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <details>
          <summary>Why this priority? · {p.score}</summary>
          {p.reasons.map((t) => (
            <p key={t}>{t}</p>
          ))}
          {Object.entries(p.components).map(([k, v]) => (
            <small key={k}>
              {k} · {v.toFixed(1)}
            </small>
          ))}
        </details>
      </section>
      <section className="box">
        <h2>Contact & terms</h2>
        <p>
          {o.owner || "Owner unknown"} ·{" "}
          {o.phone ? o.phone + " (demo only)" : "Phone unavailable"}
        </p>
        Credit ·{" "}
        {o.credit_kind === "COD"
          ? "COD"
          : o.credit_days === null
            ? "Unknown"
            : o.credit_days + " days"}
      </section>
      <section className="box">
        <h2>Historical billing · {month(b.latest.month)}</h2>
        <strong className="text-2xl">{money(b.latest.value)}</strong>
        <p>
          {b.previous &&
            month(b.previous.month) + " · " + money(b.previous.value)}{" "}
          ·{" "}
          {b.change_pct === null
            ? b.comparison
            : b.change_pct.toFixed(1) + "% change"}
        </p>
        {b.series.every((m) => m.state === "missing") ? (
          <p>No billing records in this period.</p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={155}>
              <BarChart data={b.series}>
                <XAxis
                  dataKey="month"
                  tickFormatter={(s) => month(s).split(" ")[0]}
                />
                <Tooltip formatter={(v) => money(Number(v))} />
                <Bar dataKey="value" fill="#087667" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {b.series.map((m) => (
                <div key={m.month}>
                  <small>{month(m.month)}</small>
                  {money(m.value)}
                </div>
              ))}
            </div>
            <p>
              Recorded total · {money(b.total)} · {b.units} units
            </p>
          </>
        )}
        Last positive ·{" "}
        {b.last_positive ? month(b.last_positive) : "None observed"} ·{" "}
        {b.gap_months} months without observed positive billing
      </section>
      <h2>Legacy visits · Unverified</h2>
      <p>
        Through {h.reference} · {h.closed} closed · {h.unavailable} owner
        unavailable
      </p>
      {!visits.data ? (
        <State q={visits} />
      ) : !visits.data.total ? (
        <p>No recorded visits.</p>
      ) : (
        <>
          {visits.data.items.map((v) => (
            <article className="box" key={v.id}>
              <b>
                {v.visit_date ? label(v.visit_date) : "Undated"} ·{" "}
                {v.purpose || "Purpose unknown"}
              </b>
              <small>
                {managers.find((m) => m.code === v.bdm)?.name || v.bdm} ·{" "}
                {v.duration === null ? "Duration unknown" : v.duration + " min"}
              </small>
              <p className="whitespace-pre-wrap">
                {v.remarks || "No remark recorded"}
              </p>
            </article>
          ))}
          <Pager total={visits.data.total} offset={offset} set={set} />
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
