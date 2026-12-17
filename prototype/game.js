// Choice keys name the main instinct. Weights hide it: most replies count toward two jobs.
// Recreate the original paths only for old share codes and in-progress runs.
function createGame(version = 7) {
  const legacy = version === 3;
  const guilty = legacy ? 2 : 3;
  const speedPoints = (n) => legacy ? n : Math.min(n, 2);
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
        ["Jo", "we opened the link for 10 testers. it got out"],
        ["Max", "80 signups a minute. nobody can log out"],
      ],
      {
        slop: ["give me 20 min. leave it live", { slop: 2, hot: 1 }],
        sre: [
          "pause signups. i’ll email the 600",
          { sre: 2, adult: 1 },
        ],
      },
    ),
    hot: chat(
      "The reporter",
      "9:14 AM",
      [
        ["Max", "a reporter joined your waitlist"],
        ["Jo", "she files in 15 min. the demo still runs on my laptop"],
      ],
      {
        hot: ["i know her from dinner. screen share now", { hot: 2, slop: 1 }],
        adult: ["off the record until she can try it", { adult: 2, sre: 1 }],
      },
    ),
    sre: chat(
      "The signup problem",
      "9:14 AM",
      [
        ["Jo", "your test broke signup at 200"],
        ["Max", "600 invites go out tomorrow at 9"],
      ],
      {
        sre: ["i’ll stay up. rerun the test at 8", { sre: 2, adult: 1 }],
        slop: ["google form. i’ll add all 600 by hand", { slop: 2, hot: 1 }],
      },
    ),
    adult: chat(
      "The deleted tweet",
      "9:14 AM",
      [
        ["Max", "deleted it. now there’s a screenshot"],
        ["Jo", "the guy who posted it says we got hacked. customers are calling"],
      ],
      {
        hot: ["i’ll dm him now. get a correction", { hot: 2, slop: 1 }],
        sre: ["give me ten. i want the login history", { sre: 2, adult: 1 }],
      },
    ),
  };
  const leads = {
    hot: "your replies got us a lead",
    slop: "someone tried the early build",
    sre: "one of the 600 called",
    adult: "that screenshot got us a lead",
  };
  const deal = chat("The $100k feature", "3:42 PM", [], {
    adult: ["keep the free plan. counter with monday", { adult: 2, sre: 1 }],
    slop: ["cut the free plan. i’ll build the export", { slop: 2, hot: 1 }],
  });
  const deals = Object.fromEntries(
    ids.map((id) => [
      id,
      {
        ...deal,
        messages: [
          ["Jo", leads[id] + ". $100k if we ship their custom export friday"],
          ["Max", "we’d have to drop the free plan. we promised it to 600 people"],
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
    sre: "A spreadsheet that runs half the company. Don’t touch column F.",
    hot: "Calendar, LinkedIn and a group chat called “launch party 🔥”",
    slop: legacy
      ? "Cursor, three terminals and localhost:3000 saying “test test test”"
      : "A working demo you started during the meeting about the demo.",
    adult: "A doc with 40 comments. 38 are yours.",
  };
  // The path doubles as the answer key. A prefix selects the next problem.
  // Keep the order stable so old links replay the same decisions.
  const party = {
    kind: "party",
    prompt: "The launch party",
    scenes: {
      "": {
        place: "Main hall",
        problem: "200 RSVPs. Eight people here. The photographer’s early.",
        moves: [["Text everyone I know", "hot"], ["Move to a smaller room", "sre"]],
      },
      a: {
        place: "Group chat",
        problem: "150 people text back “omw.” You have 24 beers.",
        moves: [["Rush 12 cases at double the price", "slop"], ["Take everyone downstairs. Cash bar.", "adult"]],
      },
      b: {
        place: "Small room",
        problem: "The small room’s packed. Thirty more are in the hall.",
        moves: [["Start a second party in the hall", "slop"], ["Move everyone back to the big room", "adult"]],
      },
      aa: {
        place: "Delivery",
        problem: "The beer’s here. Max’s card just got declined.",
        moves: [["Put it on my card", "slop"], ["Pull Max out of an investor meeting", "adult"]],
      },
      ab: {
        place: "Karaoke bar",
        problem: "It’s karaoke night. Max is singing the pitch deck.",
        moves: [["Join him for the chorus", "hot"], ["Slip the DJ $50 to cut his mic", "adult"]],
      },
      ba: {
        place: "Hallway",
        problem: "The neighbors are at the door. They want the hall quiet.",
        moves: [["Invite them to the party", "hot"], ["Move the crowd to the roof", "sre"]],
      },
      bb: {
        place: "Main hall",
        problem: "You’re back in the big room. The DJ went home.",
        moves: [["Hand Priya the aux cord", "slop"], ["Play my emergency playlist", "sre"]],
      },
    },
    choices: {},
  };
  const endings = {
    aaa: {
      chat: "keep the receipt. seriously",
      award: "personally financing the beer round",
      sub: "The company’s latest round came from an employee’s personal credit card.",
      roast: "You’re an angel investor now. Keep the receipt.",
    },
    aab: {
      chat: "can someone come sign for this beer",
      award: "making max pay for his own launch",
      sub: "CEO leaves investor meeting to explain credit limit to delivery guy.",
      roast: "You got the founder involved in last-mile delivery.",
    },
    aba: {
      chat: "we got an encore??",
      award: "singing backup on the revenue slide",
      sub: "The crowd called for an encore of slide 12. Nobody has ever done that before.",
      roast: "You gave the pitch deck a chorus. People actually remembered it.",
    },
    abb: {
      chat: "why did my mic cut out",
      award: "paying the dj to mute our ceo",
      sub: "The DJ earned $50 for ending the pitch. The board wants his number.",
      roast: "You found the one person who could get Max to wrap up.",
    },
    baa: {
      chat: "the neighbors are doing shots with jo",
      award: "turning a noise complaint into two new friends",
      sub: "The neighbors withdrew their complaint and requested a louder song.",
      roast: "You heard a knock on the door and counted two more guests.",
    },
    bab: {
      chat: "i can hear the roof from the lobby",
      award: "moving the noise complaint up six floors",
      sub: "The hallway is quiet. The entire block can now hear the party.",
      roast: "You fixed the hallway problem for everyone except the neighborhood.",
    },
    bba: {
      chat: "priya just played toxic again",
      award: "promoting priya to head of music",
      sub: "Priya’s first big decision at the company was to play “Toxic” twice.",
      roast: "You gave the new hire full control of the company’s sound.",
    },
    bbb: {
      chat: "is this your 2014 running mix",
      award: "having a backup playlist for this exact emergency",
      sub: "An emergency playlist last updated in 2014 saved the launch party.",
      roast: "You had a disaster recovery plan for the dance floor.",
    },
  };
  for (const [path, ending] of Object.entries(endings)) {
    const moves = [...path].map((letter, k) =>
      party.scenes[path.slice(0, k)].moves[letter === "a" ? 0 : 1]);
    const picks = moves.map(([text]) => text);
    const jobs = moves.map(([, id]) => id);
    const weights = Object.fromEntries(tally(jobs.map((id, i) => [id, i === 2 ? 2 : 1])));
    party.choices[path] = { ...ending, picks, jobs, weights, text: picks.join(" → ") };
  }
  const live = version === 5 ? require("./legacy-demo.cjs") : null;
  const mail = version < 5 ? require("./legacy-email.cjs") : null;
  const questions = [
    chat(
      "Max’s tweet",
      "9:01 AM",
      [
        ["Max", "friday launch. signup’s still held together with tape"],
        ["Jo", "max just tweeted “live wednesday” to 40k people. 600 want in"],
      ],
      {
        slop: ["cut the tour. ship wednesday"],
        hot: ["i’ll turn the replies into a waitlist"],
        sre: ["let me put 600 people through signup", legacy ? { sre: 2, adult: 1 } : { sre: 3 }],
        adult: ["delete it. i’ll take the heat"],
      },
    ),
    confess("hot", legacy
      ? "I’ve picked my outfit based on who’s in the meeting."
      : "I’ve sent the same link to three people with three different pitches."),
    {
      // Preserve the four reaction keys and split weights for recorded runs and agent links.
      ...options("react", version >= 6 ? "The Hacker News thread" : "React to Max", legacy ? {
        hot: ["🔥", { hot: 2, slop: 1 }],
        slop: ["🫡", { slop: 2, sre: 1 }],
        sre: ["👀", { sre: 2, hot: 1 }],
        adult: ["🤔", { adult: 2, sre: 1 }],
      } : {
        hot: [version >= 6 ? "post the side-by-side video" : "🔥", { hot: 1, slop: 1 }],
        slop: [version >= 6 ? "ship an excel import by dinner" : "🫡", { slop: 1, adult: 1 }],
        sre: [version >= 6 ? "ask for their sheet. race it live" : "👀", { sre: 1, hot: 1 }],
        adult: [version >= 6 ? "close the tab. we’ve got a deadline" : "🤔", { adult: 1, sre: 1 }],
      }),
      time: "4:20 PM",
      messages: [
        ["Max", "our demo’s #1 on hacker news"],
        ["Jo", "top comment: “i can do this in excel.” 400 upvotes"],
      ],
    },
    { branches: followup },
    options("calendar", "Your calendar’s full. What do you cancel?", {
      hot: [
        "Coffee with a finalist whose offer expires today",
        { hot: -2 },
        "9 AM",
      ],
      sre: ["Last week’s outage review. You wrote the timeline", { sre: -2 }, "11 AM"],
      slop: ["Hack hour. Your demo’s up first", { slop: -2 }, "2 PM"],
      adult: ["Priya’s first 1:1. You already moved it once", { adult: -2 }, "4 PM"],
    }),
    confess("sre", "I’ve spent a whole day automating a five-minute task."),
    { branches: deals },
    speed,
    confess("slop", "I’ve built a demo to win an argument."),
    { kind: "screen" },
    options("review", "Your manager’s one note this quarter?", {
      hot: ["Everyone loves you. Where’s the doc?"],
      adult: [legacy ? "You’re allowed to say yes." : "Let Priya make the call this time."],
      sre: [legacy ? "Not everything has to last forever." : "You built a system for something we did once."],
      slop: ["Finish things before starting new things."],
    }),
    confess("adult", "I’ve killed a project I fought to start."),
    { kind: "final" },
    mail?.round || live || party,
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
    final(version < 5 ? "Launch went fine. Monday you…" : "It’s almost launch time. What’s on your mind?", {
      slop: [version < 5 ? "Start the next thing." : "What we’re building next."],
      adult: [version < 5 ? "Figure out what actually worked." : "How we’ll know this worked."],
    }),
    final("Which meeting do you take over?", {
      sre: ["The third outage review this month."],
      adult: ["The budget meeting with no numbers."],
    }),
  ];
  const total = questions.length;
  // Resolve round i from the standings so far. The laptop and the final adapt.
  function resolve(i, answers, order) {
    const q = questions[i];
    if (!q) return null;
    if (q.branches) return q.branches[answers[0]];
    if (q.kind === "screen") {
      const [, second, third] = order;
      return options("screen", "Your laptop right now. Closest match?", {
        [second]: [laptops[second], { [second]: legacy ? 3 : 1 }],
        [third]: [laptops[third], { [third]: legacy ? 3 : 1 }],
      });
    }
    if (q.kind === "final")
      return finals.find((f) => f.choices[order[0]] && f.choices[order[1]]);
    return q;
  }
  function tally(entries) {
    const sum = {};
    for (const [k, n] of entries) sum[k] = (sum[k] || 0) + n;
    return Object.entries(sum).filter(([, n]) => n);
  }
  function score(q, answer) {
    if (q.kind === "confess") return [[q.role, answer ? guilty : -1]];
    if (q.kind === "final") return [[answer, 3]];
    if (q.kind === "speed")
      return tally(answer.filter(Boolean).map((id) => [id, 1]))
        .map(([id, n]) => [id, speedPoints(n)]);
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
      if (typeof answer === "string" && q.kind !== "calendar" && q.kind !== "party")
        latest[answer] = i + 1;
      // Inside a multi-step round, each tap is more recent than the one before it.
      const taps =
        q.kind === "party" ? q.choices[answer].jobs :
        q.kind === "speed" ? answer :
        q.kind === "chaos" ? answer.taps || [answer.first] : [];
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
  // The same resolved branches and weights as the score. Only the fictional
  // choices belong here, never the free-text work answer or profile fields.
  function trace(answers) {
    return replay(answers).rounds.map((q, i) => {
      const a = answers[i];
      const entry = {
        round: i + 1, day: day(i), kind: q.kind,
        prompt: q.prompt, points: Object.fromEntries(score(q, a)),
      };
      if (q.kind === "party") {
        const pick = q.choices[a];
        return { ...entry, choice: a, picks: pick.picks.slice(), text: pick.text };
      }
      if (q.kind === "live") {
        const pick = q.choices[a];
        const route = q.routes[pick.route];
        return { ...entry, choice: a, first: route.text, message: route.message, text: pick.text };
      }
      if (q.kind === "chaos")
        return { ...entry, edits: a.edits?.slice() || [], sent: a.sent === true };
      if (q.kind === "speed")
        return { ...entry, picks: a.map((id, k) => id ? q.pairs[k][id] : null) };
      if (q.kind === "confess") return { ...entry, guilty: a, role: q.role };
      return { ...entry, choice: a, text: q.choices[a].text };
    });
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
      sre: "Startup launches two days early. Signups close 80 seconds later.",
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
  // The award reads your week back to you. It only claims what was recorded.
  function award(answers, signals = {}) {
    const guilty = [1, 5, 8, 11].every((i) => answers[i] === true);
    const slow = (answers[7] || []).filter((x) => !x).length;
    const habit = habits(answers, signals).map(([, , tag]) => tag);
    if (guilty) return "pleading guilty to literally everything";
    if (habit.includes("undo")) return "changing your mind on the record";
    if ((signals.nudged || 0) >= 2)
      return "making max say “hello??” " + signals.nudged + " times";
    if (habit.includes("slow")) return "taking your sweet time";
    if (habit.includes("fast")) return "replying before anyone finished typing";
    if (slow >= 3) return "freezing during the speed round";
    return mail ? mail.award(answers) : (live || party).choices[answers[13]].award;
  }
  function epilogue(answers, signals) {
    return {
      kind: "epilogue",
      time: "6:00 PM",
      messages: [
        ["Max", "we’re live 🎉" + (version >= 6 ? " " + party.choices[answers[13]].chat : "")],
        ["Jo", callbacks[answers[0]][answers[3]]],
        ["Max", "retro award goes to you"],
        ["Jo", "for " + award(answers, signals) + " 🏆"],
      ],
    };
  }
  function headline(answers) {
    return [headlines[answers[0]][answers[3]], mail ? mail.subhead(answers) : (live || party).choices[answers[13]].sub];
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
    react: (t) => version >= 6 ? "On Hacker News: “" + t + "”" : "You reacted " + t + " to Hacker News",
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
          found.push([guilty, i, "Guilty: “" + q.prompt + "”"]);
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
            speedPoints(won.length),
            i,
            "Speed round: " + won.slice(0, 2).join(", "),
          ]);
      } else if (q.kind === "party") {
        const pick = q.choices[answer];
        if (pick.weights[id])
          found.push([pick.weights[id], i, "Launch party · " + pick.picks[pick.jobs.lastIndexOf(id)]]);
      } else if (q.kind === "live") {
        const pick = q.choices[answer];
        if (pick.weights[id]) found.push([pick.weights[id], i, "Live demo · " + q.routes[pick.route].text + " → " + pick.text]);
      } else if (q.kind === "chaos") {
        mail.receipt(found, answer, id, i);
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
  // No photo yet, so no card: hold these back rather than show a drawing.
  const held = new Set([
    "Danny Ocean",
    "Rusty Ryan",
    "Basher Tarr",
    "Peter Sullivan",
    "John Tuld",
    "Sam Rogers",
  ]);
  // People the author would quote. Shapes are hot, slop, sre, adult.
  const comps = [
    [
      "Samantha Jones",
      "Sex and the City",
      [10, 7, 1, 3],
      "Closes the deal before anyone drafts the pitch.",
    ],
    [
      "Han Solo",
      "Star Wars",
      [10, 8, 4, 1],
      "Talks his way in. Flies his way out.",
    ],
    [
      "Sterling Archer",
      "Archer",
      [10, 8, 2, 0],
      "All charm, no plan, and somehow the mission works.",
    ],
    [
      "Eames",
      "Inception",
      [10, 6, 3, 3],
      "Becomes whoever the room needs, on the spot.",
    ],
    [
      "Dee Reynolds",
      "Always Sunny",
      [9, 7, 0, 2],
      "Wants the spotlight. Will improvise anything to get it.",
    ],
    [
      "Bill Simmons",
      "The Ringer",
      [10, 7, 2, 4],
      "Built a media company on taste, hustle and the mailbag.",
    ],
    [
      "Dennis Reynolds",
      "Always Sunny",
      [10, 3, 7, 0],
      "Has a system for everything. It’s called the D.E.N.N.I.S. System.",
    ],
    [
      "Rusty Ryan",
      "Ocean’s Eleven",
      [10, 4, 7, 3],
      "Always eating. Always knows who’s on the crew.",
    ],
    [
      "Lana Kane",
      "Archer",
      [10, 2, 8, 4],
      "Best agent in the building, and everyone knows it.",
    ],
    [
      "Carmela Soprano",
      "The Sopranos",
      [10, 1, 6, 5],
      "Runs the house, the dinner and the guilt trip.",
    ],
    [
      "Chris Ryan",
      "The Ringer",
      [10, 2, 7, 4],
      "Makes every guest sound good, every week, right on time.",
    ],
    [
      "Danny Ocean",
      "Ocean’s Eleven",
      [10, 3, 3, 8],
      "Charms the room. Already knows how it ends.",
    ],
    [
      "Aragorn",
      "Lord of the Rings",
      [10, 2, 5, 8],
      "Leads from the front. Waits until it matters.",
    ],
    [
      "Leia",
      "Star Wars",
      [10, 4, 3, 9],
      "Holds the rebellion together and still tells everyone off.",
    ],
    [
      "Lando Calrissian",
      "Star Wars",
      [10, 4, 2, 6],
      "Smooth enough to run a city in the clouds.",
    ],
    [
      "Superman",
      "Justice League",
      [10, 1, 4, 7],
      "Strongest person in the room. Nicest one too.",
    ],
    [
      "Carrie Bradshaw",
      "Sex and the City",
      [7, 10, 1, 1],
      "Finds out what she thinks by writing it on deadline.",
    ],
    [
      "Tracy Jordan",
      "30 Rock",
      [8, 10, 0, 0],
      "No script, no plan, still steals the scene.",
    ],
    [
      "The Flash",
      "Justice League",
      [7, 10, 2, 1],
      "Runs in first and cracks a joke on the way.",
    ],
    [
      "Christopher Moltisanti",
      "The Sopranos",
      [6, 10, 0, 2],
      "Pitches a movie in the middle of the job.",
    ],
    [
      "Pam Poovey",
      "Archer",
      [6, 10, 3, 0],
      "Says the quiet part loud, then wins the bar fight.",
    ],
    [
      "Gob Bluth",
      "Arrested Development",
      [5, 10, 0, 0],
      "Every launch is an illusion. Some of them even work.",
    ],
    [
      "Tobias Fünke",
      "Arrested Development",
      [7, 10, 0, 2],
      "Tries every career at once. Commits to all of them.",
    ],
    [
      "Charlie Kelly",
      "Always Sunny",
      [2, 10, 6, 0],
      "Wildcard ideas by day. Charlie work by night.",
    ],
    [
      "Ariadne",
      "Inception",
      [3, 10, 8, 3],
      "Sketches the maze in a minute, then makes it hold.",
    ],
    [
      "Krieger",
      "Archer",
      [0, 10, 7, 1],
      "Built it in the lab. Don’t ask what else is in the lab.",
    ],
    [
      "Cobb",
      "Inception",
      [3, 10, 2, 7],
      "Improvises inside a plan only he understands.",
    ],
    [
      "Frank Reynolds",
      "Always Sunny",
      [3, 10, 1, 6],
      "Bankrolls every bad idea and somehow comes out ahead.",
    ],
    [
      "Hawkgirl",
      "Justice League",
      [4, 10, 2, 7],
      "Swings first. Asks the right question second.",
    ],
    [
      "Basher Tarr",
      "Ocean’s Eleven",
      [2, 7, 10, 1],
      "Said the job needed a pinch. Built the pinch.",
    ],
    [
      "Chewbacca",
      "Star Wars",
      [3, 7, 10, 2],
      "Fixes the hyperdrive with a wrench and a roar.",
    ],
    [
      "R2-D2",
      "Star Wars",
      [2, 8, 10, 3],
      "Hacks the door and fixes the ship before anyone asks.",
    ],
    [
      "Green Lantern",
      "Justice League",
      [3, 6, 10, 5],
      "Builds whatever the moment needs, out of light.",
    ],
    [
      "Mac",
      "Always Sunny",
      [4, 7, 10, 1],
      "Head of security. Has a protocol, and a backup protocol.",
    ],
    [
      "Samwise Gamgee",
      "Lord of the Rings",
      [6, 1, 10, 4],
      "Can’t carry it for you, but can carry you.",
    ],
    [
      "Kenneth Parcell",
      "30 Rock",
      [8, 2, 10, 3],
      "Knows where everything is and everyone’s name.",
    ],
    [
      "C-3PO",
      "Star Wars",
      [7, 1, 10, 2],
      "Fluent in six million forms of communication. Worried in all of them.",
    ],
    [
      "Mallory Rubin",
      "The Ringer",
      [8, 3, 10, 4],
      "Knows every detail of every universe and makes you care.",
    ],
    [
      "Craig Horlbeck",
      "The Ringer",
      [9, 2, 10, 5],
      "Keeps the show running and everyone in it laughing.",
    ],
    [
      "Cyril Figgis",
      "Archer",
      [6, 2, 10, 3],
      "Keeps the books. Wants to be liked. Gets the books right.",
    ],
    [
      "Miranda Hobbes",
      "Sex and the City",
      [2, 2, 10, 8],
      "Reads the fine print. Wins the argument.",
    ],
    [
      "Arthur",
      "Inception",
      [1, 3, 10, 6],
      "Did the research. Brought the backup plan for the backup plan.",
    ],
    [
      "Peter Sullivan",
      "Margin Call",
      [1, 2, 10, 7],
      "Ran the numbers nobody checked. Found the hole.",
    ],
    [
      "Batman",
      "Justice League",
      [2, 3, 10, 9],
      "Has a contingency plan for everyone on the team.",
    ],
    [
      "Martian Manhunter",
      "Justice League",
      [4, 1, 10, 7],
      "Watches over everyone. Rarely misses a thing.",
    ],
    [
      "Silvio Dante",
      "The Sopranos",
      [3, 2, 10, 5],
      "Runs the club and the numbers. Fixes the problem quietly.",
    ],
    [
      "Liz Lemon",
      "30 Rock",
      [3, 7, 3, 10],
      "Keeps the show on the air, one cut at a time.",
    ],
    [
      "Tony Soprano",
      "The Sopranos",
      [6, 8, 2, 10],
      "Makes the call nobody else will, then moves.",
    ],
    [
      "John Tuld",
      "Margin Call",
      [4, 7, 1, 10],
      "Be first, be smarter, or cheat. He goes first.",
    ],
    [
      "Charlotte York",
      "Sex and the City",
      [8, 1, 4, 10],
      "Has the plan, the manners and the right thing to say.",
    ],
    [
      "Gandalf",
      "Lord of the Rings",
      [7, 2, 3, 10],
      "Arrives precisely when he means to. Says the hard thing.",
    ],
    [
      "Jack Donaghy",
      "30 Rock",
      [8, 4, 1, 10],
      "Mentors everyone, whether they asked or not.",
    ],
    [
      "Lucille Bluth",
      "Arrested Development",
      [6, 1, 2, 10],
      "Judges everyone. Is usually right.",
    ],
    [
      "Malory Archer",
      "Archer",
      [7, 3, 1, 10],
      "Runs the agency. Everyone answers to her, eventually.",
    ],
    ["Yoda", "Star Wars", [6, 2, 5, 10], "Small. Old. Right about everything."],
    [
      "Obi-Wan Kenobi",
      "Star Wars",
      [7, 3, 4, 10],
      "Trains the next one. Knows when to step aside.",
    ],
    [
      "Dr. Melfi",
      "The Sopranos",
      [7, 1, 4, 10],
      "Hears everything. Says the one thing you needed.",
    ],
    [
      "Andy Greenwald",
      "The Ringer",
      [8, 3, 3, 10],
      "The one everyone asks before they pick what to watch.",
    ],
    [
      "Sam Rogers",
      "Margin Call",
      [2, 1, 7, 10],
      "Hates the trade. Makes it anyway. Protects his people.",
    ],
    [
      "Frodo Baggins",
      "Lord of the Rings",
      [5, 2, 6, 10],
      "Takes the job nobody wants and carries it to the end.",
    ],
    [
      "Darth Vader",
      "Star Wars",
      [1, 3, 8, 10],
      "Runs a tight ship. Very tight.",
    ],
    [
      "Michael Bluth",
      "Arrested Development",
      [8, 8, 8, 8],
      "Holds the whole family business together. Every job is his job.",
    ],
    [
      "Wonder Woman",
      "Justice League",
      [9, 8, 9, 8],
      "Warrior, diplomat, engineer, judge. Somehow all at once.",
    ],
  ]
    // Held back until we have a real photo. They never appear on a card.
    .filter(([name]) => !held.has(name))
    .map(([name, from, shape, why]) => {
      const c = {
        name,
        from,
        why,
        shape: Object.fromEntries(ids.map((id, i) => [id, shape[i]])),
      };
      c.type = typeOf(c.shape);
      return c;
    });
  // A shape's type is its two strongest jobs, or Smooth when it's nearly flat.
  function typeOf(shape) {
    const v = ids.map((id) => shape[id]);
    if (Math.max(...v) - Math.min(...v) <= 2) return "smooth";
    const [a, b] = ids.slice().sort((x, y) => shape[y] - shape[x]);
    return a + "/" + b;
  }
  const typeName = (type) =>
    type === "smooth"
      ? "Smooth"
      : blends[type.split("/")[0]][type.split("/")[1]][0];
  // On similar plots, distinguish how people got there. Two tells per
  // character, taken from the existing quiz answers, never the handle.
  function characterTells(answers) {
    const [opener, pitches, thread, crisis, , automate, deal, speed, demo,
      laptop, review, killed, final, party] = answers;
    const [first, social, fix, reply, sell, plan] = speed || [];
    const dinner = social === "hot", dashboard = social === "sre";
    const workaround = fix === "slop", rootCause = fix === "sre";
    const yesAnd = reply === "hot", noBut = reply === "adult";
    const pitch = sell === "hot", build = sell === "slop";
    const runbook = plan === "sre", gut = plan === "adult";
    const doc = first === "adult", show = first === "slop";
    const keepPromise = deal === "adult", takeDeal = deal === "slop";
    const mic = party === "abb", karaoke = party === "aba";
    const invite = party === "baa", backup = party === "bbb";
    const spotlight = thread === "hot" || karaoke;
    const race = thread === "sre";
    const rush = opener === "slop", test = opener === "sre";
    const ownIt = opener === "adult", waitlist = opener === "hot";
    return {
      "Samantha Jones": [takeDeal, dinner],
      "Han Solo": [gut, workaround],
      "Sterling Archer": [show, gut || karaoke],
      "Eames": [pitches, invite || crisis === "hot"],
      "Dee Reynolds": [spotlight, yesAnd],
      "Bill Simmons": [waitlist, pitch],
      "Dennis Reynolds": [pitches, review === "sre"],
      "Lana Kane": [test || race, build],
      "Carmela Soprano": [dinner, noBut],
      "Chris Ryan": [invite || dinner, runbook],
      "Aragorn": [ownIt || test, gut],
      "Leia": [noBut, mic || ownIt],
      "Lando Calrissian": [takeDeal, waitlist],
      "Superman": [keepPromise, invite || crisis === "hot"],
      "Carrie Bradshaw": [dinner, doc || laptop === "adult"],
      "Tracy Jordan": [yesAnd, spotlight || gut],
      "The Flash": [rush, race],
      "Christopher Moltisanti": [takeDeal, pitch],
      "Pam Poovey": [noBut, party === "aaa" || crisis === "hot"],
      "Gob Bluth": [demo, thread === "hot"],
      "Tobias Fünke": [review === "slop", yesAnd],
      "Charlie Kelly": [workaround, party === "bab"],
      "Ariadne": [doc, build],
      "Krieger": [automate, demo],
      "Cobb": [workaround, runbook],
      "Frank Reynolds": [takeDeal, party === "aaa"],
      "Hawkgirl": [rush, gut],
      "Chewbacca": [rootCause, build],
      "R2-D2": [automate, crisis === "slop"],
      "Green Lantern": [demo, laptop === "slop"],
      "Mac": [runbook, test],
      "Samwise Gamgee": [keepPromise, ownIt],
      "Kenneth Parcell": [yesAnd, backup || laptop === "hot"],
      "C-3PO": [pitches, dashboard && pitch],
      "Mallory Rubin": [rootCause, pitch],
      "Craig Horlbeck": [dinner, backup || yesAnd],
      "Cyril Figgis": [laptop === "sre", noBut],
      "Miranda Hobbes": [doc, noBut],
      "Arthur": [backup, runbook],
      "Batman": [test, rootCause],
      "Martian Manhunter": [dashboard, gut],
      "Silvio Dante": [mic || crisis === "sre", workaround],
      "Liz Lemon": [killed, keepPromise],
      "Tony Soprano": [takeDeal || killed, gut],
      "Charlotte York": [dinner, runbook || backup],
      "Gandalf": [gut, final === "adult" && killed],
      "Jack Donaghy": [pitch, party === "bba" || review === "adult"],
      "Lucille Bluth": [noBut, mic],
      "Malory Archer": [ownIt, takeDeal],
      "Yoda": [party === "bba" || laptop === "adult", doc],
      "Obi-Wan Kenobi": [review === "adult", keepPromise],
      "Dr. Melfi": [rootCause, killed],
      "Andy Greenwald": [thread === "hot", dinner],
      "Frodo Baggins": [ownIt, keepPromise],
      "Darth Vader": [killed, noBut],
      "Michael Bluth": [workaround, party === "aaa" || mic],
      "Wonder Woman": [ownIt, keepPromise],
    };
  }
  // Cosine similarity on the plotted shape. Negative scores plot at zero.
  function similar(points, pool = comps, tells) {
    const v = ids.map((id) => Math.max(0, points[id]));
    const norm = (a) => Math.hypot(...a) || 1;
    return pool
      .map((c) => {
        const w = ids.map((id) => c.shape[id]);
        const cosine = v.reduce((n, x, i) => n + x * w[i], 0) / (norm(v) * norm(w));
        // Favor a pattern over a single choice, capped at 0.06. With no answers
        // (including the supporting cast), keep pure plot similarity.
        const hits = tells?.[c.name]?.filter(Boolean).length || 0;
        const bonus = hits === 2 ? 0.06 : hits * 0.015;
        return [cosine + bonus, c];
      })
      .sort((a, b) => b[0] - a[0])
      .map(([, c]) => c);
  }
  // Your match comes from your own type, so the card shows your cluster.
  function comp(points, type, answers) {
    const pool = comps.filter((c) => c.type === type);
    const tells = version >= 6 && answers ? characterTells(answers) : null;
    return similar(points, pool.length ? pool : comps, tells)[0];
  }
  // Everyone else in a character's type, closest first.
  const cluster = (c) =>
    similar(
      c.shape,
      comps.filter((x) => x.type === c.type && x !== c),
    );
  // A flat profile should have neither a weak axis nor a runaway winner.
  // Keep the wider v6 band for old tabs and previously shared decks.
  const smoothSpread = version >= 7 ? 4 : 7,
    smoothLead = version >= 7 ? 2 : smoothSpread,
    smoothFloor = 4;
  function verdict({ order, points }) {
    return points[order[3]] >= smoothFloor &&
      points[order[0]] - points[order[3]] <= smoothSpread &&
      points[order[0]] - points[order[1]] <= smoothLead
      ? "smooth"
      : order[0];
  }
  // Combined scores from the receipts scorer are 0 to 10 per job. Smooth on
  // that scale is untuned: all four close and none weak.
  const combinedSpread = 1,
    combinedFloor = 5;
  function combinedVerdict({ order, points }) {
    return points[order[3]] >= combinedFloor &&
      points[order[0]] - points[order[3]] <= combinedSpread
      ? "smooth"
      : order[0];
  }
  // Keep the quiz, chart and score table on one scale. Preserve tenths
  // until the final average so a fractional GitHub score still counts.
  function profileQuizPoints(quiz) {
    const scale = Math.max(10, ...ids.map((k) => quiz[k]));
    return Object.fromEntries(ids.map((k) => [
      k, Math.max(0, Math.round(100 * quiz[k] / scale) / 10),
    ]));
  }
  function combineProfile(bySource, weights) {
    const keys = Object.keys(bySource);
    const total = keys.reduce((sum, k) => sum + weights[k], 0);
    return Object.fromEntries(ids.map((job) => {
      const tenths = keys.reduce((sum, k) =>
        sum + Math.round(10 * bySource[k][job]) * weights[k], 0);
      return [job, Math.round(tenths / (10 * total))];
    }));
  }
  // Check the raw lead before applying a model response. Reject the entire
  // response on a reversal so its reasons and outlines cannot outlive its scores.
  function acceptsProfile(quiz, combined) {
    const complete = (v) =>
      v && typeof v === "object" && !Array.isArray(v) &&
      Object.keys(v).length === ids.length &&
      ids.every((k) => Object.hasOwn(v, k) && Number.isInteger(v[k]));
    if (!complete(quiz) || !complete(combined) ||
        ids.some((k) => combined[k] < 0 || combined[k] > 10)) return false;

    const byScore = (v) => ids.slice().sort((a, b) => v[b] - v[a]);
    const [leader, runner] = byScore(quiz);
    if (quiz[leader] - quiz[runner] < 4) return true;
    // Before v7 a four-point lead could still be Smooth. Preserve old snapshots.
    if (verdict({ order: byScore(quiz), points: quiz }) === "smooth") return true;
    const order = byScore(combined);
    // A tie or a flat 6/5/5/5 would still lose the clear quiz result.
    return combined[order[0]] > combined[order[1]] &&
      combinedVerdict({ order, points: combined }) === leader;
  }
  // Without combined scores this is exactly the quiz result. With them, every
  // field that depends on the leader is recomputed from the combined vector,
  // and the quiz-only result rides along unchanged.
  function result(answers, signals, combined) {
    const quiz = standings(answers, signals);
    const valid =
      combined &&
      ids.every(
        (k) => Number.isFinite(combined[k]) && combined[k] >= 0 && combined[k] <= 10,
      );
    const stats = valid
      ? (() => {
          const { latest } = replay(answers);
          const points = Object.fromEntries(ids.map((k) => [k, combined[k]]));
          // Ties go to the quiz order, then the latest deliberate pick.
          const order = ids
            .slice()
            .sort(
              (a, b) =>
                points[b] - points[a] ||
                quiz.order.indexOf(a) - quiz.order.indexOf(b) ||
                latest[b] - latest[a],
            );
          return { order, points };
        })()
      : quiz;
    const [leader, runner] = stats.order;
    const id = valid ? combinedVerdict(stats) : verdict(stats),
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
      comp: comp(stats.points, smooth ? "smooth" : leader + "/" + runner, answers),
      habits: habits(answers, signals),
      quiz: { id: verdict(quiz), order: quiz.order, points: quiz.points },
      combined: valid,
    };
  }
  return {
    version,
    roles,
    ids,
    questions,
    finals,
    laptops,
    party,
    total,
    day,
    current,
    credits,
    trace,
    habits,
    standings,
    epilogue,
    headline,
    verdict,
    acceptsProfile,
    profileQuizPoints,
    combineProfile,
    result,
    comps,
    comp,
    cluster,
    typeName,
    smoothSpread,
    smoothLead,
    smoothFloor,
  };
}
// Only server-side consumers need the earlier rules. Avoid creating a second
// question bank on the browser path and on requests for new links.
const game = createGame();
if (typeof module !== "undefined") {
  let previous, v4, v5, v6;
  Object.defineProperty(game, "v6", { get: () => v6 ??= createGame(6) });
  Object.defineProperty(game, "v5", { get: () => v5 ??= createGame(5) });
  Object.defineProperty(game, "v4", { get: () => v4 ??= createGame(4) });
  Object.defineProperty(game, "legacy", {
    get: () => previous ??= createGame(3),
  });
}
if (typeof module !== "undefined") module.exports = game;
