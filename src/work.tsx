import { useEffect, useState, useRef } from "react";
import { request, Profile } from "./api";
type Task = {
  description: string;
  category: string;
  due: string | null;
  party: string;
  agreed: boolean;
};
type Change = { status: string; due: string; resolution: string };
type Action = Change &
  Omit<Task, "due" | "agreed"> & {
    id: string;
    outlet: string;
    name: string;
    visit: string;
    history: Change[];
  };
type FormData = {
  outcome: string;
  purpose: string;
  context: string;
  result: string;
  role: string;
  issue: string;
  state: string;
  complaint: string;
  product: string;
  quantity: number | null;
  expected: string | null;
  order: string;
  amount: number | null;
  answers: Record<string, string>;
  follow: string | null;
  internal: string;
  assessment: string;
  task: Task | null;
};
type FieldVisit = {
  id: string;
  outlet: string;
  name: string;
  started: string;
  finished: string | null;
  status: string;
  template: string[];
  record: FormData;
  plan: string | null;
};
export type Work = {
  visits: FieldVisit[];
  actions: Action[];
  categories: string[];
  purposes: string[];
};
export type Desk = {
  work: Work;
  base: string;
  today: string;
  refresh: () => void;
};
const when = (iso: string) =>
  new Date(
    iso.length === 10 ? iso + "T12:00:00+05:30" : iso,
  ).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });
const destination = (code: string) => "#outlets/" + code;
const failure = (e: unknown) =>
  e instanceof TypeError
    ? "Could not connect. Check your connection and try again."
    : (e as Error).message;
export const statusText = (s: string) =>
  ({
    "in progress": "In progress",
    completed: "Discussion completed",
    attempted: "Attempted",
    planned: "Planned",
  })[s] || s;
function Select({
  title,
  value,
  items,
  on,
}: {
  title: string;
  value: string;
  items: string[];
  on: (v: string) => void;
}) {
  return (
    <label>
      {title}
      <select value={value} onChange={(e) => on(e.target.value)}>
        {items.map((x) => (
          <option key={x} value={x}>
            {x || "Choose if needed"}
          </option>
        ))}
      </select>
    </label>
  );
}
function Entry({
  title,
  value,
  on,
  type = "text",
}: {
  title: string;
  value: string | number | null;
  on: (v: string) => void;
  type?: string;
}) {
  return (
    <label>
      {title}
      <input
        type={type}
        min={type === "number" ? 0 : undefined}
        step={type === "number" ? "any" : undefined}
        value={value ?? ""}
        onChange={(e) => on(e.target.value)}
      />
    </label>
  );
}
function dueLabel(a: Action, today: string) {
  return (
    (a.status !== "open"
      ? a.status
      : a.due < today
        ? "Overdue"
        : a.due === today
          ? "Due today"
          : "Upcoming") +
    " · " +
    when(a.due)
  );
}
function ActionItem({ a, desk }: { a: Action; desk: Desk }) {
  const [due, set] = useState(a.due),
    [note, write] = useState(""),
    [busy, wait] = useState(false),
    [err, fail] = useState("");
  const origin = desk.work.visits.find((v) => v.id === a.visit);
  async function save(status: string) {
    wait(true);
    try {
      await request(desk.base + "/actions/" + a.id, "PATCH", {
        due: status === "open" ? due : a.due,
        status,
        resolution: note,
      });
      desk.refresh();
    } catch (e) {
      fail(failure(e));
      wait(false);
    }
  }
  return (
    <article className="box work">
      <small
        className={a.status === "open" && a.due <= desk.today ? "warn" : ""}
      >
        {dueLabel(a, desk.today)} · {a.party} · {a.category}
      </small>
      <b>{a.description}</b> ·{" "}
      <a href={destination(a.outlet)}>{a.name || a.outlet}</a>
      <small>
        {origin?.record.task?.agreed ? "Agreed next step" : "Internal task"} ·{" "}
        {origin && when(origin.started)}
      </small>
      {a.resolution && <p>{a.resolution}</p>}
      <details>
        <summary>
          {a.status === "open" ? "Update action" : "View history"}
        </summary>
        <p>{origin?.record.result || origin?.record.outcome}</p>
        {a.history.map((x, i) => (
          <small key={i}>
            {i === 0 ? "Original date" : x.status} · {when(x.due)}{" "}
            {x.resolution}
          </small>
        ))}
        {a.status === "open" && (
          <fieldset disabled={busy}>
            <Entry title="Notes or resolution" value={note} on={write} />
            <div className="tools">
              <button className="primary" onClick={() => save("completed")}>
                Mark complete
              </button>
              <button onClick={() => save("cancelled")}>Cancel action</button>
            </div>
            <Entry type="date" title="Change due date" value={due} on={set} />
            <button
              disabled={!due || due === a.due}
              onClick={() => save("open")}
            >
              Save new date
            </button>
            {err && <p role="alert">{err}</p>}
          </fieldset>
        )}
      </details>
    </article>
  );
}
export function Actions({ desk }: { desk: Desk }) {
  const [status, set] = useState("Open"),
    [due, filter] = useState("All dates"),
    [exact, pick] = useState("");
  const rows = desk.work.actions.filter(
    (a) =>
      (status === "All" || a.status === status.toLowerCase()) &&
      (!exact || a.due === exact) &&
      (due === "All dates" ||
        (due === "Today" && a.due === desk.today) ||
        (due === "Overdue" && a.status === "open" && a.due < desk.today) ||
        (due === "Upcoming" && a.due > desk.today)),
  );
  return (
    <div className="work">
      <h1>Actions</h1>
      <p>Track next steps from your visits, earliest due first.</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <Select
          title="Status"
          value={status}
          on={set}
          items={["Open", "Completed", "Cancelled", "All"]}
        />
        <Select
          title="Due"
          value={due}
          on={(v) => {
            filter(v);
            pick("");
          }}
          items={["All dates", "Overdue", "Today", "Upcoming"]}
        />
        <Entry
          title="Specific date"
          value={exact}
          type="date"
          on={(v) => {
            pick(v);
            filter("All dates");
          }}
        />
      </div>
      {rows.length ? (
        rows.map((a) => <ActionItem key={a.id} a={a} desk={desk} />)
      ) : (
        <p className="box">
          No matching actions. Add a next step during a visit or change the
          filters.
        </p>
      )}
    </div>
  );
}
export function Today({ desk }: { desk: Desk }) {
  const drafts = desk.work.visits.filter((v) => !v.finished);
  const done = desk.work.visits.filter(
    (v) => v.finished && dayOf(v.finished) === desk.today,
  );
  const due = desk.work.actions.filter(
    (a) => a.status === "open" && a.due <= desk.today,
  );
  return (
    <section className="today">
      <p>
        Today · {done.filter((v) => v.status === "completed").length}{" "}
        discussions · {done.filter((v) => v.status === "attempted").length}{" "}
        unsuccessful attempts
      </p>
      {drafts.map((v) => (
        <a className="blockLink" key={v.id} href={destination(v.outlet)}>
          Resume visit · {v.name || v.outlet}
        </a>
      ))}
      <a className="blockLink" href="#actions">
        {due.filter((a) => a.due < desk.today).length} overdue ·{" "}
        {due.filter((a) => a.due === desk.today).length} due today →
      </a>
      {due.slice(0, 3).map((a) => (
        <div key={a.id}>
          {a.description} · {a.name || a.outlet} · {when(a.due)}
        </div>
      ))}
    </section>
  );
}
function Memory({ v, work }: { v: FieldVisit; work: Work }) {
  const r = v.record;
  return (
    <details>
      <summary>
        {when(v.started)} ·{" "}
        {v.status === "attempted"
          ? r.outcome
          : r.purpose + " · Discussion completed"}
      </summary>
      <p>
        {r.role} {r.context} {r.result}
      </p>
      {r.follow && (
        <p>
          Follow-up · {work.actions.find((a) => a.id === r.follow)?.description}
        </p>
      )}
      {v.status === "completed" && (
        <>
          <p>
            {r.issue} {r.complaint} · {r.state}
          </p>
          {r.amount !== null && (
            <p>Reported collection ₹{r.amount.toLocaleString("en-IN")}</p>
          )}
          {r.product && (
            <p>
              {r.order} · {r.product} {r.quantity}{" "}
              {r.expected && when(r.expected)}
            </p>
          )}
          {Object.entries(r.answers).map(([k, x]) => (
            <small key={k}>
              {k} · {x}
            </small>
          ))}
        </>
      )}
      {r.task && (
        <p>
          {r.task.agreed ? "Agreed" : "Internal"} · {r.task.description} ·{" "}
          {r.task.due && when(r.task.due)}
        </p>
      )}
      {(r.internal || r.assessment) && (
        <p>
          Private notes · {r.internal} {r.assessment}
        </p>
      )}
    </details>
  );
}
export function Field({
  children,
  desk,
  o,
  plan,
}: {
  children: React.ReactNode;
  desk: Desk;
  o: Profile;
  plan?: string;
}) {
  const visits = desk.work.visits.filter((v) => v.outlet === o.code);
  const draft = visits.find((v) => !v.finished);
  const actions = desk.work.actions.filter((a) => a.outlet === o.code);
  const open = actions.filter((a) => a.status === "open");
  const past = visits.filter((v) => v.finished);
  const [busy, wait] = useState(false),
    [err, fail] = useState("");
  const key = useRef<string | null>(null);
  async function start() {
    wait(true);
    try {
      key.current ??= Array.from(
        crypto.getRandomValues(new Uint8Array(16)),
        (byte) => byte.toString(16).padStart(2, "0"),
      ).join("");
      await request(desk.base + "/visits", "POST", {
        outlet: o.code,
        plan: plan || null,
        id: key.current,
      });
      sessionStorage.startedVisit = key.current;
      desk.refresh();
    } catch (e) {
      fail(failure(e));
      wait(false);
    }
  }
  useEffect(() => {
    if (draft && sessionStorage.startedVisit === draft.id) {
      delete sessionStorage.startedVisit;
      resume();
    }
  }, [draft?.id]);
  const pending = open[0];
  const issue = past.find(
    (x) =>
      x.record.state === "Issue identified" ||
      (x.record.state !== "Resolved" &&
        Object.values(x.record.answers).includes("Issue identified")),
  );
  const showIssue =
    issue && issue === past[0] && !actions.some((a) => a.visit === issue.id);
  function resume() {
    const el = document.getElementById("workspace");
    el?.focus();
    el?.scrollIntoView();
  }
  return (
    <>
      {draft ? (
        <button className="primary w-full" onClick={resume}>
          Resume visit
        </button>
      ) : (
        <button className="primary w-full" disabled={busy} onClick={start}>
          {plan ? "Start planned visit" : "Start unscheduled visit"}
        </button>
      )}
      {err && <p role="alert">{err}</p>}
      {children}
      <section className="prep">
        <h2>What to bring up</h2>
        {pending ? (
          <>
            <b>{pending.description}</b>
            <small>
              {pending.party} · {dueLabel(pending, desk.today)} · Visit on{" "}
              {when(
                desk.work.visits.find((x) => x.id === pending.visit)!.started,
              )}
            </small>
          </>
        ) : showIssue ? (
          <>
            <b>{issue.record.result}</b>
            <small>
              Issue recorded on {when(issue.started)} · Check where it stands
            </small>
          </>
        ) : o.priority.focus.length && o.priority.source_date ? (
          <>
            <b>{o.priority.focus[0]}</b>
            <small>
              Imported note · {when(o.priority.source_date)} · Unverified
            </small>
          </>
        ) : (
          <span>
            No recent discussion note. Choose a topic with the retailer.
          </span>
        )}
      </section>
      {draft && <Conversation v={draft} o={o} desk={desk} open={open} />}
      {past.length > 0 && !showIssue && (
        <p>
          <b>Last visit · {when(past[0].started)}</b> ·{" "}
          {past[0].record.result || past[0].record.outcome}
        </p>
      )}
      {open.length > 0 && (
        <>
          <h2>Open actions</h2>
          {open.map((a) => (
            <ActionItem key={a.id} desk={desk} a={a} />
          ))}
        </>
      )}
      {past.length > 0 && (
        <section className="box memory">
          <h2>Your visits · Not independently verified</h2>
          {past.map((v) => (
            <Memory v={v} key={v.id} work={desk.work} />
          ))}
        </section>
      )}
      {actions.some((a) => a.status !== "open") && (
        <details>
          <summary>Past actions</summary>
          {actions
            .filter((a) => a.status !== "open")
            .map((a) => (
              <ActionItem key={a.id} desk={desk} a={a} />
            ))}
        </details>
      )}
    </>
  );
}
function Conversation({
  v,
  o,
  desk,
  open,
}: {
  v: FieldVisit;
  o: Profile;
  desk: Desk;
  open: Action[];
}) {
  const [r, set] = useState(v.record),
    [busy, wait] = useState(false),
    [err, fail] = useState(""),
    [saved, mark] = useState(true);
  const patch = (data: Partial<FormData>) => {
    set({ ...r, ...data });
    mark(false);
    fail("");
  };
  const task = r.task;
  const linked = open.find((a) => a.id === r.follow);
  const talking = r.outcome === "Discussion";
  const context: Record<string, string> = {
    "Business review": "Demand or business context",
    "Follow-up": "What are you following up on?",
    "Stock check": "Models and stock needed",
    "New onboarding": "Requirements and progress",
    "Payment collection": "What payment did you discuss?",
    Complaint: "What happened?",
    "Order discussion": "Requirements or timing",
  };
  const focus: Record<string, string> = {
    "Order discussion": "Next order",
    "Payment collection": "Support",
    "Stock check": "stock",
    Complaint: "blocker",
    "Follow-up": "Next order",
    "New onboarding": "Support",
  };
  const ordered = [...v.template].sort(
    (a, b) =>
      Number(b.toLowerCase().includes(focus[r.purpose]?.toLowerCase())) -
      Number(a.toLowerCase().includes(focus[r.purpose]?.toLowerCase())),
  );
  async function save(finish: boolean) {
    wait(true);
    try {
      await request(
        desk.base + "/visits/" + v.id + "?finish=" + finish,
        "PUT",
        r,
      );
      mark(true);
      fail("");
      if (finish) {
        location.hash = v.plan ? "beat" : "outlets/" + o.code;
        desk.refresh();
      }
    } catch (e) {
      fail(failure(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="box work" id="workspace" tabIndex={-1}>
      <h2>Visit in progress · {o.name || o.code}</h2>
      <small role="status">
        {saved
          ? "Draft saved · Resume here at any time"
          : "Unsaved changes · Save before leaving"}
      </small>
      <fieldset disabled={busy}>
        <label>
          Can you have a business discussion?
          <select
            value={r.outcome}
            onChange={(e) => patch({ outcome: e.target.value, task: null })}
          >
            <option value="">Choose what happened</option>
            <option value="Discussion">
              Yes, with owner or representative
            </option>
            {[
              "Shop closed",
              "Representative unavailable",
              "Discussion declined",
              "Other attempt",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {talking && (
          <>
            <Select
              title="Purpose"
              value={r.purpose}
              items={desk.work.purposes}
              on={(purpose) =>
                patch({
                  purpose,
                  follow: null,
                  context: "",
                  complaint: "",
                  amount: null,
                  product: "",
                  quantity: null,
                  expected: null,
                  order: "Enquiry",
                  state: "Discussed",
                  issue: purpose === "Complaint" ? "Complaint" : "",
                })
              }
            />
            {r.purpose === "Follow-up" && (
              <>
                <label>
                  Previous action
                  <select
                    value={r.follow || ""}
                    onChange={(e) => patch({ follow: e.target.value || null })}
                  >
                    <option value="">Describe it below</option>
                    {open.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.description}
                      </option>
                    ))}
                  </select>
                </label>
                {linked && (
                  <p>
                    {linked.description} · {linked.party} · Originally due{" "}
                    {when(linked.history[0].due)} ·{" "}
                    {
                      desk.work.visits.find((x) => x.id === linked.visit)
                        ?.record.result
                    }
                  </p>
                )}
              </>
            )}
            {r.purpose === "Complaint" && (
              <Entry
                title="Complaint category"
                value={r.complaint}
                on={(complaint) => patch({ complaint })}
              />
            )}
            {r.purpose === "Payment collection" && (
              <>
                <p>
                  Payment terms ·{" "}
                  {o.credit_kind === "COD"
                    ? "Cash on delivery"
                    : o.credit_days === null
                      ? "Unknown"
                      : o.credit_days + " days"}
                </p>
                <Entry
                  title="Amount collected in ₹ (if any)"
                  type="number"
                  value={r.amount}
                  on={(x) => patch({ amount: x ? Number(x) : null })}
                />
              </>
            )}
            {r.purpose === "Order discussion" && (
              <>
                <Entry
                  title="Product"
                  value={r.product}
                  on={(product) => patch({ product })}
                />
                <Select
                  title="Order stage"
                  value={r.order}
                  items={["Enquiry", "Intention", "Reported confirmed order"]}
                  on={(order) => patch({ order })}
                />
                <Entry
                  title="Quantity, if known"
                  type="number"
                  value={r.quantity}
                  on={(x) => patch({ quantity: x ? Number(x) : null })}
                />
                <Entry
                  title="Expected order date, if known"
                  type="date"
                  value={r.expected}
                  on={(x) => patch({ expected: x || null })}
                />
              </>
            )}
            <Entry
              title={context[r.purpose]}
              value={r.context}
              on={(context) => patch({ context })}
            />
            <Entry
              title="Who did you speak with? (role, optional)"
              value={r.role}
              on={(role) => patch({ role })}
            />
            <h2>Discussion guide</h2>
            <small>Use what fits. Untouched topics stay “Not discussed”.</small>
            {ordered.map((t) => (
              <Select
                title={t}
                key={t}
                value={r.answers[t] || "Not discussed"}
                items={[
                  "Not discussed",
                  "Discussed",
                  "Issue identified",
                  "Not applicable",
                ]}
                on={(answer) =>
                  patch({ answers: { ...r.answers, [t]: answer } })
                }
              />
            ))}
            <h2>Business outcome</h2>
            <Select
              title="Main issue or opportunity"
              items={["", ...desk.work.categories]}
              value={r.issue}
              on={(issue) => patch({ issue })}
            />
            <Select
              title="Outcome"
              items={["Discussed", "Issue identified", "Resolved"]}
              value={r.state}
              on={(state) => patch({ state })}
            />
            <Entry
              title="Discussion summary (required, suitable to share)"
              value={r.result}
              on={(result) => patch({ result })}
            />
          </>
        )}
        {r.outcome && (
          <>
            <Entry
              title="Private notes (optional)"
              value={r.internal}
              on={(internal) => patch({ internal })}
            />
            {talking && (
              <details>
                <summary>Confidential assessment</summary>
                <Entry
                  title="For internal use only"
                  value={r.assessment}
                  on={(assessment) => patch({ assessment })}
                />
              </details>
            )}
            {task ? (
              <div className="task">
                <h2>Next step</h2>
                <Select
                  title="Category"
                  items={["", ...desk.work.categories]}
                  value={task.category}
                  on={(category) => patch({ task: { ...task, category } })}
                />
                <Entry
                  title="What needs to happen?"
                  value={task.description}
                  on={(description) =>
                    patch({ task: { ...task, description } })
                  }
                />
                <Select
                  title="Who will do it?"
                  items={["BDM", "Distributor", "Retailer"]}
                  value={task.party}
                  on={(party) => patch({ task: { ...task, party } })}
                />
                <Entry
                  title="Due date"
                  type="date"
                  value={task.due}
                  on={(x) => patch({ task: { ...task, due: x || null } })}
                />
                {talking && (
                  <label>
                    <input
                      type="checkbox"
                      checked={task.agreed}
                      onChange={(e) =>
                        patch({ task: { ...task, agreed: e.target.checked } })
                      }
                    />{" "}
                    Agreed with retailer, including date
                  </label>
                )}
                <button onClick={() => patch({ task: null })}>
                  Remove next step
                </button>
              </div>
            ) : (
              <button
                onClick={() =>
                  patch({
                    task: {
                      description: "",
                      category: r.issue || "Other",
                      due: null,
                      party: "BDM",
                      agreed: false,
                    },
                  })
                }
              >
                Add next step
              </button>
            )}
          </>
        )}
        {err && <p role="alert">{err}</p>}
        <div className="tools">
          <button onClick={() => save(false)}>Save draft</button>
          <button
            className="primary"
            disabled={!r.outcome}
            onClick={() => save(true)}
          >
            {talking ? "Finish discussion" : "Save attempt"}
          </button>
        </div>
      </fieldset>
    </section>
  );
}
