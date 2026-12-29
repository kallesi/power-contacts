import { Picker, contacts } from "./Picker";
import {
  Circles,
  CirclePicker,
  circleIndex,
  retainCircles,
  circles,
  type Commit,
} from "./Circles";
import { SyncCenter } from "./SyncCenter";
import {
  differences as fieldChanges,
  lastReport,
  display,
  type Report,
} from "./reconciliation";
const centerTitle = "Sync & reconciliation";
import { DetailField } from "./DetailField";
import { parseWorker, workerUrl } from "./renewal";
import {
  difference,
  labels,
  changesFor,
  type GooglePerson,
} from "./googleContact";
import { ContactName } from "./ContactName";
import { profileUrl, linkedIn, whatsapp } from "./shortcuts";
import { updateApp } from "./update";
import { useEffect, useState, useRef, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  Users,
  Coffee,
  Handshake,
  ChartNoAxesCombined,
  MessagesSquare,
  ArrowDown,
  ArrowUp,
  SlidersHorizontal,
  PanelRight,
  CalendarDays,
  NotebookPen,
  Grip,
  Search,
  Plus,
  Settings,
  Bell,
  Clock3,
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Pencil,
  Copy,
  MessageCircle,
  Cloud,
  Lock,
  Link2,
  X,
  Check,
  Trash2,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Layers,
  CloudOff,
  LogOut,
  Download,
  BookUser,
} from "lucide-react";
import { sample, date } from "./sample";
import { change, rows, type DB, type Row, type Packet } from "./data";
import {
  reviewGoogle,
  writeGoogle,
  disconnect,
  loadGoogle,
  configured,
  online,
  currentAccount,
} from "./google";
import {
  packet,
  trustDevice,
  reopen,
  save,
  unlock,
  sync,
  forget,
  resumeGoogle,
  rememberGoogle,
} from "./vault";
import "./style.css";
import {
  Appearance,
  QuickEntry,
  ProfileForm,
  searchable,
  nextPrompt,
} from "./prompts";

import { NetworkHub, ContactPaths } from "./hub";
import { Calendar, Relationship } from "./network";
import { interaction, shift } from "./metrics";

import "./theme.css";
import "./hub.css";
const filters = ["All contacts", "Unassigned", "Reminders", "Reconnect"];
const icons = [Users, Layers, Bell, Clock3];
const colors = [
  "#7155b1",
  "#b0642c",
  "#128070",
  "#2763ae",
  "#a94a68",
  "#496486",
];
const fields = [
  "name",
  "role",
  "company",
  "phone",
  "email",
  "city",
  "circles",
  "LinkedIn",
];
const format = (s: string) =>
  new Date(s + "T12:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function Avatar({ r }: { r: Row }) {
  const c = colors[(r.name.charCodeAt(0) + r.name.length + 2) % 6];
  return (
    <div className="avatar" style={{ "--tint": c } as React.CSSProperties}>
      {r.name
        .split(/\s+/)
        .filter(Boolean)
        .map((s) => s[0])
        .slice(0, 2)
        .join("")}
    </div>
  );
}
function App({ stored, restored }: { stored?: Packet; restored?: DB }) {
  const [trusted, setTrusted] = useState(!!restored);
  const [demo, setDemo] = useState(!stored),
    [db, setDB] = useState<DB>(() => restored ?? (stored ? {} : sample())),
    [id, pick] = useState("0"),
    [detail, show] = useState(false),
    [page, setPage] = useState(""),
    [activeCircle, setActiveCircle] = useState(""),
    [day, pickDay] = useState(() => date()),
    [filter, filterBy] = useState(filters[0]),
    [q, search] = useState(""),
    [sort, order] = useState("name"),
    [desc, reverse] = useState(false),
    [criteria, refine] = useState<Row>({}),
    [collapsed, collapse] = useState(false),
    [syncStatus, setSyncStatus] = useState(""),
    [draftFields, setDraftFields] = useState<Row>({}),
    [updateStatus, status] = useState(""),
    [promptTab, promptStart] = useState(0),
    [modal, dialog] = useState(stored && !restored ? "Unlock" : ""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [toast, tell] = useState(""),
    [client, setClient] = useState(configured()),
    [tab, setTab] = useState("Overview"),
    [limit, more] = useState(80),
    [entry, setEntry] = useState<Row>({});
  const [review, preview] = useState<{
    before: GooglePerson;
    email: string;
  } | null>(null);
  const main = useRef<HTMLElement>(null);
  const touch = useRef<number | null>(null);
  const lastRefresh = useRef(0);
  const [latest, setLatest] = useState<Report>();
  const all = rows(db),
    people = all
      .filter((r) => r.kind === "person" && !r.archived)
      .map((r) => (r.localName ? { ...r, name: r.localName } : r))
      .sort((a, b) => a.name.localeCompare(b.name));
  const circleData = circleIndex(all);
  const { groups, tint: circleColor } = circleData;
  const live = new Set(people.map((p) => p.id));
  const today = date();
  const events = all
    .filter((r) => r.kind !== "person" && live.has(r.person))
    .sort((a, b) => b.date.localeCompare(a.date));
  const due = events.filter((r) => r.kind === "Reminder" && !r.done).reverse();
  const pending = new Set(due.map((e) => e.person));
  const last = new Map<string, string>();
  for (const e of events)
    if (interaction(e) && e.date <= today && !last.has(e.person))
      last.set(e.person, e.date);
  function reconnect(p: Row) {
    const d = last.get(p.id) || p.met;
    return !d || shift(d, Number(p.cadence || 90)) <= today;
  }
  const nextDue = new Map(
    due.map((e) => [e.person, e.date] as const).reverse(),
  );
  const byDate = filter === filters[2] ? nextDue : last;
  const differences = "Google differences";
  const hasDifferences = (p: Row) =>
    !p.missing && Object.keys(labels).some((key) => difference(p, key));
  const list = people.filter(
    (r) =>
      (filter === filters[0] ||
        (filter === differences && hasDifferences(r)) ||
        (filter === filters[1] && !circles(r).length) ||
        (filter === filters[2] && pending.has(r.id)) ||
        (filter === filters[3] && reconnect(r)) ||
        (filter.startsWith("● ") && circles(r).includes(filter.slice(2)))) &&
      Object.entries(criteria).every(([key, v]) => !v || r[key] === v) &&
      q
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((t) =>
          [...fields, ...searchable].some((f) =>
            r[f]?.toLowerCase().includes(t),
          ),
        ),
  );
  function value(r: Row) {
    return sort === "last"
      ? byDate.get(r.id) || ""
      : sort === "circles"
        ? circles(r)[0] || ""
        : r[sort] || "";
  }
  list.sort((a, b) => {
    const x = value(a),
      y = value(b);
    return !x && !y
      ? 0
      : !x
        ? 1
        : !y
          ? -1
          : x.localeCompare(y) * (desc ? -1 : 1);
  });
  function column(field: string, label: string) {
    return (
      <button
        className={"col-" + field}
        onClick={() => {
          reverse(
            field === sort ? !desc : field === "last" && filter !== filters[2],
          );
          order(field);
        }}
      >
        {label}
        {field === sort && (desc ? <ArrowDown /> : <ArrowUp />)}
      </button>
    );
  }
  const title = filter.replace(/^● /, "");
  const narrowed = Object.values(criteria).some(Boolean);
  const person = list.find((r) => r.id === id) || list[0];
  const historyRows = events.filter((e) => e.person === person?.id);
  const locked = modal === "Unlock";
  const inCenter = modal === centerTitle;
  const quickGoogle = modal === "Google account";
  const preferences = modal === "Settings" || quickGoogle;
  const linked = quickGoogle
    ? people.filter((p) => p.googleResource || p.id.startsWith("google-"))
    : [];

  const reviewItems = preferences || inCenter ? fieldChanges(all) : [];
  const conflicts = reviewItems.filter(
    ({ person, key }) => person["conflict_" + key],
  ).length;
  const duplicates = all.filter(
    (p) => p.kind === "candidate" && !p.missing,
  ).length;
  const missing = people.filter((p) => p.missing).length;
  const attention = conflicts + duplicates + missing;
  function popup(s: string, initial = 0) {
    promptStart(initial);
    if (busy && s) return;
    fail("");
    if (s) tell("");
    setSyncStatus("");
    setDraftFields({});
    dialog(s);
    setEntry({});
  }
  function select(s: string) {
    pick(s);
    setTab("Overview");
    main.current?.scrollTo(0, 0);
  }
  function view(s: string) {
    setPage("");
    filterBy(s);
    refine({});
    order(s === filters[2] ? "last" : "name");
    reverse(false);
    search("");
    select("");
    show(false);
    more(80);
    popup("");
  }
  function openPerson(s: string) {
    view(filters[0]);
    visit(s);
  }
  function route(name: string) {
    view(filters[0]);
    setPage(name);
  }
  function toggle(e: Row) {
    return edit(e.id, {
      done: e.done ? "" : "yes",
      completed: e.done ? "" : date(),
    });
  }
  function editEvent(e: Row) {
    popup(e.kind);
    setEntry(e);
  }
  function visit(s: string) {
    collapse(false);
    select(s);
    show(true);
    if (
      matchMedia(
        "(max-width:740px), (pointer:coarse) and (max-height:500px) and (max-width:960px)",
      ).matches &&
      !history.state?.detail
    )
      history.pushState({ detail: true }, "");
  }
  useEffect(() => {
    const back = () => show(false);
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  useEffect(() => {
    if (
      (!demo && client && localStorage.pcAccount) ||
      preferences ||
      inCenter ||
      modal === "Get started" ||
      modal === "Google setup"
    )
      loadGoogle();
  }, [modal]);
  useEffect(() => {
    const t = setTimeout(() => tell(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (busy || demo || modal || !online() || !localStorage.pcAccount) return;
    const run = () => {
      if (
        document.visibilityState !== "visible" ||
        !navigator.onLine ||
        !online() ||
        document.querySelector(".nameEditor")
      )
        return;
      const refresh = Date.now() - lastRefresh.current > 60000;
      if (refresh) lastRefresh.current = Date.now();
      void perform(refresh ? "refresh" : "auto");
    };
    const timer =
      !lastRefresh.current || (localStorage.pcDirty && !localStorage.pcFailure)
        ? setTimeout(run, !lastRefresh.current ? 1200 : 4000)
        : undefined;
    const interval = setInterval(run, 180000);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [db, modal, busy, demo]);
  async function perform(action: string, pass = "", changes?: DB) {
    if (busy) return;
    const settingsSync = (preferences || inCenter) && action === "connect";
    const automatic = action === "auto" || action === "refresh";
    if (settingsSync) setSyncStatus("Syncing Google…");
    wait(true);
    fail("");
    try {
      let next = changes || structuredClone(db);
      if (action === "unlock") {
        next = await unlock(pass, stored);
        await resumeGoogle();
      } else if (action === "local") {
        next = await unlock(pass);
        await save(next);
      } else if (action === "edit" || action === "resolve") {
        if (!demo) {
          await save(next);
          localStorage.pcDirty = "1";
          delete localStorage.pcFailure;
        }
      } else {
        const result = await sync(next, pass, action);
        next = result.db;
        if (result.report) {
          setLatest(result.report);
          lastRefresh.current = Date.now();
          const { added, updated, removed, duplicates } = result.report;
          if (
            automatic &&
            (added.length ||
              updated.length ||
              removed.length ||
              duplicates.length)
          )
            tell(
              "Google · " +
                added.length +
                " new · " +
                updated.length +
                " updated · " +
                removed.length +
                " missing · " +
                duplicates.length +
                " possible duplicates",
            );
        }
        delete localStorage.pcDirty;
        delete localStorage.pcFailure;
        if (settingsSync) setSyncStatus("Google synced");
        else if (!automatic || modal)
          tell(action === "auto" ? "Drive synced" : "Google synced");
      }
      if (pass && trusted) {
        try {
          await trustDevice(true);
        } catch {
          setTrusted(false);
          tell("Could not save device key. Passphrase required next time.");
        }
      }
      setDB(next);
      if (action !== "edit" && action !== "resolve" && demo) {
        setDemo(false);
        view(filters[0]);
        navigator.storage?.persist?.().catch(() => {});
      }
      if (!automatic && modal && !settingsSync && action !== "resolve")
        popup("");
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not save changes";
      if (automatic) {
        tell(message);
        localStorage.pcFailure = message;
        if (modal) fail(message);
      } else if (settingsSync) {
        setSyncStatus("");
        fail(message);
      } else if (modal) fail(message);
      else tell(message);
      return false;
    } finally {
      wait(false);
    }
  }
  async function edit(key: string, data: Row) {
    const next = structuredClone(db);
    if (data.circles !== undefined) retainCircles(next, all, circles(data));
    change(next, key, data);
    return perform("edit", "", next);
  }
  async function showGoogleReview(p: Row) {
    preview(null);
    popup("Save to Google");
    wait(true);
    try {
      preview(await reviewGoogle(p));
      await rememberGoogle();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to check Google Contacts.");
    } finally {
      wait(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      v = Object.fromEntries(form) as Row;
    for (const k of Object.keys(v))
      if (!k.startsWith("pass")) v[k] = v[k].trim();
    if (modal === "Save to Google") {
      if (!review || busy) return;
      wait(true);
      fail("");
      try {
        const saved = await writeGoogle(
          person,
          review.before,
          form.getAll("share").map(String),
        );
        const next = structuredClone(db);
        change(next, person.id, saved);
        setDB(next);
        preview(null);
        try {
          await save(next);
          localStorage.pcDirty = "1";
        } catch {
          throw Error(
            "Google saved the contact but local storage failed. Check Google before retrying.",
          );
        }
        popup("");
        tell("Saved to Google Contacts");
      } catch (e) {
        fail(e instanceof Error ? e.message : "Google update failed.");
      } finally {
        wait(false);
      }
      return;
    }
    if (modal === "Edit circles") {
      await edit(person.id, { circles: v.circles });
      return;
    }
    if (modal === "Relationship profile") {
      await edit(person.id, v);
      return;
    }
    if (modal === "Filters") {
      refine({ company: v.company, city: v.city });
      order(v.sort);
      reverse(v.direction === "descending");
      more(80);
      popup("");
      return;
    }
    if (preferences || inCenter || modal === "Lists") return;
    const action =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") || "";
    if (modal === "Google setup") {
      let worker;
      try {
        worker = parseWorker(v.worker);
      } catch {
        return fail("Enter the HTTPS address of your own workers.dev Worker.");
      }
      if (client !== v.client || worker !== workerUrl()) await disconnect();
      localStorage.pcWorker = worker;
      localStorage.pcClient = v.client;
      setClient(v.client);
      popup(demo ? "Get started" : "Settings");
      return;
    }
    if (locked || modal === "Get started") {
      if (v.pass.length < 12) return fail("Use at least 12 characters.");
      if (!locked && !["restore", "local", "create"].includes(action))
        return fail("Choose a storage option.");
      if (!locked && action !== "restore" && v.pass !== v.pass2)
        return fail("Passphrases must match.");
      return void perform(locked ? "unlock" : action, v.pass);
    }
    if (modal === "Edit contact" || modal === "New contact") {
      if (modal === "New contact" && !v.name) return fail("Enter a name.");
      if (v.LinkedIn) {
        const url = profileUrl(v.LinkedIn);
        if (!url)
          return fail(
            "Use a LinkedIn profile link such as linkedin.com/in/name.",
          );
        v.LinkedIn = url;
      }
      const key = modal === "New contact" ? crypto.randomUUID() : person.id;
      if (await edit(key, { ...v, kind: "person" })) {
        view(filters[0]);
        visit(key);
      }
    } else if (v.text) {
      const dataOwner = v.person ?? entry.person ?? person?.id;
      if (!live.has(dataOwner)) return fail("Choose a contact.");
      if (modal === "Reminder") v.promise = v.promise ? "yes" : "";
      if (
        await edit(entry.id || crypto.randomUUID(), {
          ...v,
          person: dataOwner,
          kind: v.kind || modal,
        })
      ) {
        if (page === "Calendar") pickDay(v.date);
      }
    } else fail("Enter some text.");
  }
  const account = demo || locked ? undefined : currentAccount();
  const authText = account ? "Signed in" : "Signed out";
  const [, tick] = useState(0);
  const expiry = account && !account.renews ? account.expires : 0;
  useEffect(() => {
    if (!expiry) return;
    const timer = setTimeout(
      () => tick((x) => x + 1),
      Math.max(0, expiry - Date.now() + 1),
    );
    return () => clearTimeout(timer);
  }, [expiry]);
  const settings = (
    <button
      className="settingsTab"
      aria-label={demo ? "Settings" : "Settings · Google " + authText}
      title="Settings"
      onClick={() => popup("Settings")}
    >
      <Settings />
      {!demo && <i aria-hidden className={account ? "connected" : ""} />}
      Settings
    </button>
  );
  function nav(i: number) {
    const Icon = icons[i];
    return (
      <button
        key={i}
        title={filters[i]}
        className={!page && filters[i] === filter ? "on" : ""}
        onClick={() => view(filters[i])}
      >
        <Icon />
        {i === 0 ? (
          <>
            <span className="desk">All contacts</span>
            <span className="mobile">Contacts</span>
          </>
        ) : (
          filters[i]
        )}
        {i === 2 && !!due.length && (
          <small className="count desk">{due.length}</small>
        )}
      </button>
    );
  }
  const pages = ["Network", "Calendar"].map((name, i) => (
    <button
      key={name}
      title={name}
      className={page === name ? "on" : ""}
      onClick={() => route(name)}
    >
      {i ? <CalendarDays /> : <ChartNoAxesCombined />}
      {name}
    </button>
  ));
  const start = (
    <button className="primary" onClick={() => popup("Get started")}>
      Get started
      <ChevronRight />
    </button>
  );
  const circleButtons = groups.map((c) => (
    <button
      type="button"
      key={c}
      className={filter === "● " + c ? "on" : ""}
      onClick={() => view("● " + c)}
    >
      <i style={{ background: circleColor(c) }} />
      {c}
    </button>
  ));
  const trustOption = (
    <div>
      <label className="promise">
        <input
          type="checkbox"
          checked={trusted}
          onChange={async (e) => {
            const enabled = e.currentTarget.checked;
            if (!demo && !locked) {
              try {
                await trustDevice(enabled);
              } catch {
                return fail("Unable to change device access.");
              }
            }
            setTrusted(enabled);
          }}
        />
        Keep me unlocked on this device
      </label>
      <small>
        Anyone using this browser can open your vault. Only enable on a private
        device.
      </small>
    </div>
  );
  const signOut = !!account && (
    <button
      type="button"
      onClick={async () => {
        wait(true);
        fail("");
        try {
          await disconnect();
          setSyncStatus("");
          delete localStorage.pcFailure;
          tell("Google signed out on this device. Your vault is unchanged.");
        } catch {
          fail("Could not clear the saved Google session.");
        } finally {
          wait(false);
        }
      }}
    >
      <LogOut /> Sign out
    </button>
  );
  const setup = (
    <button
      type="button"
      className="link"
      onClick={() => popup("Google setup")}
    >
      {client ? "Google connection settings" : "Set up Google OAuth"}
    </button>
  );
  const commit: Commit = async (update) => {
    const next = structuredClone(db);
    update(next);
    return perform("resolve", "", next);
  };
  const networkProps = {
    openCircle: (name: string) => {
      setActiveCircle(name);
      route("Circles");
    },
    circleColor,
    commit,
    all,
    busy,
    save: edit,
    openEntry: editEvent,
    notify: tell,
    events,
    people,
    visit: openPerson,
    add: () => popup("New contact"),
  };
  const r = person;
  function fieldNotice(field: string, value?: string, withLabel = false) {
    if (!r) return null;
    const diff = difference(r, field, value);
    if (!diff) return null;
    return (
      <span
        className={"fieldDiff" + (diff.conflict ? " conflict" : "")}
        data-field={field}
      >
        <b>
          {withLabel ? labels[field as keyof typeof labels] + " · " : ""}
          {diff.conflict
            ? "Both changed"
            : (value ?? r[field])
              ? "Edited locally"
              : "Cleared locally"}
        </b>
        <span>Last Google value · {diff.google || "Empty"}</span>
      </span>
    );
  }
  const profile = r ? linkedIn(r, historyRows) : "";
  const chat = r
    ? whatsapp(r.phone) ||
      (r.phone === r.importedPhone ? whatsapp(r.canonicalPhone) : "")
    : "";
  async function rename(value: string) {
    const key = person.id;
    pick(key);
    const saved = await edit(
      key,
      key.startsWith("google-") || person.googleResource
        ? { localName: value === person.google_name ? "" : value }
        : { name: value },
    );
    if (saved) {
      if (q) search("");
      tell("Name updated");
    }
    return saved;
  }

  const reminder = due.find((e) => e.person === r?.id);
  async function saveDetail(field: string, value: string) {
    const key = r.id;
    pick(key);
    if (!(await edit(key, { [field]: value }))) return false;
    if (q) search("");
    if (field === "city" && criteria.city) refine({ ...criteria, city: "" });
    tell(
      r.googleResource || key.startsWith("google-")
        ? "Saved locally · Use Save to Google to share"
        : "Contact updated",
    );
    return true;
  }
  const isContact = modal === "New contact" || modal === "Edit contact";
  const log = (e: Row) => {
    const label = e.done ? "Completed" : e.promise ? "Promise" : e.kind;
    const icons: Record<string, typeof Phone> = {
      Completed: Check,
      Promise: Handshake,
      Reminder: Bell,
      Call: Phone,
      Message: MessageCircle,
      Meeting: Users,
      Coffee,
      Note: NotebookPen,
    };
    const Icon = icons[label] || Clock3;
    return (
      <article key={e.id} className="logRow">
        <button className="log" onClick={() => editEvent(e)}>
          <span className="logIcon" data-kind={label}>
            <Icon />
          </span>
          <span className="logBody">
            <span className="logMeta">
              <strong>{e.promise ? "Promise" : e.kind}</strong>
              <time dateTime={e.date}>{format(e.date)}</time>
            </span>
            <span className="logText">{e.text}</span>
            {e.done && (
              <small>
                Completed{e.completed ? " · " + format(e.completed) : ""}
              </small>
            )}
          </span>
        </button>
        {e.kind === "Reminder" && (
          <button
            className="logToggle"
            title={e.done ? "Reopen" : "Complete"}
            onClick={() => toggle(e)}
          >
            {e.done ? <RefreshCw /> : <Check />}
          </button>
        )}
      </article>
    );
  };
  return (
    <div
      className={
        "app " +
        (detail && r ? "opened " : "") +
        (page ? "wide report" : collapsed ? "wide" : "")
      }
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (!locked && !busy) popup("");
          if (!modal) show(false);
        }
      }}
    >
      <div className="top" inert={!!modal}>
        <h2>
          <img className="brand" src="./mark.svg" alt="" />
          Power Contacts
        </h2>
        <div className="search">
          <Search />
          <input
            placeholder="Search contacts"
            value={q}
            onChange={(e) => {
              if (page) view(filters[0]);
              search(e.target.value);
              more(80);
            }}
          />
          {q && (
            <button title="Clear" onClick={() => search("")}>
              <X />
            </button>
          )}
        </div>

        <div className="account">
          {demo ? (
            <>
              <span>Demo workspace</span>
              {start}
            </>
          ) : (
            <button
              className="googleTrigger"
              title="Google account"
              aria-haspopup="dialog"
              onClick={() => popup("Google account")}
            >
              {account ? <Cloud /> : <CloudOff />}
              Google · {authText}
              <ChevronDown />
            </button>
          )}
          {settings}
        </div>
      </div>
      <nav inert={!!modal}>
        <button
          className="launcher"
          title="Contact lists"
          onClick={() => popup("Lists")}
        >
          <Grip />
        </button>
        {nav(0)}
        {pages}
        {[2, 3].map(nav)}
        <button
          className={page === "Circles" || filter.startsWith("● ") ? "on" : ""}
          onClick={() => route("Circles")}
        >
          <Layers />
          Circles
        </button>
      </nav>
      <section inert={!!modal} className="directory">
        {page === "Circles" ? (
          <Circles
            {...circleData}
            notify={tell}
            newContact={(circle, name) => {
              popup("New contact");
              setEntry({ circle, name });
            }}
            selected={activeCircle}
            onSelect={setActiveCircle}
            paths={(anchor, openCircle) => (
              <ContactPaths
                {...networkProps}
                anchor={anchor}
                openCircle={openCircle}
              />
            )}
            all={all}
            people={people}
            last={last}
            due={reconnect}
            view={view}
            visit={openPerson}
            busy={busy}
            commit={commit}
          />
        ) : page === "Calendar" ? (
          <Calendar
            day={day}
            pick={pickDay}
            edit={editEvent}
            finish={toggle}
            people={people}
            events={events}
            visit={openPerson}
          />
        ) : page === "Network" ? (
          <NetworkHub {...networkProps} />
        ) : (
          <>
            <header>
              <BookUser className="objectIcon desk" />
              <h1>
                {demo && filter === filters[0] ? (
                  <>
                    <span className="mobile">Demo</span>
                    <span className="desk">{title}</span>
                  </>
                ) : (
                  title
                )}
                <small>{list.length}</small>
              </h1>
              {demo && filter === filters[0] && (
                <button
                  className="mobile link startDemo"
                  onClick={() => popup("Get started")}
                >
                  Get started
                </button>
              )}
              <button
                className={"outline " + (narrowed ? "on" : "")}
                title="Filters"
                onClick={() => popup("Filters")}
              >
                <SlidersHorizontal />
                <span className="desk">Filters{narrowed ? " •" : ""}</span>
              </button>
              <button
                className="primary"
                title="New contact"
                onClick={() => popup("New contact")}
              >
                <Plus />
                New<span className="desk"> contact</span>
              </button>
              <button
                className="desk outline"
                title={collapsed ? "Show details" : "Hide details"}
                onClick={() => collapse(!collapsed)}
              >
                <PanelRight />
              </button>
            </header>
            <div className="mobile tools">
              <div className="search">
                <Search />
                <input
                  placeholder="Search contacts"
                  value={q}
                  onChange={(e) => {
                    if (page) view(filters[0]);
                    search(e.target.value);
                    more(80);
                  }}
                />
                {q && (
                  <button title="Clear" onClick={() => search("")}>
                    <X />
                  </button>
                )}
              </div>
            </div>
            {filter === filters[3] && (
              <p>Check-in due or no recorded conversation</p>
            )}
            <div className="scroll" key={filter + q + sort + desc}>
              <div className="thead desk">
                {column("name", "Name")}
                {column("company", "Company")}
                {column("circles", "Circle")}
                {column(
                  "last",
                  filter === filters[2] ? "Due date" : "Last contact",
                )}
              </div>
              {list.slice(0, limit).map((p) => {
                const when = byDate.get(p.id);
                const group = circles(p)[0];
                const tint = circleColor(group);
                return (
                  <div
                    key={p.id}
                    className={
                      "line " + (!collapsed && p.id === r?.id ? "selected" : "")
                    }
                  >
                    <button className="person" onClick={() => visit(p.id)}>
                      <div className="who">
                        <Avatar r={p} />
                        <div>
                          <b>{p.name}</b>
                          <small className="desk">
                            {p.role || p.email || p.phone}
                          </small>
                          <small className="mobile">
                            {filter === filters[2] && when
                              ? format(when)
                              : [p.role, p.company]
                                  .filter(Boolean)
                                  .join(" · ") ||
                                p.email ||
                                p.phone}
                          </small>
                        </div>
                      </div>
                      <span className="col-company">{p.company || "—"}</span>
                      <span className="col-circles">
                        {group ? (
                          <em style={{ "--tint": tint } as React.CSSProperties}>
                            {group}
                          </em>
                        ) : (
                          "—"
                        )}
                        {circles(p).length > 1
                          ? " +" + (circles(p).length - 1)
                          : ""}
                      </span>
                      <span className="col-last">
                        {when ? format(when) : "—"}
                      </span>
                    </button>
                  </div>
                );
              })}
              {list.length > limit && (
                <button onClick={() => more(limit + 80)}>Show more</button>
              )}
              {!list.length && (
                <div className="empty">
                  <BookUser />
                  <b>{q ? "No matches" : "No contacts here"}</b>
                  <button
                    className="link"
                    onClick={() =>
                      people.length ? view(filters[0]) : popup("New contact")
                    }
                  >
                    {people.length ? "View all contacts" : "Add a contact"}
                  </button>
                  {!demo && (
                    <button
                      className="link"
                      onClick={() => popup("Google account")}
                    >
                      {account ? "Google account" : "Connect Google"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
        <div className="mobile bar">
          {nav(0)}
          {pages}
          <button
            className={page === "Circles" ? "on" : ""}
            onClick={() => route("Circles")}
          >
            <Layers />
            Circles
          </button>
          {settings}
        </div>
      </section>
      <main
        inert={!!modal}
        ref={main}
        onTouchStart={(e) => {
          touch.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (
            detail &&
            touch.current !== null &&
            touch.current < 55 &&
            e.changedTouches[0].clientX - touch.current > 85
          ) {
            if (history.state?.detail) history.back();
            else show(false);
          }
          touch.current = null;
        }}
      >
        {r ? (
          <div key={r.id} className="profile">
            <div className="cover">
              <button
                className="mobile"
                title="Back"
                onClick={() =>
                  history.state?.detail ? history.back() : show(false)
                }
              >
                <ArrowLeft />
              </button>
              <strong>Contact record</strong>
              <button
                className="desk"
                title="Log interaction"
                onClick={() => popup("Interaction")}
              >
                <Plus />
                Log interaction
              </button>

              <button onClick={() => popup("Edit contact")}>
                <Pencil />
                Edit
              </button>
            </div>
            <div className="identity">
              <Avatar r={r} />
              <div className="summary">
                <ContactName
                  key={r.id}
                  name={r.name}
                  save={rename}
                  busy={busy}
                />
                {fieldNotice("name", undefined, true)}
                <p>{[r.role, r.company].filter(Boolean).join(" at ")}</p>
                {fieldNotice("role", undefined, true)}
                {fieldNotice("company", undefined, true)}
                <div className="chips">
                  {r.personalRole && (
                    <button onClick={() => popup("Relationship profile", 1)}>
                      {r.personalRole}
                    </button>
                  )}
                  {circles(r).map((c) => (
                    <button key={c} onClick={() => view("● " + c)}>
                      <i style={{ background: circleColor(c) }} />
                      {c}
                    </button>
                  ))}
                  <button
                    className="addCircle"
                    onClick={() => popup("Edit circles")}
                  >
                    <Plus />
                    Circle
                  </button>
                </div>
              </div>
              <div className="actions">
                {r.phone && (
                  <a href={"tel:" + r.phone}>
                    <Phone />
                    Call
                  </a>
                )}
                {r.phone && (
                  <a href={"sms:" + r.phone}>
                    <MessageCircle />
                    Message
                  </a>
                )}
                {chat && (
                  <a
                    href={chat}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="whatsapp"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M4.6 17.2A9.5 9.5 0 1 1 8 20.3L2 22z" />
                      <path
                        fill="currentColor"
                        stroke="none"
                        d="M8.2 6.7q.7-.5 1.2.2l1.2 2.7q.2.5-.9 1.5 1 2.2 3.5 3.2l1.2-1.3q.3-.3.8 0l2.2 1.1q.6.3.2 1.4c-.5 1.7-2.6 2-4.1 1.3-3.1-1.1-5.8-3.8-6.5-6.6q-.6-2 1.2-3.5"
                      />
                    </svg>
                    WhatsApp
                  </a>
                )}
                {profile && (
                  <a
                    className="linkedin"
                    href={profile}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      stroke="none"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M4 2h16q2 0 2 2v16q0 2-2 2H4q-2 0-2-2V4q0-2 2-2ZM5 9.5h3V19H5zm1.5-4.6a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4ZM10 9.5h2.9v1.3c.7-1 1.6-1.6 3.1-1.6 2.5 0 3.4 1.6 3.4 4.3V19h-3v-5q0-2.1-1.6-2.1-1.8 0-1.8 2.3V19h-3z"
                      />
                    </svg>
                    LinkedIn
                  </a>
                )}
                {r.email && (
                  <a href={"mailto:" + r.email}>
                    <Mail />
                    Email
                  </a>
                )}
                <button onClick={() => popup("Reminder")}>
                  <Bell />
                  Remind
                </button>
              </div>
            </div>
            <div className="tabs">
              {["Overview", "Relationship", "Paths", "Activity", "Notes"].map(
                (t) => (
                  <button
                    key={t}
                    className={t === tab ? "active" : ""}
                    onClick={() => setTab(t)}
                  >
                    {t}
                  </button>
                ),
              )}
            </div>
            <div className="cards">
              {tab === "Paths" && <ContactPaths {...networkProps} anchor={r} />}
              {tab === "Relationship" && (
                <Relationship
                  r={r}
                  people={people}
                  events={historyRows}
                  visit={openPerson}
                  edit={() => popup("Relationship profile")}
                />
              )}
              {tab === "Overview" && (
                <>
                  <h3>
                    <BookUser />
                    Contact details
                    {!demo && client && localStorage.pcAccount && (
                      <button
                        className="link"
                        disabled={busy}
                        onClick={() => showGoogleReview(r)}
                      >
                        <Cloud />
                        {r.missing ? "Recreate on Google" : "Save to Google"}
                      </button>
                    )}
                  </h3>
                  <section>
                    {r.missing && (
                      <button
                        className="link"
                        onClick={() => popup(centerTitle)}
                      >
                        Missing from Google · Review options
                      </button>
                    )}
                    {(
                      [
                        [Phone, "Phone", "phone", "tel"],
                        [Mail, "Email", "email", "email"],
                        [MapPin, "Location", "city", "text"],
                      ] as const
                    ).map(([Icon, label, field, type]) => (
                      <DetailField
                        key={r.id + ":" + field}
                        icon={Icon}
                        label={label}
                        type={type}
                        value={r[field]}
                        notice={fieldNotice(field)}
                        busy={busy}
                        tell={tell}
                        save={(value) => saveDetail(field, value)}
                      />
                    ))}
                    {profile && (
                      <div className="info">
                        <Link2 />
                        <div>
                          <small>LinkedIn</small>
                          <a href={profile} target="_blank" rel="noreferrer">
                            View profile
                          </a>
                        </div>
                        <button
                          title="Copy LinkedIn"
                          onClick={() =>
                            navigator.clipboard.writeText(profile).then(
                              () => tell("Copied"),
                              () => tell("Clipboard unavailable"),
                            )
                          }
                        >
                          <Copy />
                        </button>
                      </div>
                    )}
                    <button
                      className="link"
                      onClick={() => popup("Edit contact")}
                    >
                      <Pencil />
                      Edit all details
                    </button>
                  </section>
                  {reminder && (
                    <>
                      <h3>
                        <CalendarDays />
                        Next reminder
                      </h3>
                      <section>{log(reminder)}</section>
                    </>
                  )}
                </>
              )}
              {tab === "Overview" && (
                <>
                  <h3>
                    <MessagesSquare />
                    Next conversation
                    <button
                      className="link"
                      onClick={() => popup("Relationship profile", 2)}
                    >
                      {nextPrompt(r) ? "Edit" : "Add context"}
                    </button>
                  </h3>
                  <section className="bio">
                    {nextPrompt(r) ||
                      "What would you like to ask about next time?"}
                  </section>
                </>
              )}
              {(tab === "Overview" || tab === "Notes") && (
                <>
                  <h3>
                    <NotebookPen />
                    Notes
                    <button className="link" onClick={() => popup("Note")}>
                      <Plus />
                      Add note
                    </button>
                  </h3>
                  <section>
                    {historyRows.filter((e) => e.kind === "Note").map(log)}
                    {!historyRows.some((e) => e.kind === "Note") && (
                      <p>No notes yet</p>
                    )}
                  </section>
                </>
              )}
              {tab === "Activity" && (
                <>
                  <h3>
                    <Clock3 />
                    Activity
                    <button
                      className="link"
                      onClick={() => popup("Interaction")}
                    >
                      <Plus />
                      Log interaction
                    </button>
                  </h3>
                  <section className="timeline">
                    {historyRows.filter((e) => e.kind !== "Note").map(log)}
                    {!historyRows.some((e) => e.kind !== "Note") && (
                      <p>No activity yet</p>
                    )}
                  </section>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="empty">
            <Users />
            Select a contact to see their details.
          </div>
        )}
      </main>
      {modal && (
        <div
          className={quickGoogle ? "shade accountShade" : "shade"}
          onClick={(e) => {
            if (e.target === e.currentTarget && !locked && !busy) popup("");
          }}
        >
          <form
            aria-busy={busy}
            className={
              modal === "Relationship profile"
                ? "profileForm"
                : inCenter
                  ? "syncCenter"
                  : preferences
                    ? "preferences"
                    : ""
            }
            key={modal}
            onSubmit={submit}
            role="dialog"
            aria-label={modal}
          >
            <header>
              <h2>{locked ? "Unlock Power Contacts" : modal}</h2>
              {!locked && (
                <button
                  type="button"
                  disabled={busy}
                  title="Close"
                  onClick={() => popup("")}
                >
                  <X />
                </button>
              )}
            </header>
            {modal === "Relationship profile" ? (
              <>
                {demo && (
                  <p className="demoHint">
                    Demo only · Changes disappear on reload.
                  </p>
                )}
                <ProfileForm
                  circleData={circleData}
                  initial={promptTab}
                  people={people}
                  r={r}
                />
              </>
            ) : (
              <fieldset disabled={busy}>
                {demo &&
                  ![
                    "Settings",
                    "Google setup",
                    "Get started",
                    "Lists",
                    "Filters",
                  ].includes(modal) && (
                    <p>Demo only · Changes disappear on reload.</p>
                  )}
                {inCenter ? (
                  <SyncCenter
                    key={localStorage.pcContactsChecked}
                    people={all}
                    items={reviewItems}
                    report={lastReport(db)}
                    connected={!!account}
                    message={syncStatus}
                    sync={() => perform("connect")}
                    visit={openPerson}
                    recreate={(p) => {
                      openPerson(p.id);
                      void showGoogleReview({ ...p, name: display(p) });
                    }}
                    commit={commit}
                  />
                ) : modal === "Save to Google" ? (
                  review && (
                    <>
                      <p>
                        {review.before.resourceName
                          ? "Update the linked contact"
                          : "Create a new Google contact"}{" "}
                        in {review.email}.
                      </p>
                      {changesFor(r, review.before).map((d) => (
                        <label key={d.key} className="shareField">
                          <input
                            type="checkbox"
                            name="share"
                            defaultChecked={!d.conflict && !d.removal}
                            value={d.key}
                            onClick={(e) => {
                              if (
                                !review.before.resourceName &&
                                d.key === "name"
                              )
                                e.preventDefault();
                            }}
                          />
                          <span>
                            <b>
                              {d.label}
                              {d.conflict
                                ? " · Google changed · Review before sending"
                                : ""}
                            </b>
                            {d.before && <small>Google · {d.before}</small>}
                            {d.removal ? (
                              <strong className="danger">
                                Remove from Google Contacts
                              </strong>
                            ) : (
                              d.value
                            )}
                          </span>
                        </label>
                      ))}
                      {changesFor(r, review.before).length ? (
                        <>
                          <p>
                            Only checked changes will be applied. Notes,
                            activity and relationship data stay private.
                          </p>
                          <button className="primary">
                            {review.before.resourceName
                              ? "Update Google contact"
                              : "Create Google contact"}
                          </button>
                        </>
                      ) : (
                        <p>
                          {hasDifferences(r)
                            ? "Google already matches these edits. Use Sync now to refresh the last saved values."
                            : "No changes to send."}
                        </p>
                      )}
                    </>
                  )
                ) : modal === "Filters" ? (
                  <>
                    {["company", "city"].map((key) => (
                      <label key={key}>
                        {key}
                        <Picker
                          label={key}
                          name={key}
                          defaultValue={criteria[key] || ""}
                          search
                          options={[
                            { label: "All", value: "" },
                            ...Array.from(
                              new Set(
                                people.map((p) => p[key]).filter(Boolean),
                              ),
                            ).sort(),
                          ]}
                        />
                      </label>
                    ))}
                    <label>
                      Sort by
                      <Picker
                        label="Sort by"
                        name="sort"
                        defaultValue={sort}
                        options={[
                          { value: "name", label: "Name" },
                          { value: "company", label: "Company" },
                          { value: "circles", label: "Circle" },
                          {
                            value: "last",
                            label:
                              filter === filters[2]
                                ? "Due date"
                                : "Last contact",
                          },
                        ]}
                      />
                    </label>
                    <label>
                      Direction
                      <Picker
                        label="Direction"
                        name="direction"
                        defaultValue={desc ? "descending" : "ascending"}
                        options={[
                          { value: "ascending", label: "Ascending" },
                          { value: "descending", label: "Descending" },
                        ]}
                      />
                    </label>
                    <button className="primary">Apply filters</button>
                    <button type="button" onClick={() => view(filter)}>
                      Reset filters
                    </button>
                  </>
                ) : preferences ? (
                  <>
                    <div className="googleBox">
                      <div className="connectionTitle" role="status">
                        {account ? <Cloud /> : <CloudOff />}
                        {!demo && !quickGoogle ? (
                          <button
                            type="button"
                            className="googleJump"
                            onClick={() => popup("Google account")}
                          >
                            Google
                            <ChevronRight />
                          </button>
                        ) : (
                          <strong>
                            {demo ? "Demo workspace" : "Contacts & Drive"}
                          </strong>
                        )}
                        {!demo && (
                          <span
                            className={
                              "authBadge " + (account ? "connected" : "")
                            }
                          >
                            <i />
                            {authText}
                          </span>
                        )}
                      </div>
                      {demo ? (
                        <p>Demo edits disappear on reload.</p>
                      ) : (
                        <>
                          {account ? (
                            <>
                              <strong className="userEmail">
                                {account.email}
                              </strong>
                              <p>
                                {account.renews
                                  ? "Automatic renewal enabled"
                                  : "Sign in again when access expires"}
                              </p>
                            </>
                          ) : (
                            <p>
                              {localStorage.pcAccount
                                ? "Sign in again to sync Contacts and Drive."
                                : "Saved on this device. Connect to sync Contacts and Drive."}
                            </p>
                          )}
                          {localStorage.pcSynced && (
                            <p>
                              Last sync ·{" "}
                              {new Date(localStorage.pcSynced).toLocaleString(
                                undefined,
                                { dateStyle: "medium", timeStyle: "short" },
                              )}
                            </p>
                          )}
                          {localStorage.pcDirty && localStorage.pcAccount && (
                            <p>Vault changes waiting for Drive sync</p>
                          )}
                          {syncStatus && <p role="status">{syncStatus}</p>}
                          {latest && (
                            <p>
                              {latest.added.length} new ·{" "}
                              {latest.updated.length} updated · {conflicts}{" "}
                              conflicts · {duplicates} possible duplicates ·{" "}
                              {missing} missing
                            </p>
                          )}
                          {error && (
                            <p className="danger" role="alert">
                              {error}
                            </p>
                          )}
                          {!error && !syncStatus && localStorage.pcFailure && (
                            <p className="danger">{localStorage.pcFailure}</p>
                          )}
                        </>
                      )}
                      <div className="connectionActions">
                        {demo ? (
                          <button
                            className="primary"
                            type="button"
                            onClick={() => popup("Get started")}
                          >
                            Get started
                          </button>
                        ) : client ? (
                          <button
                            className="primary"
                            type="button"
                            onClick={() => perform("connect")}
                          >
                            {account ? <RefreshCw /> : <Cloud />}
                            {account ? "Sync now" : "Sign in with Google"}
                          </button>
                        ) : null}
                        {account && signOut}
                      </div>
                      {!demo && localStorage.pcAccount && (
                        <button
                          className="reviewChanges"
                          type="button"
                          onClick={() => popup(centerTitle)}
                        >
                          <RefreshCw />
                          Review changes{attention > 0 && <b>{attention}</b>}
                          <ChevronRight />
                        </button>
                      )}
                      {setup}
                    </div>
                    {quickGoogle ? (
                      <div className="syncSummary">
                        <div>
                          <Users />
                          Linked contacts <b>{linked.length}</b>
                        </div>
                        <button
                          type="button"
                          onClick={() => view(differences)}
                          disabled={!linked.some(hasDifferences)}
                        >
                          <Pencil />
                          Google differences{" "}
                          <b>{linked.filter(hasDifferences).length}</b>
                          <ChevronRight />
                        </button>
                        <p>
                          Compared with your last Google sync. To send changes,
                          open a contact and choose Save to Google.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="prefGroup">
                          <Appearance />
                        </div>
                        {!demo && (
                          <div className="prefGroup">
                            <h3>Vault &amp; security</h3>
                            {trustOption}
                            <div className="prefActions">
                              {" "}
                              <button
                                type="button"
                                onClick={async () => {
                                  const a = document.createElement("a");
                                  a.href = URL.createObjectURL(
                                    new Blob([JSON.stringify(await packet())]),
                                  );
                                  a.download =
                                    "power-contacts-" + date() + ".json";
                                  a.click();
                                  setTimeout(
                                    () => URL.revokeObjectURL(a.href),
                                    5000,
                                  );
                                }}
                              >
                                <Download />
                                Encrypted backup
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await trustDevice(false);
                                    location.reload();
                                  } catch {
                                    fail(
                                      "Could not clear the device key. Vault is still unlocked.",
                                    );
                                  }
                                }}
                              >
                                <Lock />
                                Lock vault
                              </button>
                            </div>
                          </div>
                        )}
                        <div className="prefGroup">
                          <h3>Application</h3>
                          <div className="prefActions">
                            {" "}
                            <button
                              className="outline"
                              type="button"
                              onClick={async () => {
                                wait(true);
                                status("Checking GitHub Pages…");
                                try {
                                  status(await updateApp());
                                } catch {
                                  status(
                                    "Couldn’t update. Check your connection and retry.",
                                  );
                                } finally {
                                  wait(false);
                                }
                              }}
                            >
                              <RefreshCw />
                              Update app
                            </button>
                          </div>
                          {updateStatus && <p role="status">{updateStatus}</p>}
                          <details>
                            <summary>Install this app</summary>
                            <p>
                              On iPhone, use Safari’s Share → Add to Home
                              Screen. In Chrome, choose Install from the browser
                              menu.
                            </p>
                          </details>
                          {!demo && (
                            <details>
                              <summary>Remove local data</summary>
                              <p>
                                Removes the vault from this device only. Back up
                                unsynced changes first.
                              </p>{" "}
                              <button
                                type="button"
                                className="danger"
                                onClick={async () => {
                                  if (
                                    confirm(
                                      "Remove the encrypted vault from this device? Unsynced changes will be lost. Save a backup first. Google Drive is unaffected.",
                                    ) &&
                                    prompt("Type REMOVE to confirm") ===
                                      "REMOVE"
                                  )
                                    await forget();
                                }}
                              >
                                Remove from this device
                              </button>
                            </details>
                          )}
                        </div>
                      </>
                    )}
                  </>
                ) : modal === "Lists" ? (
                  <>
                    <button type="button" onClick={() => view(filters[1])}>
                      <Layers />
                      Unassigned
                    </button>
                    <button type="button" onClick={() => view(filters[2])}>
                      <Bell />
                      Reminders
                    </button>
                    <h3>Circles</h3>
                    {circleButtons}
                    {!groups.length && (
                      <p>Add a circle when editing a contact.</p>
                    )}
                    <button type="button" onClick={() => view(filters[3])}>
                      <Clock3 />
                      Reconnect
                    </button>
                  </>
                ) : modal === "Google setup" ? (
                  <>
                    <p>
                      In{" "}
                      <a
                        href="https://console.cloud.google.com/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Google Cloud Console
                      </a>
                      , create a project and enable the Drive API and People
                      API.
                    </p>
                    <p>
                      In Google Auth Platform, configure the consent screen. If
                      you’re in Testing, add yourself as a test user.
                    </p>
                    <details className="verificationHelp">
                      <summary>
                        Seeing “Your app requires verification”?
                      </summary>
                      <p>
                        Google treats Contacts read/write access as sensitive.
                        The warning can appear even in production. If you’re the
                        only user, you may qualify for Google’s{" "}
                        <a
                          href="https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification#personal-use"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          personal-use exception
                        </a>
                        .
                      </p>
                      <p>
                        Check{" "}
                        <a
                          href="https://console.cloud.google.com/auth/audience"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Audience → Publishing status
                        </a>
                        . If it says <strong>In production</strong>, you’re
                        already published.
                      </p>
                      <p>
                        In <strong>Testing</strong>, external apps with Contacts
                        access get refresh tokens that expire after seven days.
                        For longer Cloudflare Worker sessions, choose{" "}
                        <strong>Publish app</strong> when ready, then reconnect
                        Google.
                      </p>
                    </details>
                    <p>
                      Create a Web application client with this authorized
                      JavaScript origin.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        navigator.clipboard
                          .writeText(location.origin)
                          .then(() => tell("Copied"))
                      }
                    >
                      {location.origin}
                      <Copy />
                    </button>
                    <label>
                      Public client ID
                      <input
                        name="client"
                        required
                        defaultValue={client}
                        pattern="[0-9]+[a-zA-Z0-9\-]*\.apps\.googleusercontent\.com"
                        placeholder="…apps.googleusercontent.com"
                      />
                    </label>
                    <p>
                      Use the same client on each device. Never enter a client
                      secret.
                    </p>
                    <label>
                      Cloudflare Worker URL (optional)
                      <input
                        name="worker"
                        type="url"
                        defaultValue={workerUrl()}
                        placeholder="https://power-contacts-auth.…workers.dev"
                      />
                    </label>
                    <p>
                      Use only a Worker you control. It receives authorization
                      codes and can access Google Contacts and Drive app
                      storage. Leave blank for short sessions.{" "}
                      <a
                        target="_blank"
                        rel="noopener noreferrer"
                        href="https://github.com/kallesi/power-contacts/blob/main/worker/README.md"
                      >
                        Set up automatic renewal
                      </a>
                    </p>
                    <button className="primary">Save client ID</button>
                    {signOut}
                  </>
                ) : locked || modal === "Get started" ? (
                  <>
                    <p>
                      {locked
                        ? "Enter your vault passphrase to access this device."
                        : "Create a private vault or open one from Drive. Sample data stays behind. Keep your passphrase safe. It cannot be recovered."}
                    </p>
                    <label>
                      Vault passphrase
                      <input
                        type="password"
                        autoComplete={
                          locked ? "current-password" : "new-password"
                        }
                        name="pass"
                        minLength={12}
                        required
                        placeholder="At least 12 characters"
                      />
                    </label>
                    {!locked && (
                      <label>
                        Confirm for new vault
                        <input
                          type="password"
                          autoComplete="new-password"
                          name="pass2"
                          placeholder="Repeat passphrase"
                        />
                      </label>
                    )}
                    {trustOption}
                    {locked ? (
                      <button className="primary">Unlock</button>
                    ) : (
                      <>
                        {client ? (
                          <>
                            <p>
                              Connect once for Google Contacts and encrypted
                              Drive storage. Your contacts will be imported
                              automatically.
                            </p>
                            <button value="create" className="primary">
                              <Cloud />
                              Continue with Google
                            </button>
                            <button value="restore">
                              Open existing Drive vault
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="primary"
                            onClick={() => popup("Google setup")}
                          >
                            <Cloud />
                            Set up Google sync
                          </button>
                        )}
                        <button value="local">
                          <Lock />
                          Start on this device
                        </button>
                        {client && setup}
                        <label>
                          Restore an encrypted backup
                          <input
                            type="file"
                            accept=".json"
                            onChange={async (e) => {
                              const file = e.target.files?.[0],
                                pass = String(
                                  new FormData(e.target.form!).get("pass"),
                                );
                              if (!file) return;
                              e.target.value = "";
                              wait(true);
                              try {
                                const next = await unlock(
                                  pass,
                                  JSON.parse(await file.text()),
                                );
                                rows(next);
                                await save(next);
                                await trustDevice(trusted);
                                location.reload();
                              } catch {
                                fail(
                                  "Enter the original passphrase before choosing a valid backup.",
                                );
                              } finally {
                                wait(false);
                              }
                            }}
                          />
                        </label>
                      </>
                    )}
                  </>
                ) : modal === "Edit circles" ? (
                  <>
                    <b>{r.name}</b>
                    <CirclePicker
                      compact
                      people={people}
                      role={r.personalRole}
                      {...circleData}
                      initial={circles(r)}
                    />
                    <button className="primary">
                      <Check />
                      Save circles
                    </button>
                  </>
                ) : isContact ? (
                  <>
                    {fields
                      .filter((f) => f !== "name" || modal === "New contact")
                      .map((f) =>
                        f === "circles" ? (
                          <CirclePicker
                            key={f}
                            people={people}
                            role={
                              modal === "Edit contact" ? r.personalRole : ""
                            }
                            {...circleData}
                            initial={
                              modal === "Edit contact"
                                ? circles(r)
                                : entry.circle
                                  ? [entry.circle]
                                  : filter.startsWith("● ")
                                    ? [filter.slice(2)]
                                    : []
                            }
                          />
                        ) : (
                          <label key={f}>
                            {f}
                            <input
                              name={f}
                              type={
                                f === "email"
                                  ? "email"
                                  : f === "phone"
                                    ? "tel"
                                    : "text"
                              }
                              required={f === "name"}
                              onChange={(e) =>
                                setDraftFields({
                                  ...draftFields,
                                  [f]: e.target.value.trim(),
                                })
                              }
                              defaultValue={
                                modal === "Edit contact"
                                  ? r[f]
                                  : f === "name"
                                    ? entry.name || ""
                                    : ""
                              }
                              placeholder={
                                f === "phone"
                                  ? "+358 … (include country code for WhatsApp)"
                                  : f === "LinkedIn"
                                    ? "https://www.linkedin.com/in/…"
                                    : ""
                              }
                            />
                            {modal === "Edit contact" &&
                              fieldNotice(f, draftFields[f])}
                          </label>
                        ),
                      )}
                    <button className="primary">Save contact</button>
                    {modal === "Edit contact" && (
                      <button
                        type="button"
                        className="danger"
                        onClick={async () => {
                          if (
                            confirm(
                              "Remove this contact from Power Contacts only?",
                            ) &&
                            (await edit(r.id, { deleted: "yes" }))
                          )
                            show(false);
                        }}
                      >
                        <Trash2 />
                        Delete contact
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {page === "Calendar" || page === "Network" ? (
                      <label>
                        Contact
                        <Picker
                          label="Contact"
                          name="person"
                          defaultValue={entry.person || ""}
                          search
                          placeholder="Find a contact…"
                          options={contacts(people)}
                        />
                      </label>
                    ) : (
                      <p>{r?.name}</p>
                    )}
                    {modal === "Reminder" && (
                      <label className="promise">
                        <input
                          type="checkbox"
                          name="promise"
                          defaultChecked={!!entry.promise}
                        />
                        I promised to do this
                      </label>
                    )}
                    {!["Reminder", "Note"].includes(modal) && (
                      <Picker
                        label="Interaction type"
                        name="kind"
                        defaultValue={entry.kind || "Meeting"}
                        options={[
                          "Meeting",
                          "Call",
                          "Coffee",
                          "Message",
                          "Other",
                        ]}
                      />
                    )}
                    {modal === "Note" ? (
                      <>
                        <textarea
                          name="text"
                          required
                          defaultValue={entry.text}
                          placeholder="Write something…"
                        />
                        <input
                          name="date"
                          aria-label="Date"
                          type="date"
                          required
                          max={date()}
                          defaultValue={entry.date || date()}
                        />
                      </>
                    ) : (
                      <QuickEntry kind={modal} entry={entry} />
                    )}
                    <button className="primary">Save</button>
                    {entry.id && (
                      <button
                        type="button"
                        className="danger"
                        onClick={() => edit(entry.id, { deleted: "yes" })}
                      >
                        Remove
                      </button>
                    )}
                  </>
                )}
              </fieldset>
            )}
            {busy && !preferences && <p>Working…</p>}
            {error && (!preferences || demo) && (
              <p className="danger" role="alert">
                {error}
              </p>
            )}
          </form>
        </div>
      )}
      {toast && <aside>{toast}</aside>}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
async function boot() {
  const stored = await packet();
  root.render(
    <App
      stored={stored}
      restored={stored ? await reopen(stored) : undefined}
    />,
  );
  return new Promise<void>(() => {});
}
if (navigator.locks)
  navigator.locks
    .request("power-contacts", { ifAvailable: true }, async (lock) => {
      if (lock) return boot();
      root.render(
        <div className="empty">
          Power Contacts is already open on this device.
          <button onClick={() => location.reload()}>Retry</button>
        </div>,
      );
    })
    .catch(() =>
      root.render(
        <p>Browser storage unavailable. Allow site data and reload.</p>,
      ),
    );
else boot();
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" });
document.addEventListener("gesturestart", (e) => e.preventDefault(), {
  passive: false,
});
document.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey) e.preventDefault();
  },
  { passive: false },
);
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && ["+", "-", "=", "0"].includes(e.key))
    e.preventDefault();
});
