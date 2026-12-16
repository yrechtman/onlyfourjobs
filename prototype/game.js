// Choice keys name the main instinct. Weights hide it: most replies count toward two jobs.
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
  // Monday to Friday. Friday holds the final call and the launch itself.
  const schedule = "MMMTTTWWWHHHFF";
  const names = {
    M: "Monday",
    T: "Tuesday",
    W: "Wednesday",
    H: "Thursday",
    F: "Friday",
  };
  const day = (i) => names[schedule[Math.min(i, schedule.length - 1)]];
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
  // Tuesday: two replies per crisis. Each one counts toward two jobs.
  const followup = {
    slop: chat(
      "The Wednesday build",
      "9:14 AM",
      [
        ["Jo", "so the wednesday build is… live?"],
        ["Max", "people are signing up. there’s no logout button"],
      ],
      {
        slop: ["logout in 20 min. keep going", { slop: 2, hot: 1 }],
        sre: [
          "freeze signups. it’s held together with tape",
          { sre: 2, adult: 1 },
        ],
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
        hot: ["i know her. she came to our last dinner", { hot: 2, slop: 1 }],
        adult: ["what’s on the record?", { adult: 2, sre: 1 }],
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
        sre: ["give me tonight. i’ll fix it for good", { sre: 2, adult: 1 }],
        slop: ["skip signup. google form for now", { slop: 2, hot: 1 }],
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
        hot: ["i’ll dm the guy who posted it", { hot: 2, slop: 1 }],
        sre: ["let me check the login history first", { sre: 2, adult: 1 }],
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
    adult: ["what does it cost us in a year?", { adult: 2, sre: 1 }],
    slop: ["prototype in their hands tonight", { slop: 2, hot: 1 }],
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
  // Six gut calls, about two seconds each. Every pair of jobs meets once.
  const speed = {
    kind: "speed",
    prompt: "Speed round. Don’t think.",
    seconds: 4,
    pairs: [
      { slop: "Demo", adult: "Doc" },
      { hot: "Dinner", sre: "Dashboard" },
      { slop: "Workaround", sre: "Root cause" },
      { hot: "Yes, and", adult: "No, but" },
      { slop: "Build it", hot: "Pitch it" },
      { sre: "Runbook", adult: "Gut call" },
    ],
  };
  // The laptop pits your second and third strongest jobs, so it settles the blend.
  const laptops = {
    sre: "Datadog’s been green for 11 days. You don’t trust it.",
    hot: "Calendar, LinkedIn and a group chat called “launch party 🔥”",
    slop: "Cursor, three terminals and localhost:3000 saying “test test test”",
    adult: "A doc with 40 comments. 38 are yours.",
  };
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
    {
      ...options("react", "React to Max", {
        hot: ["🔥", { hot: 2, slop: 1 }],
        slop: ["🫡", { slop: 2, sre: 1 }],
        sre: ["👀", { sre: 2, hot: 1 }],
        adult: ["🤔", { adult: 2, sre: 1 }],
      }),
      time: "4:20 PM",
      messages: [
        ["Max", "WE’RE ON THE FRONT PAGE OF HACKER NEWS"],
        ["Jo", "top comment: “this is just a spreadsheet”"],
      ],
    },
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
    { branches: deals },
    speed,
    confess("slop", "I’ve built a demo to win an argument."),
    { kind: "screen" },
    options("review", "Your manager’s one note this quarter?", {
      hot: ["Everyone loves you. Where’s the doc?"],
      adult: ["You’re allowed to say yes."],
      sre: ["Not everything has to last forever."],
      slop: ["Finish things before starting new things."],
    }),
    confess("adult", "I’ve killed a project I fought to start."),
    { kind: "final" },
    { kind: "chaos" },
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
  // Launch chaos: notifications arrive in rounds of four, one per job, in a fixed order.
  const pings = {
    hot: [
      ["Mentions", "@dana: wait is this live??"],
      ["Mentions", "@vc_guy: who’s the founder? let’s talk"],
      ["Recruiting", "three candidates applied in the last hour"],
      ["Mentions", "@sarah: my whole team wants in"],
      ["Priya", "can i post about this on linkedin?"],
    ],
    slop: [
      ["Sam", "can we add dark mode real quick"],
      ["Sam", "customer wants CSV export. today?"],
      ["Max", "what if the logo spun"],
      ["Jo", "can you add a waitlist counter"],
      ["Sam", "demo in 1 hr. can it do SSO"],
    ],
    sre: [
      ["pagerbot", "502s on /signup"],
      ["pagerbot", "p95 latency 4.2s"],
      ["pagerbot", "prod-db disk at 97%"],
      ["pagerbot", "queue backed up: 12k jobs"],
      ["pagerbot", "cert expires in 2 days"],
    ],
    adult: [
      ["Legal", "did anyone check the terms page?"],
      ["Finance", "who approved $4k in ads?"],
      ["Priya", "should we be promising that?"],
      ["Jo", "are we announcing pricing or not"],
      ["Legal", "is that a real customer logo?"],
    ],
  };
  const rounds = [
    ["sre", "hot", "slop", "adult"],
    ["slop", "adult", "sre", "hot"],
    ["hot", "sre", "adult", "slop"],
    ["adult", "slop", "hot", "sre"],
    ["sre", "hot", "adult", "slop"],
  ];
  // One ping per Tuesday outcome, so the launch remembers your week.
  const echoes = {
    slop: {
      slop: ["sre", "pagerbot", "logout endpoint: 500"],
      sre: ["hot", "Mentions", "@jen: when do signups reopen??"],
    },
    hot: {
      hot: [
        "hot",
        "Mentions",
        "@reporter: piece goes live at 6. one more quote?",
      ],
      adult: ["adult", "Legal", "she wants to quote the off-record part"],
    },
    sre: {
      sre: ["sre", "pagerbot", "signup error rate back to 0.1%"],
      slop: ["slop", "Sam", "the google form just hit 800 rows"],
    },
    adult: {
      hot: ["hot", "Mentions", "@screenshot_guy: ok this is actually cool"],
      sre: ["sre", "pagerbot", "new login: JetBlue Wi-Fi (Max)"],
    },
  };
  function feed(answers) {
    const items = [];
    rounds.forEach((order, r) =>
      order.forEach((role) => {
        const [from, text] = pings[role][r];
        items.push({ role, from, text });
      }),
    );
    const echo = echoes[answers[0]]?.[answers[3]];
    if (echo) {
      const [role, from, text] = echo;
      items.splice(1, 0, { role, from, text });
    }
    return items;
  }
  const chaos = {
    kind: "chaos",
    prompt: "We’re live. Handle what you can.",
    seconds: 15,
    every: 0.7,
  };
  const total = questions.length;
  // Resolve round i from the standings so far. The laptop and the final adapt.
  function resolve(i, answers, order) {
    const q = questions[i];
    if (!q) return null;
    if (q.branches) return q.branches[answers[0]];
    if (q.kind === "screen") {
      const [, second, third] = order;
      return options("screen", "Your laptop right now. Closest match?", {
        [second]: [laptops[second]],
        [third]: [laptops[third]],
      });
    }
    if (q.kind === "final")
      return finals.find((f) => f.choices[order[0]] && f.choices[order[1]]);
    if (q.kind === "chaos") return { ...chaos, feed: feed(answers) };
    return q;
  }
  function tally(entries) {
    const sum = {};
    for (const [k, n] of entries) sum[k] = (sum[k] || 0) + n;
    return Object.entries(sum).filter(([, n]) => n);
  }
  function score(q, answer) {
    if (q.kind === "confess") return [[q.role, answer ? 2 : -1]];
    if (q.kind === "final") return [[answer, 3]];
    if (q.kind === "speed")
      return tally(answer.filter(Boolean).map((id) => [id, 1]));
    if (q.kind === "chaos")
      return tally(
        ids.map((id) => [
          id,
          Math.min(answer.handled[id] || 0, 3) + (answer.first === id ? 1 : 0),
        ]),
      );
    return Object.entries(q.choices[answer].weights);
  }
  const rank = (points, latest) =>
    ids.slice().sort((a, b) => points[b] - points[a] || latest[b] - latest[a]);
  // One pass through the week. Each round sees only the answers before it.
  function replay(answers) {
    const points = { hot: 0, slop: 0, sre: 0, adult: 0 },
      latest = { ...points },
      rounds = [];
    answers.forEach((answer, i) => {
      const q = resolve(i, answers, rank(points, latest));
      rounds.push(q);
      for (const [key, n] of score(q, answer)) points[key] += n;
      // Only a deliberate positive pick breaks ties. Canceled meetings never do.
      if (typeof answer === "string" && q.kind !== "calendar")
        latest[answer] = i + 1;
      // Inside a timed round, each tap is more recent than the one before it.
      const taps =
        q.kind === "speed"
          ? answer
          : q.kind === "chaos"
            ? answer.taps || [answer.first]
            : [];
      taps.forEach((id, k) => {
        if (id) latest[id] = i + 1 + (k + 1) / 100;
      });
    });
    return { points, latest, rounds };
  }
  function current(answers) {
    const { points, latest } = replay(answers);
    return resolve(answers.length, answers, rank(points, latest));
  }
  function credits(answers, i) {
    return score(replay(answers.slice(0, i + 1)).rounds[i], answers[i]);
  }
  // How you play counts a little. Nothing on screen says it is being measured.
  function habits(answers, signals = {}) {
    const out = [];
    const times = (signals.ms || []).filter((n) => n > 0).sort((a, b) => a - b);
    const median = times.length ? times[Math.floor(times.length / 2)] : null;
    if (median !== null && median < 2500) out.push(["slop", 1, "fast"]);
    if ((median !== null && median > 7000) || (signals.nudged || 0) >= 2)
      out.push(["adult", 1, "slow"]);
    if ((signals.undos || 0) >= 2) out.push(["sre", 1, "undo"]);
    return out;
  }
  function standings(answers, signals) {
    const { points, latest } = replay(answers);
    for (const [key, n] of habits(answers, signals)) points[key] += n;
    return { order: rank(points, latest), points };
  }
  const callbacks = {
    slop: {
      slop: "logout took 19 minutes btw",
      sre: "signups are back. logout made the cut",
    },
    hot: {
      hot: "she wants to know when the next dinner is",
      adult: "good news. the first half was off the record",
    },
    sre: {
      slop: "the google form has 10,000 rows",
      sre: "signup works. i could cry",
    },
    adult: {
      hot: "the screenshot guy just signed up",
      sre: "the suspicious login was max on jetblue wifi",
    },
  };
  const headlines = {
    slop: {
      slop: "Startup launches two days early. Logout button arrives 19 minutes later.",
      sre: "Startup launches two days early, then pauses signups to find more tape",
    },
    hot: {
      hot: "Launch story written by reporter who “came to a dinner once”",
      adult: "Startup launch coverage contains nothing anyone regrets",
    },
    sre: {
      slop: "Startup launches with a Google Form. It works.",
      sre: "Startup launches a day late. Signup works on the first try.",
    },
    adult: {
      hot: "Man who posted “hack” screenshot is now a paying customer",
      sre: "Startup’s “breach” traced to CEO on JetBlue Wi-Fi",
    },
  };
  const count = (n, word) => n + " " + word + (n === 1 ? "" : "s");
  function launch(answers) {
    const c = answers[13] || { handled: {}, shown: {} };
    const handled = ids.reduce((n, id) => n + (c.handled[id] || 0), 0);
    const shown = ids.reduce((n, id) => n + (c.shown?.[id] || 0), 0);
    return { handled, missed: Math.max(0, shown - handled), c };
  }
  // The award reads your week back to you. It only claims what was recorded.
  const desks = {
    hot: ["answering", "dm"],
    slop: ["taking", "feature request"],
    sre: ["fixing", "alert"],
    adult: ["fielding", "hard question"],
  };
  function award(answers, signals = {}) {
    const { handled, missed, c } = launch(answers);
    const guilty = [1, 5, 8, 11].every((i) => answers[i] === true);
    const alerts = (c.shown?.sre || 0) - (c.handled.sre || 0);
    const slow = (answers[7] || []).filter((x) => !x).length;
    const habit = habits(answers, signals).map(([, , tag]) => tag);
    if (guilty) return "pleading guilty to literally everything";
    if (handled >= 14) return "answering " + handled + " things in 15 seconds";
    if (handled === 0) return "watching the entire launch like a movie";
    if (alerts >= 4 && !c.handled.sre)
      return "ignoring " + alerts + " error alerts with a straight face";
    if (habit.includes("undo")) return "changing your mind on the record";
    if ((signals.nudged || 0) >= 2)
      return "making max say “hello??” " + signals.nudged + " times";
    if (habit.includes("slow")) return "taking your sweet time";
    if (habit.includes("fast")) return "replying before anyone finished typing";
    if (slow >= 3) return "freezing during the speed round";
    const top = ids
      .slice()
      .sort((a, b) => (c.handled[b] || 0) - (c.handled[a] || 0))[0];
    const n = c.handled[top],
      [verb, noun] = desks[top];
    const all = n === c.shown?.[top] ? "all " : "";
    return (
      verb +
      " " +
      all +
      count(n, noun) +
      " mid-launch" +
      (missed ? ". and letting " + count(missed, "thing") + " slide" : "")
    );
  }
  function epilogue(answers, signals) {
    return {
      kind: "epilogue",
      time: "6:00 PM",
      messages: [
        ["Max", "we’re live 🎉"],
        ["Jo", callbacks[answers[0]][answers[3]]],
        ["Max", "retro award goes to you"],
        ["Jo", "for " + award(answers, signals) + " 🏆"],
      ],
    };
  }
  function headline(answers) {
    const { handled, missed } = launch(answers);
    const sub = !handled
      ? "One employee reportedly watched the whole thing."
      : missed > handled
        ? "Sources say one employee handled " +
          count(handled, "thing") +
          " and let " +
          missed +
          " slide."
        : "Sources say one employee handled " +
          count(handled, "thing") +
          " at once.";
    return [headlines[answers[0]][answers[3]], sub];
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
      sre: ["The Tinkerer", "One of your weekend projects now runs payroll."],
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
  // Card two: who you are, and three things from your week that prove it.
  const cores = {
    hot: "People do things because you asked.",
    slop: "You’d rather show it than explain it.",
    sre: "You fix it once so nobody fixes it again.",
    adult: "You’re the call people make before they decide.",
    smooth: "You can do all four. That’s the problem.",
  };
  const pairings = {
    hot: "Best with an SRE. They make your promises true.",
    sre: "Best with a Hot Person. They make people care.",
    slop: "Best with an Adult. They ask why before you ship.",
    adult: "Best with a Slop Cannon. They ship before you ask why.",
    smooth: "Best with anyone. Then pick a lane.",
  };
  const said = {
    chat: (t) => "You said “" + t + "”",
    react: (t) => "You reacted " + t + " to Hacker News",
    screen: (t) => "Your laptop: " + t,
    review: (t) => "Your manager: “" + t + "”",
    final: (t) => "On launch day you picked “" + t + "”",
  };
  // Only answers that scored for this job, strongest first.
  function receipts(answers, id) {
    const found = [];
    const { rounds } = replay(answers);
    answers.forEach((answer, i) => {
      const q = rounds[i];
      if (q.kind === "confess") {
        if (answer && q.role === id)
          found.push([2, i, "Guilty: “" + q.prompt + "”"]);
      } else if (q.kind === "speed") {
        const won = answer
          .map((x, k) => [x, q.pairs[k]])
          .filter(([x]) => x === id)
          .map(([x, pair]) => {
            const other = Object.keys(pair).find((key) => key !== x);
            return "“" + pair[x] + "” over “" + pair[other] + "”";
          });
        if (won.length)
          found.push([
            won.length,
            i,
            "Speed round: " + won.slice(0, 2).join(", "),
          ]);
      } else if (q.kind === "chaos") {
        const n = answer.handled[id] || 0;
        const [verb, noun] = desks[id];
        if (n)
          found.push([
            Math.min(n, 3) + (answer.first === id ? 1 : 0),
            i,
            "At launch: " +
              verb +
              " " +
              count(n, noun) +
              (answer.first === id ? ", first" : ""),
          ]);
      } else if (q.kind !== "calendar" && typeof answer === "string") {
        const { text, weights } = q.choices[answer];
        if ((weights[id] || 0) > 0 && said[q.kind])
          found.push([weights[id], i, said[q.kind](text)]);
      }
    });
    return found
      .sort((a, b) => b[0] - a[0] || a[1] - b[1])
      .slice(0, 3)
      .map(([, , line]) => line);
  }
  const smoothSpread = 7,
    smoothFloor = 4;
  function verdict({ order, points }) {
    return points[order[3]] >= smoothFloor &&
      points[order[0]] - points[order[3]] <= smoothSpread
      ? "smooth"
      : order[0];
  }
  function result(answers, signals) {
    const stats = standings(answers, signals);
    const [leader, runner] = stats.order;
    const id = verdict(stats),
      smooth = id === "smooth";
    const [line, sub] = headline(answers);
    const [subtype, mix] = smooth
      ? ["Smooth", "To be spiky in all things is to be smooth."]
      : blends[leader][runner];
    const [blind, experiment] = smooth
      ? ["Pick one.", ""]
      : roasts[answers[10]];
    const core = cores[id],
      pairing = pairings[id],
      proof = receipts(answers, leader);
    return {
      ...stats,
      id,
      runner,
      context: "Friday, 6 PM",
      line,
      sub,
      subtype,
      mix,
      blind,
      experiment,
      core,
      pairing,
      receipts: proof,
      habits: habits(answers, signals),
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
    habits,
    standings,
    epilogue,
    headline,
    verdict,
    result,
    smoothSpread,
    smoothFloor,
  };
})();
if (typeof module !== "undefined") module.exports = game;
