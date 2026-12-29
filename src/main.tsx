import { Corrections } from "./corrections";
import { Actions, Today, Field, Desk, Work, statusText } from "./work";
import { ListChecks } from "lucide-react";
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
const friendly = (s: string) =>
  (
    ({
      "At risk": "Lower recorded billing",
      Growing: "Purchases growing",
      "High-value active": "Key customer",
      "Stable active": "Recent purchase",
      "Reactivation opportunity": "Check purchase gap",
      "No observed billing": "No purchases recorded",
      "Review history": "Needs further review",
      value: "Total purchases",
      code: "Outlet code",
      name: "Outlet name",
      priority: "Priority",
      "shared GPS": "Nearby outlets share this location",
      "missing GPS": "Location missing",
      "missing Phone": "Phone missing",
      "invalid Phone": "Check phone number",
      "missing credit": "Payment terms unavailable",
      "missing Status": "Registered status missing",
      "missing Outlet Name": "Outlet name missing",
      "Review master status against observed billing":
        "Registered status and billing differ. Check the account.",
      "Missing months contribute zero to observed averages":
        "Missing months count as zero in the ranking only.",
      "Insufficient history for trend scoring":
        "Too few records to rank the trend",
      "Recorded visits outside inferred assignment":
        "A previous record lists a different BDM",
      "No dated visit evidence": "No visit date on file",
      "missing observation": "Comparison unavailable",
      "new or resumed": "Purchases started or resumed",
      "no activity": "Both months recorded zero",
    }) as Record<string, string>
  )[s] || s;
const shortMoney = (v: number) =>
  v >= 1e7
    ? "₹" + (v / 1e7).toFixed(2) + " crore"
    : v >= 1e5
      ? "₹" + (v / 1e5).toFixed(2) + " lakh"
      : money(v);
const route = () => location.hash.slice(1) || "home";
function State({ q }: { q: { error?: string; retry: () => void } }) {
  return q.error ? (
    <div role="alert" className="box">
      Could not load ·{" "}
      {q.error === "Failed to fetch" ? "Check your connection." : q.error}{" "}
      <button onClick={q.retry}>Retry</button>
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
        <h1>Choose a BDM</h1>
        <p>
          {id ? "Unknown BDM. Choose again. " : ""}Demo profiles · Select a BDM
          to see visits and actions. Territory suggestions are based on outlet
          towns.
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
type Edit = { item: Card | Plan; again?: boolean; remove?: boolean };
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
    () => (page !== "home" && sessionStorage[me.code]) || now(),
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
  const [screen, code, planId] = page.split("/");
  const work = useApi<Work>(base + "/work");
  const desk = work.data
    ? {
        base,
        today,
        work: work.data,
        refresh: () => {
          work.retry();
          plans.retry();
        },
      }
    : null;
  useEffect(() => {
    function navigate() {
      if (route() !== "beat") setNotice("");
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
          No visits planned for {active === today ? "today" : label(active)}.
          <a href="#outlets">
            Find outlets <ArrowRight />
          </a>
        </div>
      ) : (
        selected.map((p, i) => (
          <article key={p.id} className="stop">
            <i>{i + 1}</i>
            <div className="grow">
              <a
                href={
                  "#outlets/" +
                  p.outlet +
                  (p.status === "planned" ? "/" + p.id : "")
                }
              >
                {p.name || p.outlet}
              </a>
              <small>
                {p.outlet} · {p.town}
              </small>
              <Warnings item={p} />
              <strong>{statusText(p.status)}</strong>
              {["planned", "in progress"].includes(p.status) && (
                <a
                  className="blockLink"
                  href={"#outlets/" + p.outlet + "/" + p.id}
                >
                  {p.status === "planned" ? "Review & start" : "Resume visit"}
                </a>
              )}
              {p.status === "attempted" && (
                <button onClick={() => setEdit({ item: p, again: true })}>
                  Plan return visit
                </button>
              )}
            </div>
            {p.status === "planned" && (
              <>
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
              </>
            )}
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
              ["beat", "My Visits", CalendarDays],
              ["actions", "Actions", ListChecks],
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
        {!desk ? (
          <State q={work} />
        ) : screen === "actions" ? (
          <Actions desk={desk} />
        ) : screen === "outlets" && code ? (
          <Detail
            key={code}
            desk={desk}
            plan={planId}
            code={code}
            managers={managers}
            add={add}
          />
        ) : !s ? (
          <State q={summary} />
        ) : screen === "outlets" ? (
          <Directory managers={managers} me={me} period={s.month} add={add} />
        ) : screen === "beat" ? (
          <>
            <div className="row">
              <h1>My Visits</h1>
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
                <small>{plans.data?.length ?? "–"} visits this week</small>
                <button onClick={() => setDay(today)}>Today</button>
              </div>
            </section>
            <h2>
              {label(day)} · {selected?.length ?? "–"} visits
            </h2>
            {schedule}
            <Recommendations
              me={me}
              add={add}
              period={s.month}
              planned={selected}
            />
          </>
        ) : (
          <>
            <div className="row">
              <h1>My day</h1>
              <a className="primary" href="#beat">
                <CalendarDays />
                Plan my week
              </a>
            </div>
            <Today desk={desk} />
            <div className="row">
              <h2>Today’s plan</h2>
              <a href="#beat">
                My Visits <ArrowRight />
              </a>
            </div>
            {schedule}
            <section className="stats">
              <div>
                <small>Visits scheduled</small>
                <strong>
                  {selected?.filter((p) => p.status === "planned").length ??
                    "–"}
                </strong>
              </div>
              <div>
                <small>This week</small>
                <strong>
                  {plans.data?.filter((p) => p.status === "planned").length ??
                    "–"}
                </strong>{" "}
                planned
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
            <Recommendations
              me={me}
              add={add}
              period={s.month}
              planned={selected}
            />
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
          {item.master_status} · Check account before selling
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
  const moving = "id" in p && !edit.again;
  const [when, set] = useState(
    moving ? p.day : edit.again ? shift(day, 1) : day,
  );
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const title = edit.remove
    ? "Remove visit"
    : moving
      ? "Reschedule"
      : "Plan visit";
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
            : { outlet: "code" in p ? p.code : p.outlet, day: when },
      );
      done(
        edit.remove ? "" : when,
        edit.remove ? "Visit removed" : "Plan saved · " + label(when),
      );
    } catch (e) {
      fail(
        e instanceof TypeError
          ? "Check your connection and retry."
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
        {p.name || "Outlet"} · {"code" in p ? p.code : p.outlet}
      </p>
      <Warnings item={p} />
      {edit.remove ? (
        <p>Remove this visit from {label(when)}?</p>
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
        <em className={p.category}>{p.category} priority to review</em>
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
        <b>{p.evidence}</b>
      </p>
      <Warnings item={item} />
      <small className="warn">
        {p.warnings
          .filter((w) => /GPS|Phone|Review master/.test(w))
          .map(friendly)
          .join(" · ")}
      </small>
      <button onClick={() => add(item)}>
        <Plus />
        Plan visit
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
  const q = useApi<Page<Card>>(
    "outlets?bdm_code=" + me.code + "&limit=" + limit,
  );
  const suggestions = q.data?.items
    .filter((item) => !planned?.some((stop) => stop.outlet === item.code))
    .slice(0, 3);
  return (
    <>
      <div className="row">
        <h2>Suggested visits</h2>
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
          aria-label="Find an outlet"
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
            {key !== "sort" && (
              <option value="">
                Any {key === "segment" ? "buying pattern" : key}
              </option>
            )}
            {list.map((x) => (
              <option key={x} value={x}>
                {key === "sort" ? "Sort by " : ""}
                {friendly(x)}
              </option>
            ))}
          </select>
        ))}
      </div>
      {filters.territory !== me.territory && (
        <p>Viewing other territories · Your plans stay with {me.name}.</p>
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
  desk,
  plan,
  code,
  managers,
  add,
}: {
  desk: Desk;
  plan?: string;
  code: string;
  managers: Manager[];
  add: Add;
}) {
  const [updated, update] = useState<Profile>();
  const q = useApi<Profile>("outlets/" + encodeURIComponent(code));
  const [offset, set] = useState(0);
  const visits = useApi<Page<Visit>>(
    "outlets/" + encodeURIComponent(code) + "/visits?limit=10&offset=" + offset,
  );
  if (!q.data) return <State q={q} />;
  const o = updated ?? q.data,
    b = o.billing,
    p = o.priority,
    h = o.history;
  const missing = b.series.filter((x) => x.state === "missing"),
    zeros = b.series.filter((x) => x.state === "zero"),
    comparable =
      b.series.length >= 6 &&
      b.series.slice(-6).every((x) => x.state !== "missing");
  return (
    <>
      <div className="row">
        <a href="#outlets">
          <ArrowLeft />
          Outlets
        </a>
        <button onClick={() => add(o)}>
          <Plus />
          Plan visit
        </button>
      </div>
      <h1>{o.name || code}</h1>
      <p>
        {code} · {o.town} · {o.category || "Unknown type"} · Registered status{" "}
        {o.raw_status || "Unknown"}
      </p>
      <Field
        desk={desk}
        o={o}
        plan={
          desk.work.visits.some((v) => v.plan === plan && v.finished)
            ? undefined
            : plan
        }
      >
        <section className="why">
          <small>
            {p.category} priority to review · {month(b.series[0].month)} –{" "}
            {month(b.latest.month)}
          </small>
          <p className="priority-reason" data-outlet={o.code}>
            {p.explanation}
          </p>
          <h2>Why follow up</h2>
          <b>
            {b.total
              ? shortMoney(b.total) + " in recorded purchases"
              : "No purchases recorded"}
            {b.positive_months > 0 && (
              <>
                {" "}
                · {month(b.series.find((x) => x.state === "positive")!.month)}
                {b.positive_months > 1 &&
                  b.last_positive &&
                  " – " + month(b.last_positive)}
              </>
            )}
          </b>
          {missing.length > 0 && (
            <p>
              No billing records for{" "}
              {missing.map((x) => month(x.month)).join(", ")}. Ordering activity
              in those months is unknown.
            </p>
          )}
          {zeros.length > 0 && (
            <p>Recorded ₹0 in {zeros.map((x) => month(x.month)).join(", ")}.</p>
          )}
          {comparable && b.trend_pct !== null && (
            <p>
              Billing{" "}
              {b.trend_pct === 0
                ? "was unchanged"
                : (b.trend_pct < 0 ? "fell" : "rose") +
                  " by " +
                  Math.abs(b.trend_pct).toFixed(1) +
                  "%"}{" "}
              in the final three months compared with the preceding three.
            </p>
          )}
          {b.latest.state === "missing" && b.total > 0 && (
            <strong>
              Check whether recent orders are missing from our records.
            </strong>
          )}
          {p.warnings.some((w) => w.startsWith("Review master")) && (
            <p className="warn">
              Registered status and billing differ. Check the account.
            </p>
          )}
          <Warnings item={o} />
        </section>
      </Field>
      <details className="box">
        <summary>View priority calculation</summary>
        <b>{p.score.toFixed(2)} points · High starts at 50</b>
        <p>
          Medium starts at 25. The upper limit is 75 because a purchase gap and
          a decline cannot both earn points.
        </p>
        {Object.entries(p.contributions)
          .sort((a, b) => b[1] - a[1])
          .map(([key, value]) => (
            <p key={key}>
              <b>
                {value.toFixed(2)} points ·{" "}
                {
                  {
                    value: "Past purchases",
                    attention: "Time since last imported visit",
                    reactivation: "Possible return to buying",
                    decline: "Billing decline",
                  }[key]
                }
              </b>
              <small>
                {
                  {
                    value:
                      "Total purchases ranked among outlets with purchases in this territory. Ties share a rank. Up to 30 points.",
                    attention:
                      h.last && h.reference
                        ? "Last record " +
                          label(h.last) +
                          ", " +
                          h.days_since +
                          " days before " +
                          label(h.reference) +
                          ". Full 20 points at 30 days. Imported visits are unverified."
                        : "No dated visit to score.",
                    reactivation:
                      "Up to 25 points for a past buyer with at least two months without recorded purchases. Missing records count toward this gap.",
                    decline: p.contributions.reactivation
                      ? "The purchase gap already earned points. Counting the decline would count it twice."
                      : "Up to 25 points for falling three-month averages. Missing months count as zero only for scoring.",
                  }[key]
                }
              </small>
            </p>
          ))}
      </details>
      <details className="box">
        <summary>Outlet details & corrections</summary>
        {p.warnings.map((w) => (
          <p key={w}>{friendly(w)}</p>
        ))}
        <section className="box">
          <h2>Contact & terms</h2>
          <p>Preferred hours · {o.hours || "Unknown"}</p>
          <p>
            Location ·{" "}
            {o.latitude === null ? "Unknown" : o.latitude + ", " + o.longitude}
          </p>
          <p>
            {o.owner || "Owner unknown"} ·{" "}
            {o.phone ? o.phone + " (demo only)" : "Phone unavailable"}
          </p>
          Agreed time allowed for payment ·{" "}
          {o.credit_kind === "COD"
            ? "Cash on delivery"
            : o.credit_days === null
              ? "Unknown"
              : o.credit_days + " days"}
        </section>
        {desk.base === "bdms/" + o.inferred_bdm ? (
          <Corrections o={o} base={desk.base} update={update} />
        ) : (
          <small>Only the assigned BDM can correct these details.</small>
        )}
      </details>
      <details className="box">
        <summary>Billing history · through {month(b.latest.month)}</summary>
        <strong className="text-2xl">{money(b.latest.value)}</strong>
        <p>
          {b.previous &&
            month(b.previous.month) + " · " + money(b.previous.value)}{" "}
          ·{" "}
          {b.change_pct === null
            ? friendly(b.comparison)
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
                  interval={0}
                  height={40}
                  tick={({ x, y, payload }) => {
                    const record = b.series.find((m) => m.month === payload.value);
                    const status = record?.state === "missing"
                      ? "Missing"
                      : record?.state === "zero" ? money(0) : null;
                    return (
                      <text x={x} y={y} textAnchor="middle" fill="currentColor" fontSize={11}>
                        <tspan x={x} dy={10}>{month(payload.value).split(" ")[0]}</tspan>
                        {status && <tspan x={x} dy={13}>{status}</tspan>}
                      </text>
                    );
                  }}
                />
                <Tooltip cursor={false} formatter={(v) => money(Number(v))} />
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
        Last purchase recorded ·{" "}
        {b.last_positive ? month(b.last_positive) : "None observed"} ·{" "}
        {b.gap_months} months without recorded purchases
      </details>
      <details className="box">
        <summary>Previous visit records · Imported and unverified</summary>
        <p>
          Through {h.reference ? label(h.reference) : "unknown date"} ·{" "}
          {h.closed} closed · {h.unavailable} owner unavailable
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
                  {v.duration === null
                    ? "Duration unknown"
                    : v.duration + " min"}
                </small>
                <p className="whitespace-pre-wrap">
                  {v.remarks || "No remark recorded"}
                </p>
              </article>
            ))}
            <Pager total={visits.data.total} offset={offset} set={set} />
          </>
        )}
      </details>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
