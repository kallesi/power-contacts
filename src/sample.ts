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
  return db;
}
