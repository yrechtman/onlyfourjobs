// Each role gets one confession and one option in every chat and ranking.
const game = (() => {
  const roles = {
    hot: {
      title: "Hot Person",
      color: "#ff3535",
      ink: "#130e0e",
      tell: "You know who needs to meet. More importantly, they both pick up when you call.",
      blind: "They liked you. Did they like the product?",
      test: "Let someone else run the second demo. See if the buyer comes back for a third.",
    },
    slop: {
      title: "Slop Cannon",
      color: "#b3fa18",
      ink: "#13150a",
      tell: "You’d rather put something ugly in a customer’s hands than spend an hour describing it.",
      blind: "You shipped it. Who owns it now?",
      test: "Open something you shipped six weeks ago. Try it with a brand-new account.",
    },
    sre: {
      title: "SRE",
      color: "#1145f4",
      ink: "#f3f9ff",
      tell: "You spot the thing everyone quietly fixes by hand. By Friday, nobody has to.",
      blind: "Will it ever need to scale?",
      test: "Let the team do it by hand three times. See if anyone comes back for a fourth.",
    },
    adult: {
      title: "Adult",
      color: "#ffbb18",
      ink: "#1b1510",
      tell: "You’re the one who remembers what the room agreed to, including the part it wants to forget.",
      blind: "Was that a risk or just a weird idea?",
      test: "Give the next strange idea one day and a budget small enough to lose.",
    },
  };
  const chat = (channel, messages, choices, context) => ({
    kind: "chat",
    channel,
    messages,
    choices,
    context,
  });
  const rank = (prompt, choices, context) => ({
    kind: "rank",
    prompt,
    choices,
    context,
  });
  const confess = (prompt, role) => ({ kind: "confess", prompt, role });
  const questions = [
    chat(
      "launch",
      [
        ["Max", "just tweeted that we’re live"],
        ["Jo", "we launch tomorrow"],
      ],
      {
        slop: "give me 10 min. i’ll ship a waitlist",
        hot: "i’ll handle the replies",
        sre: "how much traffic are we getting?",
        adult: "take it down. we get one launch",
      },
      "when the launch went out early",
    ),
    confess("I’ve checked the guest list before checking the date.", "hot"),
    rank(
      "You’re joining a startup. What do you want to see?",
      {
        adult: "The board deck",
        sre: "The last 10 support tickets",
        slop: "A live demo",
        hot: "The team group chat",
      },
      "before you take the job",
    ),
    confess("I’ve spent a whole day automating a five-minute task.", "sre"),
    // Round five resolves the move you made on the first screen.
    { kind: "followup" },
    confess("I’ve built a demo to win an argument.", "slop"),
    rank(
      "Which compliments would you screenshot?",
      {
        hot: "“How do you know everyone?”",
        slop: "“Wait, you already built it?”",
        adult: "“You called it six months ago.”",
        sre: "“It hasn’t broken once.”",
      },
      "your favorite compliment",
    ),
    confess("I’ve killed a project I fought to start.", "adult"),
    chat(
      "deals",
      [
        ["Jo", "they’ll pay $100k for a custom feature"],
        ["Max", "they need it by friday"],
      ],
      {
        adult: "how much will it cost us?",
        slop: "i can get them a prototype tonight",
        sre: "can we reuse it for other customers?",
        hot: "get me a meeting with their team",
      },
      "on the $100k deal",
    ),
  ];
  const followup = {
    slop: chat(
      "launch",
      [
        ["Max", "your waitlist just hit 1,000"],
        ["Jo", "we have 50 spots"],
      ],
      {
        sre: "let me filter out the bots",
        adult: "first come, first served",
        hot: "who do we want talking about us?",
        slop: "i’ll build a referral contest",
      },
      "on picking the first 50 users",
    ),
    hot: chat(
      "launch",
      [
        ["Max", "a reporter saw your reply"],
        ["Jo", "she wants a demo in 15 minutes"],
      ],
      {
        adult: "what’s on the record?",
        sre: "let me test it on a fresh account",
        slop: "i’ll mock up her use case",
        hot: "send me her number",
      },
      "when the press called",
    ),
    sre: chat(
      "launch",
      [
        ["Max", "traffic’s up 20x since you checked"],
        ["Jo", "half our signups are failing"],
      ],
      {
        hot: "i’ll call the first few users",
        slop: "i’ll build a shortcut around signup",
        adult: "pause the invites until it works",
        sre: "send me the error logs",
      },
      "when signup broke",
    ),
    adult: chat(
      "launch",
      [
        ["Max", "deleted it. the screenshot went viral"],
        ["Jo", "people think we got hacked"],
      ],
      {
        slop: "i’ll put a countdown on the site",
        hot: "i’ll DM the guy who posted it",
        sre: "let me check the login history",
        adult: "let’s own it. post what happened",
      },
      "when the screenshot went viral",
    ),
  };
  // The final trade-off is specific to the leading pair. Each side is defensible.
  const finals = [
    [
      "What would sting more?",
      { hot: "Nobody came to the launch.", slop: "We missed the launch date." },
    ],
    [
      "Which problem do you take?",
      {
        hot: "The customer wants to leave.",
        sre: "The same bug keeps coming back.",
      },
    ],
    [
      "You have the CEO’s ear. What do you ask for?",
      {
        hot: "An intro to our dream customer.",
        adult: "A decision on what we’re cutting.",
      },
    ],
    [
      "You get one more hour. What do you do?",
      {
        slop: "Ship the feature everyone wants.",
        sre: "Fix the bug everyone works around.",
      },
    ],
    [
      "What drives you crazier?",
      {
        slop: "We talked for a month and built nothing.",
        adult: "We built for a month and nobody asked why.",
      },
    ],
    [
      "Which meeting do you take over?",
      {
        sre: "The third outage review this month.",
        adult: "The budget meeting with no numbers.",
      },
    ],
  ];
  const total = questions.length + 1;
  const ids = Object.keys(roles);
  function standings(answers) {
    const points = Object.fromEntries(ids.map((id) => [id, 0]));
    const latest = { ...points };
    function add(id, amount, i) {
      points[id] += amount;
      latest[id] = i + 1;
    }
    answers.forEach((answer, i) => {
      const q = questions[i];
      if (!q) add(answer, 3, i);
      else if (q.kind === "confess") {
        if (answer) points[q.role] += 2;
      } else if (q.kind === "rank") {
        add(answer[0], 3, i);
        add(answer[1], 1, i - 0.5);
      } else add(answer, 3, i);
    });
    // A tie favors the latest active choice. Confession order carries no weight.
    const start = ids.indexOf(answers[0]);
    const order = ids
      .slice(start)
      .concat(ids.slice(0, start))
      .sort((a, b) => points[b] - points[a] || latest[b] - latest[a]);
    return { order, points };
  }
  function current(answers) {
    const i = answers.length;
    if (questions[i]?.kind === "followup") return followup[answers[0]];
    if (i === questions.length) {
      const [a, b] = standings(answers).order;
      const [prompt, choices] = finals.find(([, opts]) => opts[a] && opts[b]);
      return { kind: "final", prompt, choices };
    }
    return questions[i];
  }
  function result(answers) {
    const { order, points } = standings(answers);
    const [id, runner] = order;
    const confession = questions.findIndex((q) => q.role === id);
    const evidence = [8, 4, 0, 6, 2].find(
      (i) =>
        answers[i] === id ||
        (Array.isArray(answers[i]) && answers[i][0] === id),
    );
    // A low-scoring runner-up can win the last round without a prior first pick.
    const i = answers[confession] ? confession : (evidence ?? questions.length);
    const q = current(answers.slice(0, i));
    const line = q.kind === "confess" ? q.prompt : q.choices[id];
    const context =
      q.kind === "confess" ? "your confession" : q.context || q.prompt;
    return { id, runner, order, points, line, context };
  }
  return {
    roles,
    questions,
    followup,
    finals,
    ids,
    total,
    current,
    standings,
    result,
  };
})();
if (typeof module !== "undefined") module.exports = game;
