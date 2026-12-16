// Choice keys identify the main instinct. The calendar inverts that choice.
const game = (() => {
  const roles = {
    hot: {
      title: "Hot Person",
      color: "#ff3535",
      ink: "#130e0e",
      trait: "Influence",
    },
    slop: {
      title: "Slop Cannon",
      color: "#b3fa18",
      ink: "#13150a",
      trait: "Momentum",
    },
    sre: {
      title: "SRE",
      color: "#1145f4",
      ink: "#f3f9ff",
      trait: "Reliability",
    },
    adult: {
      title: "Adult",
      color: "#ffbb18",
      ink: "#1b1510",
      trait: "Judgment",
    },
  };
  const ids = Object.keys(roles);
  roles.smooth = { title: "Smooth", color: "#deddd5", ink: "#171715" };
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const day = (i) => days[Math.floor(i / 3)];
  function options(kind, prompt, items) {
    const choices = {};
    for (const [id, [text, weights = { [id]: 3 }, from]] of Object.entries(
      items,
    ))
      choices[id] = { text, weights, from };
    return { kind, prompt, choices };
  }
  const chat = (prompt, time, messages, items) => ({
    ...options("chat", prompt, items),
    time,
    messages,
  });
  const confess = (role, prompt) => ({ kind: "confess", role, prompt });
  const followup = {
    slop: chat(
      "The Wednesday build",
      "9:14 AM",
      [
        ["Jo", "so the wednesday build is… live?"],
        ["Max", "people are signing up. there’s no logout button"],
      ],
      {
        slop: ["logout in 20 min. keep going"],
        sre: [
          "freeze signups. it’s held together with tape",
          { sre: 2, adult: 1 },
        ],
        adult: ["who decided wednesday was real?"],
        hot: ["i’ll dm the first 50. founding members", { hot: 2, slop: 1 }],
      },
    ),
    hot: chat(
      "The reporter",
      "9:14 AM",
      [
        ["Max", "your replies are going viral"],
        ["Jo", "a reporter wants a demo in 15 min"],
      ],
      {
        adult: ["what’s on the record?"],
        sre: ["let me try it on a fresh account"],
        slop: ["put her through. i’ll wing the demo", { slop: 3, hot: 1 }],
        hot: ["i know her. she came to our last dinner", { hot: 3, adult: 1 }],
      },
    ),
    sre: chat(
      "The signup problem",
      "9:14 AM",
      [
        ["Jo", "you were right. wednesday breaks signup"],
        ["Max", "so… thursday?"],
      ],
      {
        sre: ["give me tonight. i’ll fix it for good"],
        slop: ["skip signup. google form for now", { slop: 3, sre: 1 }],
        adult: ["friday. like we said"],
        hot: ["call it a private beta. sounds exclusive", { hot: 2, adult: 1 }],
      },
    ),
    adult: chat(
      "The deleted tweet",
      "9:14 AM",
      [
        ["Max", "ok i deleted the tweet"],
        ["Jo", "someone got a screenshot. they think we got hacked"],
      ],
      {
        slop: ["put a countdown on the site", { slop: 3, hot: 1 }],
        hot: ["i’ll dm the guy who posted it"],
        sre: ["let me check the login history"],
        adult: ["post what happened. own it", { adult: 3, hot: 1 }],
      },
    ),
  };
  const leads = {
    hot: "your replies got us a lead",
    slop: "someone tried the early build",
    sre: "someone on the waitlist just called",
    adult: "that screenshot got us a lead",
  };
  const deal = chat("The $100k feature", "3:42 PM", [], {
    adult: ["what does it cost us in a year?", { adult: 3, sre: 1 }],
    slop: ["i can get a prototype in their hands tonight"],
    sre: ["only if every customer gets it", { sre: 3, adult: 1 }],
    hot: ["get me ten minutes with their team"],
  });
  const deals = Object.fromEntries(
    ids.map((id) => [
      id,
      {
        ...deal,
        messages: [
          ["Jo", leads[id] + ". they’ll pay $100k for a custom feature"],
          ["Max", "they need it friday. yes, launch friday"],
        ],
      },
    ]),
  );
  const questions = [
    chat(
      "Max’s tweet",
      "9:01 AM",
      [
        ["Max", "launch is friday"],
        ["Jo", "max also just told 40k people it’s wednesday"],
      ],
      {
        slop: ["great. guess we ship wednesday"],
        hot: ["i’ll get ahead of the replies"],
        sre: ["what breaks if we go wednesday?", { sre: 2, adult: 1 }],
        adult: ["nobody posts anything else until we talk"],
      },
    ),
    confess("hot", "I’ve picked my outfit based on who’s in the meeting."),
    options("inbox", "Who gets the first reply?", {
      adult: [
        "got 5 min? i think i’m doing this wrong",
        { adult: 3, hot: 1 },
        "Priya · new hire",
      ],
      slop: [
        "can we demo the thing they asked for. by tmrw",
        { slop: 3 },
        "Sam · sales",
      ],
      sre: ["prod-db disk at 91%", { sre: 3 }, "pagerbot"],
      hot: [
        "our top candidate wants to talk to someone who isn’t the founder",
        { hot: 3 },
        "Recruiting",
      ],
    }),
    { branches: followup },
    options("calendar", "Your calendar’s full.", {
      hot: [
        "Coffee with a candidate who’s “just exploring”",
        { hot: -2 },
        "9 AM",
      ],
      sre: ["Postmortem for last week’s outage", { sre: -2 }, "11 AM"],
      slop: ["Hack hour. Everyone ships in 60 min", { slop: -2 }, "2 PM"],
      adult: ["Priya’s 1:1. She has “a few thoughts”", { adult: -2 }, "4 PM"],
    }),
    confess("sre", "I’ve spent a whole day automating a five-minute task."),
    options("either", "What drives you crazier?", {
      slop: ["We talked for a month and built nothing."],
      adult: ["We built for a month and nobody asked why."],
    }),
    { branches: deals },
    confess("slop", "I’ve built a demo to win an argument."),
    options("screen", "Your laptop right now. Closest match?", {
      sre: ["Datadog’s been green for 11 days. You don’t trust it."],
      hot: ["Calendar, LinkedIn and a group chat called “launch party 🔥”"],
      slop: [
        "Cursor, three terminals and localhost:3000 saying “test test test”",
      ],
      adult: ["A doc with 40 comments. 38 are yours.", { adult: 2, sre: 1 }],
    }),
    options("review", "Your manager’s one note this quarter?", {
      hot: ["Everyone loves you. Where’s the doc?"],
      adult: ["You’re allowed to say yes."],
      sre: ["Not everything has to last forever."],
      slop: ["Finish things before starting new things."],
    }),
    confess("adult", "I’ve killed a project I fought to start."),
  ];
  const final = (prompt, items) => options("final", prompt, items);
  const finals = [
    final("Launch day. What would sting more?", {
      hot: ["Nobody showed up."],
      slop: ["We showed up late."],
    }),
    final("4 pm. Which do you tackle first?", {
      hot: ["Our biggest customer is quietly upset."],
      sre: ["The same bug is back. Third time."],
    }),
    final("Five minutes with Max, the CEO. What do you ask?", {
      hot: ["Can you intro me to our dream customer?"],
      adult: ["What are we cutting?"],
    }),
    final("One hour before launch.", {
      slop: ["Ship the thing everyone asked for."],
      sre: ["Fix the thing everyone works around."],
    }),
    final("Launch went fine. Monday you…", {
      slop: ["Start the next thing."],
      adult: ["Figure out what actually worked."],
    }),
    final("Which meeting do you take over?", {
      sre: ["The third outage review this month."],
      adult: ["The budget meeting with no numbers."],
    }),
  ];
  const total = questions.length + 1;
  function round(i, answers) {
    const q = questions[i];
    return q?.branches ? q.branches[answers[0]] : q;
  }
  function credits(answers, i) {
    const answer = answers[i];
    if (i === total - 1) return [[answer, 3]];
    const q = round(i, answers);
    return q.kind === "confess"
      ? [[q.role, answer ? 2 : -1]]
      : Object.entries(q.choices[answer].weights);
  }
  function standings(answers) {
    const points = { hot: 0, slop: 0, sre: 0, adult: 0 },
      latest = { ...points };
    answers.forEach((answer, i) => {
      for (const [key, n] of credits(answers, i)) points[key] += n;
      // A cancellation is evidence against that role. It can't win a tie.
      if (typeof answer === "string" && round(i, answers)?.kind !== "calendar")
        latest[answer] = i + 1;
    });
    const order = ids
      .slice()
      .sort((a, b) => points[b] - points[a] || latest[b] - latest[a]);
    return { order, points };
  }
  function current(answers) {
    if (answers.length === total - 1) {
      const [a, b] = standings(answers).order;
      return finals.find((q) => q.choices[a] && q.choices[b]);
    }
    return round(answers.length, answers);
  }
  const callbacks = {
    slop: {
      slop: "logout took 19 minutes btw",
      sre: "signups are back. logout made the cut",
      adult: "for the record wednesday was your idea",
      hot: "all 50 founding members are still logged in",
    },
    hot: {
      slop: "she quoted you. including “let’s see if this works”",
      hot: "she wants to know when the next dinner is",
      adult: "good news. the first half was off the record",
      sre: "thank god you tried a fresh account first",
    },
    sre: {
      slop: "the google form has 800 rows",
      hot: "everyone wants an invite to our “private beta”",
      sre: "signup works. i could cry",
      adult: "friday. like you said",
    },
    adult: {
      slop: "the countdown hit zero and nothing exploded",
      hot: "the screenshot guy just signed up",
      sre: "the suspicious login was max on jetblue wifi",
      adult: "your correction got more likes than the tweet",
    },
  };
  function epilogue(answers) {
    return {
      kind: "epilogue",
      time: "6:00 PM",
      messages: [
        ["Max", "we’re live 🎉"],
        ["Jo", callbacks[answers[0]][answers[3]]],
      ],
    };
  }
  const blends = {
    hot: {
      slop: [
        "The Rainmaker",
        "You get the yes, then call from the elevator to see if it’s possible.",
      ],
      sre: [
        "The Host",
        "The candidate remembers dinner. You remember their food allergy six months later.",
      ],
      adult: [
        "The Diplomat",
        "You can say the awkward thing and still get invited back.",
      ],
    },
    slop: {
      hot: [
        "The Improviser",
        "You take the meeting to find out what you think.",
      ],
      sre: [
        "The Tinkerer",
        "One of your weekend projects is now load-bearing.",
      ],
      adult: [
        "The Scout",
        "You’ll try anything once. Very little makes it to Tuesday.",
      ],
    },
    sre: {
      slop: [
        "The Mechanic",
        "You took it apart for fun. Now it runs twice as fast.",
      ],
      hot: [
        "The Translator",
        "You fixed onboarding by watching one person get stuck.",
      ],
      adult: [
        "The Architect",
        "Your best work is the 2am page nobody gets anymore.",
      ],
    },
    adult: {
      slop: ["The Producer", "You cut six weeks of work with one question."],
      hot: [
        "The First Call",
        "Everyone calls you before they tell their manager.",
      ],
      sre: [
        "The Underwriter",
        "You found the million-dollar assumption hiding in cell G43.",
      ],
    },
  };
  const roasts = {
    slop: [
      "Your side projects have side projects.",
      "Close one tab. Ship what’s in it.",
    ],
    sre: [
      "You gave a disposable fork a warranty.",
      "Let the spreadsheet live until Friday.",
    ],
    hot: [
      "The entire company runs on your DMs.",
      "Put one decision in the doc.",
    ],
    adult: [
      "Your raised eyebrow just killed a feature.",
      "Let Priya run the experiment.",
    ],
  };
  function tell(answers, id) {
    // Prefer a matching admission. The screen and review are always literal quotes.
    const guilty = [1, 5, 8, 11].filter((i) => answers[i]);
    const pick =
      guilty.find((i) => questions[i].role === id) ??
      (answers[9] === id ? 9 : answers[10] === id ? 10 : (guilty[0] ?? 9));
    const q = questions[pick];
    if (q.kind === "confess") return ["Guilty", q.prompt];
    return [
      pick === 9 ? "Your screen" : "Your review",
      q.choices[answers[pick]].text,
    ];
  }
  const smoothSpread = 7,
    smoothFloor = 2;
  function verdict({ order, points }) {
    return points[order[3]] >= smoothFloor &&
      points[order[0]] - points[order[3]] <= smoothSpread
      ? "smooth"
      : order[0];
  }
  function result(answers) {
    const stats = standings(answers);
    const [leader, runner] = stats.order;
    const id = verdict(stats),
      smooth = id === "smooth";
    const [context, line] = tell(answers, id);
    const [subtype, mix] = smooth
      ? ["Smooth", "To be spiky in all things is to be smooth."]
      : blends[leader][runner];
    const [blind, experiment] = smooth
      ? ["Pick one.", ""]
      : roasts[answers[10]];
    return {
      ...stats,
      id,
      runner,
      context,
      line,
      subtype,
      mix,
      blind,
      experiment,
    };
  }
  return {
    roles,
    ids,
    questions,
    finals,
    total,
    day,
    current,
    credits,
    standings,
    epilogue,
    verdict,
    result,
    smoothSpread,
    smoothFloor,
  };
})();
if (typeof module !== "undefined") module.exports = game;
