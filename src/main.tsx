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
  Star,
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
  RefreshCw,
  Layers,
  CloudOff,
  Download,
  BookUser,
} from "lucide-react";
import { sample, date } from "./sample";
import { change, rows, type DB, type Row, type Packet } from "./data";
import { loadGoogle, configured, online } from "./google";
import { packet, save, unlock, sync, forget } from "./vault";
import "./style.css";
import {
  Appearance,
  QuickEntry,
  ProfileForm,
  searchable,
  nextPrompt,
} from "./prompts";

import { NetworkHub } from "./hub";
import { Calendar, Relationship } from "./network";
import { interaction, shift } from "./metrics";

import "./theme.css";
import "./hub.css";
const filters = ["All contacts", "Favorites", "Reminders", "Reconnect"];
const icons = [Users, Star, Bell, Clock3];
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
const circles = (r: Row) =>
  r.circles
    ?.split(",")
    .map((s) => s.trim())
    .filter(Boolean) || [];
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
function App({ stored }: { stored?: Packet }) {
  const [demo, setDemo] = useState(!stored),
    [db, setDB] = useState<DB>(() => (stored ? {} : sample())),
    [id, pick] = useState("0"),
    [detail, show] = useState(false),
    [page, setPage] = useState(""),
    [day, pickDay] = useState(() => date()),
    [filter, filterBy] = useState(filters[0]),
    [q, search] = useState(""),
    [sort, order] = useState("name"),
    [desc, reverse] = useState(false),
    [criteria, refine] = useState<Row>({}),
    [collapsed, collapse] = useState(false),
    [updateStatus, status] = useState(""),
    [promptTab, promptStart] = useState(0),
    [modal, dialog] = useState(stored ? "Unlock" : ""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [toast, tell] = useState(""),
    [client, setClient] = useState(configured()),
    [tab, setTab] = useState("Overview"),
    [limit, more] = useState(80),
    [entry, setEntry] = useState<Row>({});
  const main = useRef<HTMLElement>(null);
  const touch = useRef<number | null>(null);
  const all = rows(db),
    people = all
      .filter((r) => r.kind === "person")
      .sort((a, b) => a.name.localeCompare(b.name));
  const groups = [...new Set(people.flatMap(circles))].sort();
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
  const list = people.filter(
    (r) =>
      (filter === filters[0] ||
        (filter === filters[1] && r.star) ||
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
  function popup(s: string, initial = 0) {
    promptStart(initial);
    if (busy && s) return;
    fail("");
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
      modal === "Settings" ||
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
        document.visibilityState === "visible" &&
        navigator.onLine &&
        online()
      )
        void perform("auto");
    };
    const timer = setTimeout(
      run,
      localStorage.pcDirty && !localStorage.pcFailure ? 4000 : 180000,
    );
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [db, modal, busy, demo]);
  async function perform(action: string, pass = "", changes?: DB) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      let next = changes || structuredClone(db);
      if (action === "unlock") next = await unlock(pass, stored);
      else if (action === "local") {
        next = await unlock(pass);
        await save(next);
      } else if (action === "edit") {
        if (!demo) {
          await save(next);
          localStorage.pcDirty = "1";
          delete localStorage.pcFailure;
        }
      } else {
        next = await sync(next, pass, action);
        delete localStorage.pcDirty;
        delete localStorage.pcFailure;
        if (action !== "auto" || modal)
          tell(
            action === "import" ? "Google contacts refreshed" : "Drive synced",
          );
      }
      setDB(next);
      if (action !== "edit" && demo) {
        setDemo(false);
        view(filters[0]);
        navigator.storage?.persist?.().catch(() => {});
      }
      if (action !== "auto") popup("");
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not save changes";
      if (action === "auto") {
        tell(message);
        localStorage.pcFailure = message;
        if (modal) fail(message);
      } else if (modal) fail(message);
      else tell(message);
      return false;
    } finally {
      wait(false);
    }
  }
  async function edit(key: string, data: Row) {
    const next = structuredClone(db);
    change(next, key, data);
    return perform("edit", "", next);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      v = Object.fromEntries(form) as Row;
    for (const k of Object.keys(v))
      if (!k.startsWith("pass")) v[k] = v[k].trim();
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
    if (modal === "Settings" || modal === "Lists") return;
    const action =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") || "";
    if (modal === "Google setup") {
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
      if (!v.name) return fail("Enter a name.");
      if (
        v.LinkedIn &&
        !/^https:\/\/([a-z]+\.)?linkedin\.com\/in\/[^\s]+$/i.test(v.LinkedIn)
      )
        return fail("Use a full https://www.linkedin.com/in/ profile link.");
      const key = modal === "New contact" ? crypto.randomUUID() : person.id;
      if (await edit(key, { ...v, kind: "person" })) {
        view(filters[0]);
        visit(key);
      }
    } else if (v.text) {
      const dataOwner = v.person || entry.person || person?.id;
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
  const settings = (
    <button title="Settings" onClick={() => popup("Settings")}>
      <Settings />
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
  const circleButtons = groups.map((c, i) => (
    <button
      type="button"
      key={c}
      className={filter === "● " + c ? "on" : ""}
      onClick={() => view("● " + c)}
    >
      <i style={{ background: colors[i % 6] }} />
      {c}
    </button>
  ));
  const setup = (
    <button
      type="button"
      className="link"
      onClick={() => popup("Google setup")}
    >
      {client ? "Change Google client ID" : "Set up Google OAuth"}
    </button>
  );
  const r = person;
  const reminder = due.find((e) => e.person === r?.id);
  const info = r
    ? ([
        [Phone, "Phone", r.phone],
        [Mail, "Email", r.email],
        [MapPin, "Location", r.city],
        [Link2, "LinkedIn", r.LinkedIn],
      ] as const)
    : [];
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
          if (!locked) popup("");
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
            <button onClick={() => popup("Settings")}>
              {online() ? <Cloud /> : <CloudOff />}
              {online() ? "Drive connected" : "Local vault"}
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
        {[1, 2, 3].map(nav)}
        <button
          className={filter.startsWith("● ") ? "on" : ""}
          onClick={() => popup("Lists")}
        >
          <Layers />
          Circles
        </button>
      </nav>
      <section inert={!!modal} className="directory">
        {page === "Calendar" ? (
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
          <NetworkHub
            all={all}
            busy={busy}
            save={edit}
            openEntry={editEvent}
            notify={tell}
            events={events}
            people={people}
            visit={openPerson}
            add={() => popup("New contact")}
          />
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
                <span />
              </div>
              {list.slice(0, limit).map((p) => {
                const when = byDate.get(p.id);
                const group = circles(p)[0];
                const tint = colors[groups.indexOf(group) % 6];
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
                    <button
                      className="fav"
                      title={(p.star ? "Unfavorite " : "Favorite ") + p.name}
                      onClick={() => edit(p.id, { star: p.star ? "" : "yes" })}
                    >
                      <Star className={p.star ? "gold" : ""} />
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
                    <button className="link" onClick={() => popup("Settings")}>
                      Google import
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
          <button onClick={() => popup("Lists")}>
            <Layers />
            Lists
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
              <button
                title="Favorite"
                onClick={() => edit(r.id, { star: r.star ? "" : "yes" })}
              >
                <Star className={r.star ? "gold" : ""} />
              </button>
              <button onClick={() => popup("Edit contact")}>
                <Pencil />
                Edit
              </button>
            </div>
            <div className="identity">
              <Avatar r={r} />
              <div className="summary">
                <h1>{r.name}</h1>
                <p>{[r.role, r.company].filter(Boolean).join(" at ")}</p>
                <div className="chips">
                  {circles(r).map((c) => (
                    <button key={c} onClick={() => view("● " + c)}>
                      <i
                        style={{ background: colors[groups.indexOf(c) % 6] }}
                      />
                      {c}
                    </button>
                  ))}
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
              {["Overview", "Relationship", "Activity", "Notes"].map((t) => (
                <button
                  key={t}
                  className={t === tab ? "active" : ""}
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="cards">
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
                  </h3>
                  <section>
                    {info.map(
                      ([Icon, label, value]) =>
                        value && (
                          <div className="info" key={label}>
                            <Icon />
                            <div>
                              <small>{label}</small>
                              {label === "LinkedIn" ? (
                                <a
                                  href={value}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  View profile
                                </a>
                              ) : (
                                value
                              )}
                            </div>
                            <button
                              title={"Copy " + label}
                              onClick={() =>
                                navigator.clipboard.writeText(value).then(
                                  () => tell("Copied"),
                                  () => tell("Clipboard unavailable"),
                                )
                              }
                            >
                              <Copy />
                            </button>
                          </div>
                        ),
                    )}
                    {!info.some((a) => a[2]) && (
                      <button
                        className="link"
                        onClick={() => popup("Edit contact")}
                      >
                        Add details
                      </button>
                    )}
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
          className="shade"
          onClick={(e) => {
            if (e.target === e.currentTarget && !locked && !busy) popup("");
          }}
        >
          <form
            aria-busy={busy}
            className={modal === "Relationship profile" ? "profileForm" : ""}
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
                <ProfileForm initial={promptTab} people={people} r={r} />
              </>
            ) : (
              <fieldset disabled={busy}>
                {modal === "Settings" && (
                  <>
                    <Appearance />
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
                    <p role="status">
                      {updateStatus ||
                        "An available update will reload the app and lock your vault."}
                    </p>
                  </>
                )}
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
                {modal === "Filters" ? (
                  <>
                    {["company", "city"].map((key) => (
                      <label key={key}>
                        {key}
                        <select name={key} defaultValue={criteria[key] || ""}>
                          <option value="">All</option>
                          {[
                            ...new Set(
                              people.map((p) => p[key]).filter(Boolean),
                            ),
                          ]
                            .sort()
                            .map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                        </select>
                      </label>
                    ))}
                    <label>
                      Sort by
                      <select name="sort" defaultValue={sort}>
                        <option value="name">Name</option>
                        <option value="company">Company</option>
                        <option value="circles">Circle</option>
                        <option value="last">
                          {filter === filters[2] ? "Due date" : "Last contact"}
                        </option>
                      </select>
                    </label>
                    <label>
                      Direction
                      <select
                        name="direction"
                        defaultValue={desc ? "descending" : "ascending"}
                      >
                        <option value="ascending">Ascending</option>
                        <option value="descending">Descending</option>
                      </select>
                    </label>
                    <button className="primary">Apply filters</button>
                    <button type="button" onClick={() => view(filter)}>
                      Reset filters
                    </button>
                  </>
                ) : modal === "Settings" ? (
                  <>
                    {demo ? (
                      <>
                        <p>
                          Demo changes last until you reload. Start with a
                          clean, private vault.
                        </p>
                        <button
                          className="primary"
                          type="button"
                          onClick={() => popup("Get started")}
                        >
                          Get started
                        </button>
                      </>
                    ) : (
                      <>
                        <p>
                          {online()
                            ? "Connected to Google Drive"
                            : "Saved on this device. Reconnect for sync."}
                        </p>
                        {localStorage.pcSynced && (
                          <p>
                            Last sync ·{" "}
                            {new Date(localStorage.pcSynced).toLocaleString()}
                          </p>
                        )}
                        {localStorage.pcDirty && (
                          <p>Local changes waiting to sync</p>
                        )}
                        {localStorage.pcFailure && (
                          <p>{localStorage.pcFailure}</p>
                        )}
                        {client && (
                          <>
                            <button
                              className="primary"
                              type="button"
                              onClick={() =>
                                perform(
                                  online() && localStorage.pcAccount
                                    ? "auto"
                                    : "connect",
                                )
                              }
                            >
                              <Cloud />
                              {online() && localStorage.pcAccount
                                ? "Sync now"
                                : "Connect Google Drive"}
                            </button>
                            <button
                              type="button"
                              onClick={() => perform("import")}
                            >
                              <RefreshCw />
                              Import Google Contacts
                            </button>
                            <p>
                              Read-only. Reimport refreshes primary details on
                              linked contacts. Google notes are always skipped.
                            </p>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const a = document.createElement("a");
                            a.href = URL.createObjectURL(
                              new Blob([JSON.stringify(await packet())]),
                            );
                            a.download = "power-contacts-" + date() + ".json";
                            a.click();
                            setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                          }}
                        >
                          <Download />
                          Encrypted backup
                        </button>
                        <button type="button" onClick={() => location.reload()}>
                          <Lock />
                          Lock vault
                        </button>
                        <button
                          type="button"
                          className="danger"
                          onClick={async () => {
                            if (
                              confirm(
                                "Remove the encrypted vault from this device? Unsynced changes will be lost. Save a backup first. Google Drive is unaffected.",
                              ) &&
                              prompt("Type REMOVE to confirm") === "REMOVE"
                            )
                              await forget();
                          }}
                        >
                          Remove from this device
                        </button>
                      </>
                    )}
                    {setup}
                    <h3>Install this app</h3>
                    <p>
                      On iPhone, use Safari’s Share → Add to Home Screen. In
                      Chrome, choose Install from the browser menu.
                    </p>
                  </>
                ) : modal === "Lists" ? (
                  <>
                    <button type="button" onClick={() => view(filters[1])}>
                      <Star />
                      Favorites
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
                      Under Google Auth Platform, set up the consent screen and
                      add yourself as a test user. Create a Web application
                      client with this authorized JavaScript origin.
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
                    <button className="primary">Save client ID</button>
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
                    {locked ? (
                      <button className="primary">Unlock</button>
                    ) : (
                      <>
                        {client ? (
                          <>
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
                ) : isContact ? (
                  <>
                    {fields.map((f) => (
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
                          defaultValue={modal === "Edit contact" ? r[f] : ""}
                          placeholder={
                            f === "circles"
                              ? "Friends, Work"
                              : f === "LinkedIn"
                                ? "https://www.linkedin.com/in/…"
                                : ""
                          }
                        />
                      </label>
                    ))}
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
                        <select
                          required
                          name="person"
                          defaultValue={entry.person || ""}
                        >
                          <option value="">Choose a contact</option>
                          {people.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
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
                      <select name="kind" defaultValue={entry.kind}>
                        {["Meeting", "Call", "Coffee", "Message", "Other"].map(
                          (s) => (
                            <option key={s}>{s}</option>
                          ),
                        )}
                      </select>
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
            {busy && <p>Working…</p>}
            {error && (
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
  root.render(<App stored={await packet()} />);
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
