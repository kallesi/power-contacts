import { useState } from "react";
import {
  CalendarPlus,
  Check,
  HandHeart,
  Utensils,
  Copy,
  Users,
  Plus,
} from "lucide-react";
import { circles, type Commit } from "./Circles";
import { change, type Row } from "./data";
import { date } from "./sample";
import { localDay } from "./metrics";

const mealTypes = ["Coffee", "Lunch", "Dinner"];
const stages = ["Offer help", "Ask permission", "Thank & follow up"];
const format = (v: string) =>
  localDay(v).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
type Props = {
  people: Row[];
  all: Row[];
  commit: Commit;
  busy: boolean;
  notify: (s: string) => void;
  visit: (s: string) => void;
  add: () => void;
};
export function Plans({
  people,
  all,
  commit,
  busy,
  notify,
  visit,
  add,
}: Props) {
  const [meal, switchMode] = useState(false),
    [guestIds, choose] = useState<string[]>([]),
    [query, search] = useState(""),
    [circle, filter] = useState(""),
    [offer, give] = useState(""),
    [idea, describe] = useState(""),
    [day, schedule] = useState(date()),
    [type, kind] = useState("Lunch"),
    [history, show] = useState(false);
  const byId = new Map(people.map((p) => [p.id, p]));
  const guests = guestIds
    .filter((id) => byId.has(id))
    .map((id) => byId.get(id)!);
  const groups = Array.from(new Set(people.flatMap(circles))).sort();
  const represented = new Set(guests.flatMap(circles));
  const plans = all
    .filter((p) => p.kind === "networkPlan" && !!p.closed === history)
    .sort((a, b) => a.date.localeCompare(b.date));
  function reset(isMeal: boolean) {
    switchMode(isMeal);
    choose([]);
    give("");
    describe("");
    search("");
    filter("");
    schedule(date());
  }
  function mix() {
    const candidates = people.filter((p) => !guestIds.includes(p.id));
    const picks = [...guests];
    const seen = new Set(represented);
    while (picks.length < 4 && candidates.length) {
      const index = candidates.findIndex((p) =>
        circles(p).some((g) => !seen.has(g)),
      );
      const [p] = candidates.splice(Math.max(0, index), 1);
      picks.push(p);
      for (const g of circles(p)) seen.add(g);
    }
    choose(picks.map((p) => p.id));
  }
  async function create() {
    const id = crypto.randomUUID(),
      topic = idea.trim(),
      help = offer.trim();
    if (!guests.length || !topic || (!meal && !help) || !day) return;
    if (
      await commit((db) => {
        change(db, id, {
          kind: "networkPlan",
          planType: meal ? type : "Referral",
          date: day,
          guests: guests.map((g) => g.id).join("|"),
          topic,
          help,
          stage: "0",
        });
        for (const g of guests)
          change(db, id + "-0-" + g.id, {
            kind: "Reminder",
            person: g.id,
            plan: id,
            date: day,
            text: meal ? type + " · " + topic : "Offer help · " + help,
          });
      })
    ) {
      reset(meal);
      show(false);
      notify("Plan and calendar reminders saved");
    }
  }
  async function advance(plan: Row, close = false) {
    const referral = plan.planType === "Referral",
      step = Number(plan.stage) + 1;
    const finish = close || !referral || step === 3;
    const attendees = plan.guests.split("|").filter((id) => byId.has(id));
    if (close && !confirm("Cancel this plan and remove its open reminders?"))
      return;
    if (
      !referral &&
      !close &&
      !confirm(
        "Log this meal for all listed guests and schedule a thank-you for tomorrow?",
      )
    )
      return;
    const next = step === 1 ? date(3) : date(1);
    if (
      await commit((db) => {
        change(
          db,
          plan.id,
          finish
            ? { closed: date(), outcome: close ? "Cancelled" : "Completed" }
            : { stage: String(step), date: next },
        );
        for (const reminder of all.filter(
          (e) => e.plan === plan.id && e.kind === "Reminder" && !e.done,
        )) {
          change(
            db,
            reminder.id,
            close ? { deleted: "yes" } : { done: "yes", completed: date() },
          );
        }
        if (close) return;
        for (const person of attendees) {
          if (!referral)
            change(db, plan.id + "-meal-" + person, {
              kind: "Meeting",
              person,
              text: plan.planType + " · " + plan.topic,
              date: plan.date,
            });
          if (!referral || !finish)
            change(db, plan.id + "-" + step + "-" + person, {
              kind: "Reminder",
              person,
              plan: plan.id,
              date: next,
              text:
                (referral
                  ? stages[step]
                  : "Thank them after " + plan.planType.toLowerCase()) +
                " · " +
                plan.topic,
            });
        }
      })
    )
      notify(
        close
          ? "Plan cancelled"
          : !referral
            ? "Meal logged · Thank-you reminders set"
            : finish
              ? "Referral follow-up complete"
              : "Next step added to calendar",
      );
  }
  async function copy(plan: Row) {
    const message =
      plan.planType === "Referral"
        ? [
            `I thought this might be useful to you: ${plan.help}. Would that help?`,
            `I’d love to meet ${plan.topic}. If someone comes to mind, would you be comfortable checking whether they’d like an introduction? No pressure.`,
            `Thanks for taking the time to help with ${plan.topic}. I really appreciate it. Is there anything I can do for you?`,
          ][Number(plan.stage)]
        : `Would you like to join me for ${plan.planType.toLowerCase()} on ${format(plan.date)}? I’d love to talk about ${plan.topic}.`;
    try {
      await navigator.clipboard.writeText(message);
      notify("Draft copied · Personalize before sharing");
    } catch {
      notify("Clipboard unavailable");
    }
  }
  return (
    <div className="plans">
      <header>
        <h1>
          <CalendarPlus />
          Relationship plans
        </h1>
      </header>
      <div className="planLayout">
        <section className="tile planForm">
          <div className="segments">
            <button aria-pressed={!meal} onClick={() => !meal || reset(false)}>
              <HandHeart />
              Referral
            </button>
            <button aria-pressed={meal} onClick={() => meal || reset(true)}>
              <Utensils />
              Shared meal
            </button>
          </div>
          <h3>{meal ? "Bring circles together" : "Give before you ask"}</h3>
          <p>
            {meal
              ? "Pick guests from different circles and give them a reason to meet."
              : "Start with something useful. Ask for a specific introduction only when the time feels right."}
          </p>
          {!people.length ? (
            <button className="primary" onClick={add}>
              New contact
            </button>
          ) : (
            <>
              {meal && (
                <div className="circleControls">
                  {mealTypes.map((t) => (
                    <button
                      aria-pressed={t === type}
                      className={t === type ? "primary" : "outline"}
                      key={t}
                      onClick={() => kind(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
              <div className="guestFilter">
                <input
                  aria-label="Find people"
                  placeholder="Find people"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="Filter by circle"
                  value={circle}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">All circles</option>
                  {groups.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </div>
              {meal && (
                <div className="circleControls">
                  <button
                    className="link"
                    disabled={
                      guests.length >= 4 || guests.length === people.length
                    }
                    onClick={mix}
                  >
                    <Users />
                    Suggest a mix
                  </button>
                  <small>
                    {guests.length} guests · {represented.size} circles
                  </small>
                </div>
              )}
              <div className="picks guestList" aria-label="Selected people">
                {guests.map((g) => (
                  <button
                    key={g.id}
                    aria-pressed="true"
                    onClick={() => choose(guestIds.filter((id) => id !== g.id))}
                  >
                    <Check />
                    {g.name}
                  </button>
                ))}
              </div>
              <div className="guestResults">
                {people
                  .filter(
                    (p) =>
                      !guestIds.includes(p.id) &&
                      (!circle || circles(p).includes(circle)) &&
                      (p.name + " " + (p.company || ""))
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                  )
                  .slice(0, 30)
                  .map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        choose(meal ? [...guestIds, p.id] : [p.id]);
                        search("");
                      }}
                    >
                      <Plus />
                      <span>
                        {p.name}
                        <small>{circles(p).join(" · ") || p.company}</small>
                      </span>
                    </button>
                  ))}
              </div>
              {!meal && (
                <label>
                  How can you help them?
                  <input
                    value={offer}
                    onChange={(e) => give(e.target.value)}
                    placeholder="Share a useful research report"
                  />
                </label>
              )}
              <label>
                {meal ? "Conversation theme" : "Who would you like to meet?"}
                <input
                  value={idea}
                  onChange={(e) => describe(e.target.value)}
                  placeholder={
                    meal
                      ? "Building a local design community"
                      : "A founder hiring their first designer"
                  }
                />
              </label>
              <label>
                {meal ? "Meal date" : "Offer help on"}
                <input
                  type="date"
                  value={day}
                  onChange={(e) => schedule(e.target.value)}
                />
              </label>
              <small>
                Private calendar reminders only. No invitations or messages are
                sent.
              </small>
              <button
                className="primary"
                disabled={
                  busy ||
                  !day ||
                  !idea.trim() ||
                  !guests.length ||
                  (!meal && !offer.trim())
                }
                onClick={create}
              >
                <CalendarPlus />
                {meal ? "Plan meal" : "Plan referral"}
              </button>
            </>
          )}
        </section>
        <section className="tile">
          <h3>
            {history ? "History" : "Active plans"} · {plans.length}
            <button className="link" onClick={() => show(!history)}>
              {history ? "Show active" : "Show history"}
            </button>
          </h3>
          {!plans.length && (
            <p>
              {history
                ? "Completed and cancelled plans appear here."
                : "Your next steps will also appear in Calendar."}
            </p>
          )}
          {plans.map((plan) => {
            const referral = plan.planType === "Referral",
              step = Number(plan.stage);
            return (
              <div className="planItem" key={plan.id}>
                <small>
                  {plan.planType} · {format(plan.date)} {plan.outcome}
                </small>
                <b>{plan.topic}</b>
                {referral && <p>Offer · {plan.help}</p>}
                <div className="picks">
                  {plan.guests.split("|").map(
                    (id) =>
                      byId.has(id) && (
                        <button key={id} onClick={() => visit(id)}>
                          {byId.get(id)?.name}
                        </button>
                      ),
                  )}
                </div>
                {!history && (
                  <>
                    {referral && (
                      <div className="steps">
                        {stages.map((s, i) => (
                          <span key={s} className={i === step ? "current" : ""}>
                            {i < step && <Check />}
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="circleControls">
                      <button
                        className="primary"
                        disabled={busy || (!referral && plan.date > date())}
                        onClick={() => advance(plan)}
                      >
                        {referral
                          ? ["Help offered", "Request made", "Thanked them"][
                              step
                            ]
                          : "Log meal"}
                      </button>
                      <button className="outline" onClick={() => copy(plan)}>
                        <Copy />
                        Copy draft
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => advance(plan, true)}
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
