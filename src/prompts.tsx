import { CirclePicker, circleIndex, circles } from "./Circles";
import { Picker, contacts } from "./Picker";
import { useState } from "react";
import {
  UserRound,
  Brain,
  Users,
  ChartColumn,
  Palette,
  Wrench,
  Search,
  Feather,
  ArrowRight,
  Smile,
  Laugh,
  Phone,
  Coffee,
  Video,
  BriefcaseBusiness,
  MessagesSquare,
  Plane,
  Trophy,
  Utensils,
  Music,
  BookOpen,
  Trees,
  Camera,
  Code,
  TrendingUp,
  PenTool,
  Dumbbell,
  GraduationCap,
  Globe,
  House,
  Gamepad2,
  Rocket,
  UserPlus,
  HeartPulse,
  Truck,
  Brush,
  Compass,
  Coins,
  Mic,
  Megaphone,
  MapPin,
  ClipboardCheck,
  Sparkles,
  HandHeart,
  Clock3,
  MessageSquareText,
  Ear,
  ThumbsUp,
  Share2,
  PartyPopper,
  CalendarClock,
  SlidersHorizontal,
  Heart,
  Mail,
  Handshake,
  Check,
  CalendarDays,
  MessageCircle,
  Target,
  Gift,
  Lightbulb,
  Sun,
  Moon,
  Monitor,
  Plus,
} from "lucide-react";
import type { Row } from "./data";
import { date } from "./sample";

const sections = [
  ["Person", UserRound],
  ["Connection", Handshake],
  ["Follow-up", MessageCircle],
] as const;
const topics = [
  "Mentoring",
  "Hiring",
  "Career advice",
  "Fundraising",
  "Investing",
  "Public speaking",
  "Product design",
  "Marketing",
  "Engineering",
  "Partnerships",
  "Relocation",
  "Photography",
];
const groups = [
  {
    key: "personality",
    title: "How would you describe them?",
    label: "Personality",
    icon: UserRound,
    tab: 0,
    options: [
      "Thoughtful",
      "Outgoing",
      "Analytical",
      "Creative",
      "Practical",
      "Curious",
      "Reserved",
      "Direct",
      "Warm",
      "Playful",
    ],
  },
  {
    key: "channel",
    title: "How do they like to connect?",
    label: "Communication",
    icon: Mail,
    tab: 0,
    options: [
      "Email",
      "Text",
      "Phone",
      "Coffee",
      "Video call",
      "LinkedIn",
      "WhatsApp",
    ],
  },
  {
    key: "interests",
    title: "What do they enjoy?",
    label: "Interests",
    icon: Heart,
    tab: 0,
    options: [
      "Travel",
      "Sports",
      "Food",
      "Music",
      "Books",
      "Outdoors",
      "Art",
      "Photography",
      "Tech",
      "Investing",
      "Design",
      "Fitness",
    ],
  },
  {
    key: "context",
    title: "Where did you meet?",
    label: "How you met",
    icon: Handshake,
    tab: 1,
    options: [
      "Work",
      "Mutual friend",
      "Conference",
      "School",
      "Online",
      "Community",
      "Through family",
      "Hobby",
    ],
  },
  {
    key: "goal",
    title: "What matters to them right now?",
    label: "Priorities",
    icon: Target,
    tab: 1,
    options: [
      "New role",
      "Starting a business",
      "Learning",
      "Hiring",
      "Family",
      "Health",
      "Moving",
      "Creative project",
    ],
  },
  {
    key: "seeks",
    title: "What help are they looking for?",
    label: "Looking for",
    icon: Target,
    tab: 1,
    options: topics,
  },
  {
    key: "provides",
    title: "What have they offered to help with?",
    label: "Can help with",
    icon: Handshake,
    tab: 1,
    options: topics,
  },
  {
    key: "ask",
    title: "What could you ask next time?",
    label: "Ask next time",
    icon: MessageCircle,
    tab: 2,
    options: [
      "How is the new role going?",
      "How did the project turn out?",
      "What are you excited about lately?",
      "How was the trip?",
      "What would be most helpful right now?",
    ],
  },
  {
    key: "appreciate",
    title: "What did you appreciate?",
    label: "Appreciation",
    icon: Gift,
    tab: 2,
    options: [
      "Their time",
      "Good advice",
      "An introduction",
      "Honest feedback",
      "Encouragement",
      "Listening",
    ],
  },
  {
    key: "offer",
    title: "How could you help?",
    label: "Ways to help",
    icon: Lightbulb,
    tab: 2,
    options: [
      "Introduce someone",
      "Share a resource",
      "Give feedback",
      "Recommend them",
      "Make time",
      "Celebrate a win",
    ],
  },
];
const topicIcons = [
  GraduationCap,
  UserPlus,
  Compass,
  Coins,
  TrendingUp,
  Mic,
  PenTool,
  Megaphone,
  Code,
  Handshake,
  MapPin,
  Camera,
];
const icons: Record<string, (typeof UserRound)[]> = {
  personality: [
    Brain,
    Users,
    ChartColumn,
    Palette,
    Wrench,
    Search,
    Feather,
    ArrowRight,
    Smile,
    Laugh,
  ],
  channel: [
    Mail,
    MessageCircle,
    Phone,
    Coffee,
    Video,
    BriefcaseBusiness,
    MessagesSquare,
  ],
  interests: [
    Plane,
    Trophy,
    Utensils,
    Music,
    BookOpen,
    Trees,
    Palette,
    Camera,
    Code,
    TrendingUp,
    PenTool,
    Dumbbell,
  ],
  context: [
    BriefcaseBusiness,
    Users,
    Mic,
    GraduationCap,
    Globe,
    Handshake,
    House,
    Gamepad2,
  ],
  goal: [
    BriefcaseBusiness,
    Rocket,
    BookOpen,
    UserPlus,
    House,
    HeartPulse,
    Truck,
    Brush,
  ],
  seeks: topicIcons,
  provides: topicIcons,
  ask: [BriefcaseBusiness, ClipboardCheck, Sparkles, Plane, HandHeart],
  appreciate: [Clock3, Lightbulb, Handshake, MessageSquareText, ThumbsUp, Ear],
  offer: [
    UserPlus,
    Share2,
    MessagesSquare,
    ThumbsUp,
    CalendarClock,
    PartyPopper,
  ],
};
const field = (key: string) => key + "Choices";
export const searchable = [
  "personalRole",
  ...groups.flatMap((g) => [g.key, field(g.key)]),
];
const choices = (r: Row, key: string) =>
  r[field(key)]?.split("|").filter(Boolean) || [];
export function nextPrompt(r: Row) {
  const prompts = [r.ask, ...choices(r, "ask")].filter(Boolean);
  if (prompts.length) return prompts.join(" ");
  const goals = [r.goal, ...choices(r, "goal")].filter(Boolean);
  if (goals.length) return "Ask about their priorities — " + goals.join(", ");
  const interests = [r.interests, ...choices(r, "interests")].filter(Boolean);
  return interests.length ? "Catch up about " + interests.join(", ") : "";
}
export function ProfileSummary({ r }: { r: Row }) {
  return (
    <>
      {groups.map(({ key, label, icon: Icon }) => {
        const values = choices(r, key);
        if (!r[key] && !values.length) return null;
        return (
          <div className="answer" key={key}>
            <small>
              <Icon />
              {label}
            </small>
            {values.length > 0 && (
              <div>
                {values.map((v) => (
                  <span key={v}>{v}</span>
                ))}
              </div>
            )}
            {r[key]}
          </div>
        );
      })}
    </>
  );
}
function Prompt({ r, g }: { r: Row; g: (typeof groups)[number] }) {
  const { key, title, label, icon: Icon, options } = g;
  const [picked, set] = useState(choices(r, key)),
    [notes, write] = useState(!!r[key]);
  return (
    <section className="question" data-prompt={key}>
      <h3>
        <Icon />
        {title}
        {!!picked.length && <small>{picked.length} selected</small>}
      </h3>
      <div className="picks">
        {options.map((option, i) => {
          const Symbol = icons[key][i] || Icon;
          const active = picked.includes(option);
          return (
            <button
              type="button"
              key={option}
              aria-pressed={active}
              onClick={() =>
                set(
                  active
                    ? picked.filter((v) => v !== option)
                    : [...picked, option],
                )
              }
            >
              <span className="symbol">
                <Symbol />
              </span>
              <span>{option}</span>
              {active && <Check className="picked" />}
            </button>
          );
        })}
      </div>
      <input type="hidden" name={field(key)} value={picked.join("|")} />
      {notes ? (
        <textarea
          className="observation"
          aria-label={label + " notes"}
          name={key}
          defaultValue={r[key]}
          placeholder="Add a personal detail…"
        />
      ) : (
        <button
          className="link"
          aria-label={"Add " + label + " notes"}
          type="button"
          onClick={() => write(true)}
        >
          <Plus />
          Add detail
        </button>
      )}
    </section>
  );
}
export function ProfileForm({
  circleData,
  r,
  people,
  initial,
}: {
  r: Row;
  people: Row[];
  initial: number;
  circleData: ReturnType<typeof circleIndex>;
}) {
  const [tab, go] = useState(initial);
  const presets = ["7", "14", "30", "60", "90"];
  const [days, interval] = useState(r.cadence || "90");
  const [custom, customize] = useState(!presets.includes(days));
  return (
    <div className="editor">
      <div className="segments">
        {sections.map(([label, Icon], i) => (
          <button
            type="button"
            key={label}
            aria-pressed={tab === i}
            onClick={() => go(i)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
      <div
        className="questions"
        ref={(el) => {
          if (el && el.dataset.panel !== String(tab)) {
            el.scrollTop = 0;
            el.dataset.panel = String(tab);
          }
        }}
      >
        <p>
          <b>{r.name}</b> · Select any that fit
        </p>
        {sections.map(([name], i) => (
          <div key={name} hidden={i !== tab}>
            {i === 1 && (
              <>
                <CirclePicker
                  {...circleData}
                  people={people}
                  role={r.personalRole}
                  initial={circles(r)}
                />
                <div className="when">
                  <label>
                    First met
                    <input
                      type="date"
                      name="met"
                      defaultValue={r.met}
                      max={date()}
                    />
                  </label>
                  <label>
                    Introduced by
                    <Picker
                      name="introducer"
                      label="Introduced by"
                      search
                      defaultValue={r.introducer || ""}
                      options={[
                        { label: "Not recorded", value: "" },
                        ...contacts(people.filter((p) => p.id !== r.id)),
                      ]}
                    />
                  </label>
                </div>
              </>
            )}
            {i === 2 && (
              <section className="question cadencePicker">
                <h3>
                  <CalendarDays />
                  How often should you check in?
                </h3>
                <div className="picks">
                  {presets.map((v) => (
                    <button
                      type="button"
                      key={v}
                      aria-pressed={!custom && days === v}
                      onClick={() => {
                        interval(v);
                        customize(false);
                      }}
                    >
                      <b>{v}</b> days
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={custom}
                    onClick={() => customize(true)}
                  >
                    <SlidersHorizontal />
                    Custom
                  </button>
                </div>
                {custom ? (
                  <input
                    name="cadence"
                    aria-label="Custom days"
                    required
                    type="number"
                    min="1"
                    max="3650"
                    value={days}
                    onInvalid={() => go(2)}
                    onChange={(e) => interval(e.target.value)}
                  />
                ) : (
                  <input type="hidden" name="cadence" value={days} />
                )}
              </section>
            )}
            {groups
              .filter((g) => g.tab === i)
              .map((g) => (
                <Prompt key={g.key} g={g} r={r} />
              ))}
          </div>
        ))}
      </div>
      <div className="saveRow">
        <button className="primary">
          <Check />
          Save relationship
        </button>
      </div>
    </div>
  );
}
const modes = [
  ["System", Monitor],
  ["Light", Sun],
  ["Dark", Moon],
] as const;
export function Appearance() {
  const [choice, choose] = useState(localStorage.pcTheme || "System");
  return (
    <>
      <h3>Appearance</h3>
      <div className="segments">
        {modes.map(([mode, Icon]) => (
          <button
            type="button"
            key={mode}
            aria-pressed={choice === mode}
            onClick={() => {
              localStorage.pcTheme = mode;
              document.documentElement.dataset.theme = mode;
              choose(mode);
            }}
          >
            <Icon />
            {mode}
          </button>
        ))}
      </div>
    </>
  );
}
export function QuickEntry({ kind, entry }: { kind: string; entry: Row }) {
  const [text, write] = useState(entry.text || "");
  const [day, pick] = useState(entry.date || date());
  const reminder = kind === "Reminder";
  const suggestions = reminder
    ? [
        "Check in",
        "Plan coffee",
        "Send a thank-you",
        "Make an introduction",
        "Share a resource",
      ]
    : [
        "Caught up",
        "Met for the first time",
        "Discussed a project",
        "Shared advice",
        "Made an introduction",
      ];
  const dates = reminder
    ? ["Today", "Tomorrow", "In a week", "In 30 days"]
    : ["Today", "Yesterday", "A week ago"];
  const offsets = reminder ? [0, 1, 7, 30] : [0, -1, -7];
  return (
    <>
      {!entry.id && (
        <div className="picks">
          {suggestions.map((v) => (
            <button
              type="button"
              key={v}
              aria-pressed={text === v}
              onClick={() =>
                write(text === v ? "" : text ? text + " · " + v : v)
              }
            >
              {v}
            </button>
          ))}
        </div>
      )}
      <textarea
        name="text"
        required
        value={text}
        onChange={(e) => write(e.target.value)}
        placeholder={reminder ? "What should you remember?" : "Add details…"}
      />
      <div className="picks">
        {dates.map((d, i) => (
          <button
            type="button"
            key={d}
            aria-pressed={day === date(offsets[i])}
            onClick={() => pick(date(offsets[i]))}
          >
            {d}
          </button>
        ))}
      </div>
      <input
        name="date"
        aria-label="Date"
        type="date"
        required
        max={reminder ? undefined : date()}
        value={day}
        onChange={(e) => pick(e.target.value)}
      />
    </>
  );
}
