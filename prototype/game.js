// Each option describes an instinct. A player never has to identify their job.
const game = (() => {
  const roles = {
    hot: {
      title: "Hot Person",
      color: "#ff3535",
      ink: "#130e0e",
      trait: "Building trust",
    },
    slop: {
      title: "Slop Cannon",
      color: "#b3fa18",
      ink: "#13150a",
      trait: "Acting fast",
    },
    sre: {
      title: "SRE",
      color: "#1145f4",
      ink: "#f3f9ff",
      trait: "Making it repeatable",
    },
    adult: {
      title: "Adult",
      color: "#ffbb18",
      ink: "#1b1510",
      trait: "Making the call",
    },
  };
  const ids = Object.keys(roles);
  const chat = (subject, messages, choices, context, secondary = {}) => ({
    kind: "chat",
    subject,
    messages,
    choices,
    context,
    secondary,
  });
  const confess = (prompt, role) => ({ kind: "confess", prompt, role });
  const rank = (prompt, choices) => ({ kind: "rank", prompt, choices });
  // In round five speed and rapport overlap, as do judgment and verification.
  const follow = (messages, choices, context) =>
    chat("Launch crew", messages, choices, context, {
      hot: "slop",
      slop: "hot",
      sre: "adult",
      adult: "sre",
    });
  const questions = [
    chat(
      "Launch crew",
      [
        ["Max", "a reporter wants to talk to us"],
        ["Jo", "she’s free right now. you’re up"],
      ],
      {
        slop: "i’ll wing it. put her through",
        hot: "i’ll get her talking first",
        sre: "let me check our numbers first",
        adult: "what headline do we want?",
      },
      "The reporter calls",
    ),
    confess(
      "I can tell who’s going to say yes before the meeting starts.",
      "hot",
    ),
    rank("The meeting’s going in circles. What do you try first?", {
      adult: "Ask what we’re willing to give up",
      sre: "Check the claim we disagree on",
      slop: "Sketch a rough version on the spot",
      hot: "Bring the quietest person in",
    }),
    confess(
      "By the third time someone asks me for help, I’ve made a template.",
      "sre",
    ),
    { kind: "followup" },
    confess("I’ve said “on it” before I knew how to do it.", "slop"),
    rank("What gives you the biggest rush?", {
      hot: "Winning over the skeptic",
      slop: "Trying an idea the hour I have it",
      adult: "Making the call everyone dodged",
      sre: "Fixing something for the last time",
    }),
    confess(
      "I’ve walked away from a win because of what it would cost later.",
      "adult",
    ),
    chat(
      "Launch crew",
      [
        ["Jo", "the client wants it a month early"],
        ["Max", "we’ve got 10 min to answer"],
      ],
      {
        adult: "i’ll ask what they’d cut for the date",
        slop: "let’s run a tiny pilot by hand today",
        sre: "i’ll time a trial run before we commit",
        hot: "i’ll call and find out why it matters",
      },
      "The deadline moves",
      { hot: "adult", adult: "hot", slop: "sre", sre: "slop" },
    ),
  ];
  const followup = {
    slop: follow(
      [
        ["Max", "she loved your offhand example"],
        ["Jo", "now she wants proof by noon"],
      ],
      {
        sre: "i’ll check how often it really happens",
        adult: "let’s only claim what we can prove",
        hot: "i’ll get her a customer on the phone",
        slop: "i’ll try it live with her right now",
      },
      "When she asked for proof",
    ),
    hot: follow(
      [
        ["Jo", "good call getting her talking"],
        ["Max", "she wants a customer story by noon"],
      ],
      {
        adult: "let’s check who agreed to go public",
        sre: "i’ll verify the before and after",
        slop: "i’ll pitch her 3 angles and see what sticks",
        hot: "i know who’ll open up to her",
      },
      "When she wanted a story",
    ),
    sre: follow(
      [
        ["Max", "she spotted a dip in the numbers"],
        ["Jo", "she wants an explanation by noon"],
      ],
      {
        hot: "i’ll ask her what looks off",
        slop: "i’ll test a few theories live with her",
        adult: "let’s be clear about what we know",
        sre: "i’ll trace it back to the source",
      },
      "When the numbers dipped",
    ),
    adult: follow(
      [
        ["Jo", "she’s going with our angle"],
        ["Max", "she needs a quote by noon"],
      ],
      {
        slop: "i’ll send a draft and see how it lands",
        hot: "i’ll get our best storyteller on the line",
        sre: "i’ll check the quote against the data",
        adult: "pick a line we can defend in a year",
      },
      "When she needed a quote",
    ),
  };
  const finals = [
    [
      "You get five minutes with a skeptic. What’s your move?",
      {
        hot: "Find out what would win them over.",
        slop: "Try the idea together, right there.",
      },
    ],
    [
      "Two teammates disagree. What usually works?",
      {
        hot: "Get them talking one-on-one.",
        sre: "Give them a test they both trust.",
      },
    ],
    [
      "The room is split. What can you do better?",
      {
        hot: "Get everyone to buy in.",
        adult: "Make a call people can live with.",
      },
    ],
    [
      "You’ve got an hour. Which feels better?",
      {
        slop: "Try three ways to get it done.",
        sre: "Get one way to work every time.",
      },
    ],
    [
      "Nobody knows if it’ll work. What’s your first move?",
      {
        slop: "Start small and learn as I go.",
        adult: "Set a limit on what we can lose.",
      },
    ],
    [
      "The same mess, again. Which fix do you trust?",
      {
        sre: "Change the process so it can’t happen.",
        adult: "Give one person the final say.",
      },
    ],
  ];
  const total = questions.length + 1;
  function round(i, answers) {
    return questions[i]?.kind === "followup"
      ? followup[answers[0]]
      : questions[i];
  }
  // Keep scoring and the optional answer review on the same credit rules.
  function credits(answers, i) {
    const q = round(i, answers);
    const answer = answers[i];
    if (q?.kind === "confess") return answer ? [[q.role, 2]] : [];
    const [first, second] =
      q?.kind === "rank" ? answer : [answer, q?.secondary[answer]];
    return second
      ? [
          [first, 3],
          [second, 1],
        ]
      : [[first, 3]];
  }
  function standings(answers) {
    const points = Object.fromEntries(ids.map((id) => [id, 0]));
    const latest = { ...points };
    answers.forEach((_, i) => {
      const kind = round(i, answers)?.kind;
      credits(answers, i).forEach(([id, n], k) => {
        points[id] += n;
        if (kind !== "confess" && (k === 0 || kind === "rank"))
          latest[id] = i + 1 - k * 0.5;
      });
    });
    // Break ties on deliberate choices, never on the order of the confessions.
    const start = ids.indexOf(answers[0]);
    const order = ids
      .slice(start)
      .concat(ids.slice(0, start))
      .sort((a, b) => points[b] - points[a] || latest[b] - latest[a]);
    return { order, points };
  }
  function current(answers) {
    if (answers.length === questions.length) {
      const [a, b] = standings(answers).order;
      const [prompt, choices] = finals.find(([, opts]) => opts[a] && opts[b]);
      return { kind: "final", prompt, choices };
    }
    return round(answers.length, answers);
  }
  function result(answers) {
    const { order, points } = standings(answers);
    const [id, runner] = order;
    const [line, read] = tells[answers[0]][answers[4]];
    const [blind, experiment] = pressure[id][answers[8]];
    const mix = blend[id][runner];
    return {
      id,
      runner,
      order,
      points,
      line,
      read,
      mix,
      blind,
      experiment,
      context: followup[answers[0]].context,
    };
  }
  // A two-step read of the reporter story, independent of the overall winner.
  const tells = {
    slop: {
      slop: [
        "You make the plan mid-sentence.",
        "Talking to the reporter was how you found the idea. When she wanted proof, you turned the call into a live experiment.",
      ],
      hot: [
        "You wing it, then call a witness.",
        "You trust yourself to find the story on the fly. You also know the exact moment someone else would tell it better.",
      ],
      sre: [
        "First the hunch. Then the audit.",
        "You found the idea by talking. The moment someone took it seriously, you wanted to know whether it held up.",
      ],
      adult: [
        "You’ll improvise right up to the dotted line.",
        "You’re loose with ideas and careful with promises. Print is where a good anecdote starts to feel like a liability.",
      ],
    },
    hot: {
      slop: [
        "You turn small talk into a live test.",
        "You listen just long enough to hear an opening. Then you try a few versions of the story while you still have her attention.",
      ],
      hot: [
        "You’re casting the story.",
        "You got the reporter to tell you what she needed. Then you knew which customer would make her forget she was working.",
      ],
      sre: [
        "You charm, then check the math.",
        "You know how to get someone interested. Once they lean in, you want evidence strong enough to survive a skeptical editor.",
      ],
      adult: [
        "You protect the introduction.",
        "You can see a great story and still pause for consent. That’s why people keep trusting you with their names.",
      ],
    },
    sre: {
      hot: [
        "You debug the conversation.",
        "The numbers looked solid to you. When someone else saw trouble, you got curious about what they were seeing.",
      ],
      slop: [
        "You brought the numbers. Now it’s improv.",
        "You do your homework so you can go off script. A surprise in the data becomes an experiment with an audience.",
      ],
      sre: [
        "You want the original receipt.",
        "You came prepared and still went back to the source. Even a number you’ve checked gets a second look when it surprises someone.",
      ],
      adult: [
        "You know where certainty ends.",
        "You can defend the dip without pretending you know its cause. That restraint makes the rest of your story easier to believe.",
      ],
    },
    adult: {
      hot: [
        "You write the brief, then cast the lead.",
        "You settled the point worth making and handed the mic to someone people would remember.",
      ],
      slop: [
        "You set the direction and let it rip.",
        "Once you know what matters, you’re happy to write in public. Another round of internal edits can wait.",
      ],
      sre: [
        "You fact-check your own headline.",
        "Even when you’ve won the angle, you’re looking for the detail that could bring the whole story down.",
      ],
      adult: [
        "You can already see the screenshot.",
        "You think about what the quote will sound like a year from now. People trust you with sentences they can’t take back.",
      ],
    },
  };
  // One insight for the ordered pair of leading styles.
  const blend = {
    hot: {
      slop: "You get a yes while everyone else is still drafting the pitch.",
      sre: "You earn trust twice. First in the room, then by following through.",
      adult: "You can say the awkward thing and still get invited back.",
    },
    slop: {
      hot: "Your fastest way to learn is to put a rough idea in front of a real person.",
      sre: "You try five things fast, then make the winner easy to repeat.",
      adult:
        "You’ll try almost anything once. You’re picky about what gets a second day.",
    },
    sre: {
      hot: "You notice where people get stuck and quietly make it easier for the next person.",
      slop: "You find the weak spot by trying to break your own idea.",
      adult: "You can tell which recurring problem is worth fixing for good.",
    },
    adult: {
      hot: "You know when to push, when to stop, and who needs to hear it privately.",
      slop: "You turn a big, risky bet into something the team can try by lunch.",
      sre: "You turn hard calls into rules the team can use without you.",
    },
  };
  // The risk depends on both the overall style and the specific deadline decision.
  const pressure = {
    slop: {
      slop: [
        "Your pilot could become your day job.",
        "You’d do it by hand to hit the date. Decide now who handles the tenth request.",
      ],
      hot: [
        "Every call can turn into a promise.",
        "Before you call about the deadline, pick one thing you’ll refuse to offer on the spot.",
      ],
      sre: [
        "One fast run can fool you.",
        "You’d time the work yourself. Have someone else try it cold before you promise a date.",
      ],
      adult: [
        "You can cut out the good part.",
        "You’d trade scope for speed. Ask which piece the client would miss enough to cancel.",
      ],
    },
    hot: {
      hot: [
        "You can talk yourself into their deadline.",
        "You want to hear why the date matters. Give your team the same airtime before saying yes.",
      ],
      slop: [
        "You’re the hidden cost of the favor.",
        "You’d make it happen by hand. Ask who can deliver the same experience when you’re away.",
      ],
      sre: [
        "A stopwatch can’t measure goodwill.",
        "You’d test the turnaround. Ask what happens to the relationship if the second run goes late.",
      ],
      adult: [
        "A friendly yes can hide a bad trade.",
        "When the client agrees to cut something, have them say what they expect to get instead.",
      ],
    },
    sre: {
      slop: [
        "A quick fix has a long shelf life.",
        "You’re good at keeping a manual pilot alive. Put an end date on it before the team forgets it’s temporary.",
      ],
      hot: [
        "Some exceptions should stay exceptions.",
        "When you find out why this date matters, check whether it will ever matter to a second client.",
      ],
      sre: [
        "You’re timing the happy path.",
        "Before you trust that trial run, repeat it with one missing piece and a teammate out sick.",
      ],
      adult: [
        "You might be cutting the safety net.",
        "When the client trims the scope, name the one check that stays in every version.",
      ],
    },
    adult: {
      slop: [
        "A small yes can set a big precedent.",
        "Before the early pilot starts, write down what it would take for you to do it again.",
      ],
      hot: [
        "The loudest deadline wins.",
        "You’d hear the client out. Ask whose work gets pushed back if their date moves up.",
      ],
      sre: [
        "The clock can’t make the call.",
        "You’d time a test first. Decide what result would actually change your answer before you start.",
      ],
      adult: [
        "You’re negotiating against yourself.",
        "Before offering cuts, find out what actually happens if the original date stands.",
      ],
    },
  };
  return {
    roles,
    ids,
    questions,
    followup,
    finals,
    total,
    current,
    credits,
    standings,
    result,
  };
})();
if (typeof module !== "undefined") module.exports = game;
