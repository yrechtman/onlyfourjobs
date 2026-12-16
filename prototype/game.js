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
  // Friday: the launch email. Every function sends one, so it isn't an eng test.
  // Fix a mistake (SRE), cut a risky claim (Adult), add a personal line (Hot
  // Person), or add an extra and hit send (Slop Cannon). Nothing is labeled.
  const email = [
    { role: "sre", kind: "fix", text: "Hi {first_name},", fixed: "Hi Dana," },
    {
      role: "sre",
      kind: "fix",
      text: "Were thrilled to finally share this.",
      fixed: "We’re thrilled to finally share this.",
    },
    {
      role: "adult",
      kind: "cut",
      text: "It’s guaranteed to 10x your revenue.",
    },
    {
      role: "sre",
      kind: "fix",
      text: "See it in action: [link]",
      fixed: "See it in action: onlyfour.app/demo",
    },
    {
      role: "adult",
      kind: "cut",
      text: "Honestly? Better than Salesforce in every way.",
    },
    { role: "adult", kind: "cut", text: "Free forever.*" },
    {
      role: "hot",
      kind: "add",
      text: "Huge thanks to our first 50 customers. You made this.",
    },
    { role: "slop", kind: "add", text: "👀 v2 is already in the works." },
    {
      role: "hot",
      kind: "add",
      text: "Shoutout to Priya, who built most of this.",
    },
    {
      role: "slop",
      kind: "add",
      text: "📎 Attach the demo I recorded this morning",
    },
    { role: "hot", kind: "add", text: "P.S. Hit reply. I read every one." },
    { role: "slop", kind: "send", text: "Send it" },
  ];
  const feed = () => email;
  const chaos = {
    kind: "chaos",
    prompt: "The launch email goes to 4,812 customers.",
    seconds: 25,
    to: "All customers (4,812)",
    subject: "We’re live!!",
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
    if (q.kind === "chaos") return { ...chaos, feed: feed() };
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
    const c = answers[13] || { handled: {}, shown: {}, taps: [] };
    const handled = ids.reduce((n, id) => n + (c.handled[id] || 0), 0);
    // Sending counts toward Slop Cannon but isn't an edit.
    const sent = !!c.sent;
    const edits = handled - (sent ? 1 : 0);
    return { handled, edits, sent, c };
  }
  // What each job did to the email, for the award and the receipts.
  const desks = {
    hot: ["adding", "added", "personal line"],
    slop: ["adding", "added", "last-minute extra"],
    sre: ["fixing", "fixed", "typo"],
    adult: ["cutting", "cut", "risky claim"],
  };
  const did = (c, id) =>
    (c.handled[id] || 0) - (id === "slop" && c.sent ? 1 : 0);
  // The award reads your week back to you. It only claims what was recorded.
  function award(answers, signals = {}) {
    const { edits, sent, c } = launch(answers);
    const guilty = [1, 5, 8, 11].every((i) => answers[i] === true);
    const slow = (answers[7] || []).filter((x) => !x).length;
    const habit = habits(answers, signals).map(([, , tag]) => tag);
    if (guilty) return "pleading guilty to literally everything";
    if (sent && edits === 0) return "hitting send without reading it";
    if (!sent && edits === 0)
      return "letting max send the launch email for you";
    if (edits >= 10) return "touching every line of the launch email";
    if (!c.handled.adult && c.shown?.adult)
      return "promising 4,812 customers 10x revenue";
    if (habit.includes("undo")) return "changing your mind on the record";
    if ((signals.nudged || 0) >= 2)
      return "making max say “hello??” " + signals.nudged + " times";
    if (habit.includes("slow")) return "taking your sweet time";
    if (habit.includes("fast")) return "replying before anyone finished typing";
    if (slow >= 3) return "freezing during the speed round";
    const top = ids.slice().sort((a, b) => did(c, b) - did(c, a))[0];
    const n = did(c, top),
      [verb, , noun] = desks[top];
    const all = n === c.shown?.[top] - (top === "slop" ? 1 : 0) ? "all " : "";
    return verb + " " + all + count(n, noun) + " to the launch email";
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
    const { edits, sent, c } = launch(answers);
    const sub = !c.handled.adult
      ? "The launch email promised 4,812 customers 10x revenue."
      : !c.handled.sre
        ? "The launch email opened with “Hi {first_name},”"
        : (c.handled.hot || 0) >= 2
          ? "Customers called the launch email “weirdly personal.”"
          : "The launch email went out with " +
            count(edits, "last-minute edit") +
            (sent ? "." : ", on a timer.");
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
        const n = did(answer, id);
        const [, past, noun] = desks[id];
        if (n)
          found.push([
            Math.min(n, 3) + (answer.first === id ? 1 : 0),
            i,
            "Launch email: " + past + " " + count(n, noun),
          ]);
        else if (id === "slop" && answer.first === "slop" && answer.sent)
          found.push([2, i, "Launch email: hit send before anything else"]);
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
  // Pop-culture shapes on the same four axes: hot, slop, sre, adult.
  // Each result gets whoever's shape is closest to the player's star plot.
  // People the author would quote. Shapes are hot, slop, sre, adult.
  const comps = [
    [
      "Samantha Jones",
      "Sex and the City",
      [10, 7, 1, 2],
      "Closes the deal before anyone drafts the pitch.",
    ],
    [
      "Carrie Bradshaw",
      "Sex and the City",
      [7, 10, 1, 1],
      "Finds out what she thinks by writing it on deadline.",
    ],
    [
      "Charlotte York",
      "Sex and the City",
      [9, 1, 6, 6],
      "Remembers everyone’s birthday and plans the party.",
    ],
    [
      "Miranda Hobbes",
      "Sex and the City",
      [2, 2, 8, 10],
      "Reads the contract. Wins the argument.",
    ],
    [
      "Dennis Reynolds",
      "Always Sunny",
      [10, 3, 7, 0],
      "Has a system for everything. It’s called the D.E.N.N.I.S. System.",
    ],
    [
      "Charlie Kelly",
      "Always Sunny",
      [2, 10, 6, 0],
      "Wildcard ideas by day. Charlie work by night.",
    ],
    [
      "Liz Lemon",
      "30 Rock",
      [3, 7, 3, 10],
      "Keeps the show on the air, one cut at a time.",
    ],
    [
      "Gob Bluth",
      "Arrested Development",
      [4, 10, 0, 0],
      "Every launch is an illusion. Some of them even work.",
    ],
    [
      "Michael Bluth",
      "Arrested Development",
      [8, 8, 8, 8],
      "Holds the whole family business together. Every job is his job.",
    ],
    [
      "Peter Sullivan",
      "Margin Call",
      [1, 2, 10, 7],
      "Ran the numbers nobody checked. Found the hole.",
    ],
    [
      "Cobb",
      "Inception",
      [3, 9, 2, 7],
      "Improvises inside a plan only he understands.",
    ],
    [
      "Danny Ocean",
      "Ocean’s Eleven",
      [10, 3, 3, 8],
      "Charms the room. Already knows how it ends.",
    ],
    [
      "Basher Tarr",
      "Ocean’s Eleven",
      [2, 7, 10, 1],
      "Said the job needed a pinch. Built the pinch.",
    ],
    [
      "Samwise Gamgee",
      "Lord of the Rings",
      [6, 1, 10, 4],
      "Can’t carry it for you, but can carry you.",
    ],
    [
      "Gandalf",
      "Lord of the Rings",
      [7, 2, 3, 10],
      "Arrives precisely when he means to. Says the hard thing.",
    ],
  ].map(([name, from, shape, why]) => ({
    name,
    from,
    why,
    shape: Object.fromEntries(ids.map((id, i) => [id, shape[i]])),
  }));
  // Cosine similarity on the plotted shape. Negative scores plot at zero.
  function comp(points) {
    const v = ids.map((id) => Math.max(0, points[id]));
    const norm = (a) => Math.hypot(...a) || 1;
    let best = comps[0],
      top = -1;
    for (const c of comps) {
      const w = ids.map((id) => c.shape[id]);
      const sim = v.reduce((n, x, i) => n + x * w[i], 0) / (norm(v) * norm(w));
      if (sim > top) ((top = sim), (best = c));
    }
    return best;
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
      comp: comp(stats.points),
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
    comps,
    comp,
    smoothSpread,
    smoothFloor,
  };
})();
if (typeof module !== "undefined") module.exports = game;
