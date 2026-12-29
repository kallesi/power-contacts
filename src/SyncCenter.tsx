import { useState } from "react";
import {
  Archive,
  ArrowRight,
  Check,
  Cloud,
  Copy,
  Link2,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { change, type DB, type Row } from "./data";
import { labels } from "./googleContact";
import {
  candidateIndex,
  display,
  localValue,
  resolveFields,
  linkCandidate,
  type Report,
  type Choice,
} from "./reconciliation";
import "./sync.css";

export function SyncCenter({
  people,
  items,
  report,
  connected,
  sync,
  visit,
  commit,
  recreate,
  message,
}: {
  people: Row[];
  items: Choice[];
  report?: Report;
  connected: boolean;
  sync: () => void;
  visit: (id: string) => void;
  commit: (edit: (db: DB) => void) => Promise<boolean | undefined>;
  recreate: (p: Row) => void;
  message: string;
}) {
  const conflicts = items.filter(
    ({ person, key }) => person["conflict_" + key],
  );
  const missing = people.filter(
    (p) => p.kind === "person" && p.missing && !p.archived,
  );
  const archived = people.filter((p) => p.archived);
  const pending = people.filter((p) => p.kind === "candidate" && !p.missing);
  const candidates = candidateIndex(people);
  const byId = new Map(people.map((p) => [p.id, p]));
  const recent = [
    ...(report?.added || []).map((id) => ({ id, fields: [] as string[] })),
    ...(report?.updated || []),
  ].filter(({ id }) => byId.has(id));
  const tabs = [
    ["Conflicts", conflicts.length],
    ["Duplicates", pending.length],
    ["Missing", missing.length],
    ["Local edits", items.length - conflicts.length],
    ["Recent", recent.length],
    ["Archived", archived.length],
  ] as const;
  const [tab, go] = useState(
    () => tabs.find(([name, n]) => n && name !== "Archived")?.[0] || "Recent",
  );
  const [selected, select] = useState<string[]>([]);
  const [limit, more] = useState(40);
  const shown =
    tab === "Conflicts"
      ? conflicts
      : items.filter(({ person, key }) => !person["conflict_" + key]);
  const idOf = ({ person, key }: Choice) => person.id + ":" + key;
  const batch = shown.filter((item) => selected.includes(idOf(item)));
  const resolve = async (fields: Choice[], google: boolean) => {
    if (
      fields.length > 1 &&
      !confirm(
        (google
          ? "Replace local values with the last Google values"
          : "Keep local values") +
          " for " +
          fields.length +
          " fields?",
      )
    )
      return;
    if (await commit((db) => resolveFields(db, fields, google))) select([]);
  };
  const personButton = (p: Row) => (
    <button type="button" className="syncName" onClick={() => visit(p.id)}>
      {display(p)}
      <ArrowRight />
    </button>
  );
  const count = tabs.find(([name]) => name === tab)?.[1] || 0;
  return (
    <>
      <div className="syncToolbar">
        <div>
          <b>Google Contacts</b>
          <small>
            {localStorage.pcContactsChecked
              ? "Checked " +
                new Date(localStorage.pcContactsChecked).toLocaleString()
              : "Sync to check for changes"}
          </small>
        </div>
        <button type="button" className="primary" onClick={sync}>
          <RefreshCw />
          {connected ? "Sync now" : "Sign in with Google"}
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {report && (
        <div className="syncReport">
          <span>Last changes · {new Date(report.at).toLocaleDateString()}</span>
          <strong>
            {report.added.length} new · {report.updated.length} updated ·{" "}
            {report.removed.length} missing
          </strong>
        </div>
      )}
      <div className="syncTabs">
        {tabs.map(([name, total]) => (
          <button
            type="button"
            key={name}
            aria-pressed={name === tab}
            onClick={() => {
              go(name);
              select([]);
              more(40);
            }}
          >
            {name}
            <b>{total}</b>
          </button>
        ))}
      </div>
      {tab === "Conflicts" || tab === "Local edits" ? (
        <>
          <p>
            Use Google replaces the local field. Keep local leaves the edit in
            your vault. To update Google, open the contact and choose Save to
            Google.
          </p>
          {shown.length > 0 && (
            <div className="syncTools">
              <button
                type="button"
                onClick={() =>
                  select(batch.length === shown.length ? [] : shown.map(idOf))
                }
              >
                {batch.length === shown.length
                  ? "Clear selection"
                  : "Select all"}
              </button>
              {!!batch.length && (
                <>
                  <button type="button" onClick={() => resolve(batch, true)}>
                    Use Google ({batch.length})
                  </button>
                  {tab === "Conflicts" && (
                    <button type="button" onClick={() => resolve(batch, false)}>
                      Keep local ({batch.length})
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          {shown.slice(0, limit).map((item) => {
            const { person: p, key } = item,
              id = idOf(item);
            return (
              <div key={id} className="reviewCard">
                <div className="syncToolbar">
                  <label>
                    <input
                      type="checkbox"
                      checked={selected.includes(id)}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...selected, id]
                            : selected.filter((s) => s !== id),
                        )
                      }
                    />
                    {labels[key]}
                  </label>
                  {personButton(p)}
                </div>
                <div className="compareValues">
                  <div>
                    <small>Power Contacts</small>
                    <strong>{localValue(p, key) || "Empty"}</strong>
                    {tab === "Conflicts" && (
                      <button
                        type="button"
                        onClick={() => resolve([item], false)}
                      >
                        <Check />
                        Keep local
                      </button>
                    )}
                  </div>
                  <div>
                    <small>Google Contacts</small>
                    <strong>{p["google_" + key] || "Empty"}</strong>
                    <button type="button" onClick={() => resolve([item], true)}>
                      <Cloud />
                      Use Google
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </>
      ) : tab === "Duplicates" ? (
        <>
          <p>
            These incoming records match a local name, email or phone. Linking
            keeps your local notes and history. Different values appear under
            Conflicts.
          </p>
          {pending.slice(0, limit).map((p) => (
            <div key={p.id} className="reviewCard">
              <strong>{p.name}</strong>
              <small>
                Google ·{" "}
                {[p.email, p.phone, p.company].filter(Boolean).join(" · ") ||
                  "Name only"}
              </small>
              {candidates(p).map((local) => (
                <div key={local.id} className="syncToolbar">
                  <div>
                    <b>{local.name}</b>
                    <small>
                      {[local.email, local.phone, local.company]
                        .filter(Boolean)
                        .join(" · ") || "Local contact"}
                    </small>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        confirm(
                          "Link " +
                            p.name +
                            " to " +
                            local.name +
                            " in this vault?",
                        )
                      )
                        void commit((db) => linkCandidate(db, p, local));
                    }}
                  >
                    <Link2 />
                    Link
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  commit((db) => change(db, p.id, { kind: "person" }))
                }
              >
                <Copy />
                Import separately
              </button>
            </div>
          ))}
        </>
      ) : tab === "Recent" ? (
        <>
          {recent.slice(0, limit).map(({ id, fields }) => {
            const p = byId.get(id)!;
            return (
              <div key={id} className="reviewCard">
                {p.archived ? display(p) : personButton(p)}
                <small>
                  {fields.length
                    ? "Updated · " +
                      fields
                        .map((k) => labels[k as keyof typeof labels] || k)
                        .join(", ")
                    : "New or restored"}
                </small>
              </div>
            );
          })}
        </>
      ) : (
        <>
          <p>
            {tab === "Missing"
              ? "Absent from the last Google list. Check Google before recreating. Archiving only hides the contact in Power Contacts."
              : "Restore a contact to the directory with its history."}
          </p>
          {(tab === "Missing" ? missing : archived).slice(0, limit).map((p) => (
            <div className="reviewCard" key={p.id}>
              {p.archived ? <strong>{display(p)}</strong> : personButton(p)}
              <small>{[p.phone, p.email].filter(Boolean).join(" · ")}</small>
              <div className="syncTools">
                <button
                  type="button"
                  onClick={() =>
                    commit((db) =>
                      change(db, p.id, { archived: p.archived ? "" : "yes" }),
                    )
                  }
                >
                  <Archive />
                  {p.archived ? "Restore" : "Archive locally"}
                </button>
                {!p.archived && (
                  <button type="button" onClick={() => recreate(p)}>
                    <UserPlus />
                    Recreate on Google
                  </button>
                )}
              </div>
            </div>
          ))}
        </>
      )}
      {!count && (
        <p className="syncEmpty">
          No {tab.toLowerCase()}
          {tab === "Missing" || tab === "Archived"
            ? " contacts"
            : tab === "Recent"
              ? " changes"
              : ""}{" "}
          to review.
        </p>
      )}
      {count > limit && (
        <button type="button" className="link" onClick={() => more(limit + 40)}>
          Show more
        </button>
      )}
    </>
  );
}
