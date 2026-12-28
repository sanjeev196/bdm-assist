import { useRef, useState, FormEvent } from "react";
import { Profile, request, useApi } from "./api";

type Point = { latitude: number; longitude: number };
type Value = string | Point | null;
type Audit = {
  id: number;
  bdm: string;
  field: string;
  previous: Value;
  value: Value;
  reason: string | null;
  created: string;
  status: string;
};
const fields: Record<string, string> = {
  owner: "Owner name",
  phone: "Mobile number",
  hours: "Preferred visiting hours",
  location: "Location",
  master_status: "Registered status",
  category: "Outlet category",
  credit: "Credit terms",
};
const options: Record<string, string[]> = {
  master_status: ["Active", "Inactive", "Dormant", "Hold"],
  category: [
    "General Trade",
    "Mobile Specialist",
    "Premium Reseller",
    "Multi-Yard",
  ],
};
function display(v: Value) {
  return v === null
    ? "Unknown"
    : typeof v === "string"
      ? v
      : v.latitude + ", " + v.longitude;
}

export function Corrections({
  o,
  base,
  update,
}: {
  o: Profile;
  base: string;
  update: (p: Profile) => void;
}) {
  const path = base + "/outlets/" + o.code + "/corrections";
  const log = useApi<Audit[]>(path);
  const [mode, setMode] = useState("");
  const [field, choose] = useState("master_status");
  const [error, fail] = useState("");
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  function close() {
    setMode("");
    fail("");
    requestAnimationFrame(() => trigger.current?.focus());
  }
  const current: Record<string, Value> = {
    master_status: o.master_status,
    category: o.category,
    credit:
      o.credit_kind === "COD"
        ? "COD"
        : o.credit_days === null
          ? null
          : String(o.credit_days),
  };
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    function invalid(k: string, msg: string) {
      fail(msg);
      requestAnimationFrame(() =>
        (form.elements.namedItem(k) as HTMLInputElement)?.focus(),
      );
    }
    const body: Record<string, unknown> = {};
    if (mode === "edit") {
      for (const k of ["owner", "phone", "hours"] as const) {
        if ((o[k] ?? "") !== get(k)) body[k] = get(k) || null;
      }
      const lat = get("latitude"),
        lon = get("longitude");
      if (!!lat !== !!lon)
        return invalid(
          lat ? "longitude" : "latitude",
          "Enter both coordinates or clear both.",
        );
      if (lat && (!Number.isFinite(+lat) || Math.abs(+lat) > 90))
        return invalid("latitude", "Latitude must be between −90 and 90.");
      if (lon && (!Number.isFinite(+lon) || Math.abs(+lon) > 180))
        return invalid("longitude", "Longitude must be between −180 and 180.");
      if (
        (lat ? +lat : null) !== o.latitude ||
        (lon ? +lon : null) !== o.longitude
      )
        body.location = lat ? { latitude: +lat, longitude: +lon } : null;
    } else {
      if (!get("value")) return invalid("value", "Enter a proposed value.");
      if (!get("reason"))
        return invalid("reason", "Explain what needs correcting.");
      Object.assign(body, {
        field,
        value: get("value"),
        reason: get("reason"),
      });
    }
    wait(true);
    fail("");
    let saved = false;
    try {
      await request(path, "POST", body);
      saved = true;
      log.retry();
      update(await request("outlets/" + o.code));
      notify(
        mode === "edit"
          ? "Outlet details saved."
          : "Request pending. Official details are unchanged.",
      );
      close();
    } catch (e) {
      const msg =
        e instanceof TypeError
          ? "Check your connection and reload before retrying."
          : (e as Error).message;
      if (saved) fail("Saved. Reload to see updated details.");
      else if (mode === "edit" && msg.includes("mobile")) invalid("phone", msg);
      else fail(msg);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="work corrections">
      <div className="tools">
        {[
          ["edit", "Edit details"],
          ["request", "Request official change"],
        ].map(([key, title]) => (
          <button
            key={key}
            type="button"
            disabled={!!mode}
            onClick={(e) => {
              trigger.current = e.currentTarget;
              notify("");
              setMode(key);
            }}
          >
            {title}
          </button>
        ))}
      </div>
      {message && <p role="status">{message}</p>}
      {mode && (
        <form onSubmit={save} onChange={() => fail("")}>
          <fieldset disabled={busy}>
            {mode === "edit" ? (
              <>
                <small>
                  Blank means unknown. Clear a field to remove its value.
                </small>
                {(["owner", "phone", "hours"] as const).map((k) => (
                  <label key={k}>
                    {fields[k]}
                    <input
                      name={k}
                      autoFocus={k === "owner"}
                      type={k === "phone" ? "tel" : "text"}
                      maxLength={k === "phone" ? 24 : k === "hours" ? 80 : 100}
                      placeholder={
                        k === "hours" ? "e.g. Weekdays 2–5 pm" : "Unknown"
                      }
                      defaultValue={o[k] ?? ""}
                    />
                  </label>
                ))}
                <div className="grid grid-cols-2 gap-2">
                  {(["latitude", "longitude"] as const).map((k) => (
                    <label key={k}>
                      {k === "latitude" ? "Latitude" : "Longitude"}
                      <input
                        name={k}
                        inputMode="decimal"
                        defaultValue={o[k] ?? ""}
                        placeholder="Unknown"
                      />
                    </label>
                  ))}
                </div>
              </>
            ) : (
              <>
                <label>
                  Official field
                  <select
                    autoFocus
                    value={field}
                    onChange={(e) => {
                      choose(e.target.value);
                      fail("");
                    }}
                  >
                    {Object.keys(current).map((k) => (
                      <option key={k} value={k}>
                        {fields[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <small>
                  Current · {display(current[field])}. Changes require approval.
                </small>
                <label>
                  Proposed value
                  {field === "credit" ? (
                    <input name="value" placeholder="COD or number of days" />
                  ) : (
                    <select name="value" key={field} defaultValue="">
                      <option value="">Choose a value</option>
                      {options[field].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  )}
                </label>
                <label>
                  Reason
                  <input name="reason" maxLength={500} />
                </label>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="tools">
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button className="primary">
                {busy
                  ? "Saving…"
                  : mode === "edit"
                    ? "Save details"
                    : "Send request"}
              </button>
            </div>
          </fieldset>
        </form>
      )}
      <details>
        <summary>Correction history · Internal</summary>
        {log.error ? (
          <button onClick={log.retry}>Retry loading history</button>
        ) : !log.data ? (
          "Loading…"
        ) : !log.data.length ? (
          "No changes recorded."
        ) : (
          log.data.map((x) => (
            <p key={x.id}>
              <b>
                {fields[x.field]} ·{" "}
                {x.status === "pending" ? "Pending approval" : "Updated"}
              </b>
              <br />
              {display(x.previous)} → {display(x.value)}
              {x.reason && <small>Reason · {x.reason}</small>}
              <small>
                {x.bdm} ·{" "}
                {new Date(x.created).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </small>
            </p>
          ))
        )}
      </details>
    </div>
  );
}
