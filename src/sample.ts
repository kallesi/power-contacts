import { change, type DB } from "./data";
export function date(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function sample() {
  const db: DB = {};
  [
    [
      "Amelia Chen",
      "Product Designer",
      "Linear",
      "Friends, Design",
      "San Francisco, CA",
    ],
    ["Andrew Baker", "Founder", "Forma", "Work", "New York"],
    ["Ava Mitchell", "Architect", "Studio North", "Friends", "London"],
    ["Benjamin Lee", "Engineering Lead", "Stripe", "Work", "London"],
    ["Clara Rossi", "Photographer", "Freelance", "Friends, Design", "Milan"],
    ["Daniel Park", "Investor", "North Ventures", "Work", "Seoul"],
    ["Elena García", "Art Director", "Figma", "Design", "Barcelona"],
    ["Elliot Hughes", "Writer", "Monocle", "Friends", "London"],
    ["Finn Martin", "Director", "Luma", "Family", "Berlin"],
    ["Grace Kim", "Product Manager", "Notion", "Work", "New York"],
    ["Hugo Silva", "Chef", "Maré", "Friends", "Lisbon"],
    ["Isabelle Martin", "Doctor", "UCSF", "Family", "San Francisco, CA"],
    ["Leo Woods", "Founder", "Planet", "Work", "Toronto"],
    ["Oliver Hill", "Designer", "Field", "Design", "Oslo"],
    ["Sofia Lane", "Partner", "Atlas", "Work", "Paris"],
  ].forEach(([name, role, company, circles, city], i) =>
    change(db, String(i), {
      name,
      role,
      company,
      circles,
      city,
      kind: "person",
      phone: "+1 (415) 555-01" + (28 + i),
      email: name.split(" ")[0].toLowerCase() + "@example.com",
      star: [0, 3, 5, 8].includes(i) ? "yes" : "",
    }),
  );
  [12, 21, 4, 36, 101, 17, 8, 2, 43, 22, 10, 6].forEach((days, i) =>
    change(db, "demo" + i, {
      kind: ["Meeting", "Call", "Message"][i % 3],
      person: String(i + 1),
      text: [
        "Discussed plans for next quarter.",
        "Caught up on current projects.",
        "Shared an introduction.",
      ][i % 3],
      date: date(-days),
    }),
  );
  change(db, "a", {
    kind: "Note",
    person: "0",
    text: "Met at Config in San Francisco. Loves film photography and hiking along the coast.",
    date: date(-3),
  });
  change(db, "b", {
    kind: "Coffee",
    person: "0",
    text: "Caught up over coffee at Sightglass.",
    date: date(-6),
  });
  change(db, "c", {
    kind: "Reminder",
    person: "0",
    text: "Send the photography book recommendation",
    date: date(2),
  });
  change(db, "d", {
    kind: "Reminder",
    person: "3",
    text: "Plan lunch",
    date: date(0),
  });
  change(db, "0", {
    personalityChoices: "Thoughtful|Creative",
    channelChoices: "Email|Coffee",
    interestsChoices: "Photography|Outdoors|Design",
    personality: "Reflective in groups. Prefers a short email before a call.",
    context: "Design conference in San Francisco",
    interests: "Film photography, coastal hikes",
    goal: "Exhibit a first collection of portraits",
    ask: "How did the opening at the gallery go?",
    appreciate: "Made time to review my portfolio.",
    offer: "Introduce her to a local print studio.",
    cadence: "30",
  });
  [170, 36, 23, 71, 61, 97, 128, 42, 110, 66, 8, 105, 14, 195, 142].forEach(
    (days, i) =>
      change(db, String(i), {
        met: date(-days),
        introducer: [
          "6",
          "0",
          "0",
          "6",
          "6",
          "",
          "",
          "8",
          "",
          "",
          "0",
          "",
          "5",
          "",
          "",
        ][i],
      }),
  );
  [
    0, 1, 3, 7, 9, 10, 14, 15, 16, 19, 21, 23, 24, 28, 30, 31, 34, 41, 43, 45,
    46, 49, 50, 53, 56, 60, 63, 64, 69, 72, 74, 78,
  ].forEach((days, i) =>
    change(db, "call" + i, {
      kind: "Call",
      date: date(-days),
      person: ["0", "6", "5", "8", "11"][i % 5],
      text: "Followed up on a recent project.",
    }),
  );
  [-10, -7, -3, -1, 1, 4, 8].forEach((days, i) =>
    change(db, "promise" + i, {
      kind: "Reminder",
      promise: "yes",
      date: date(days),
      person: String(i + 1),
      done: i < 3 ? "yes" : "",
      completed: i < 3 ? date(days) : "",
      text: [
        "Send portfolio feedback",
        "Share the reading list",
        "Confirm lunch plans",
        "Introduce a printer",
        "Send conference details",
        "Review a proposal",
        "Share a podcast",
      ][i],
    }),
  );
  change(db, "3", {
    cadence: "21",
    ask: "How is the new engineering team settling in?",
  });
  change(db, "2", {
    cadence: "14",
    ask: "Did the studio win the library commission?",
  });
  change(db, "10", { cadence: "7", ask: "How did opening weekend go?" });
  change(db, "4", { cadence: "28", ask: "What are you shooting this spring?" });
  change(db, "0", {
    seeksChoices: "Photography|Marketing",
    providesChoices: "Product design",
  });
  change(db, "4", { providesChoices: "Photography" });
  change(db, "1", {
    seeksChoices: "Fundraising",
    providesChoices: "Mentoring",
  });
  change(db, "5", { providesChoices: "Fundraising|Investing" });
  change(db, "7", { providesChoices: "Marketing" });
  change(db, "12", { seeksChoices: "Product design" });
  change(db, "exampleIntro", {
    kind: "intro",
    a: "3",
    b: "9",
    reason: "Speaking together at a product meetup",
    okA: date(-2),
    started: date(-3),
  });
  change(db, "exampleLink", {
    kind: "link",
    a: "3",
    b: "5",
    label: "Classmates",
  });
  return db;
}
