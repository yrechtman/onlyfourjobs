// Invented reader summaries, never real profiles. The same detail can signal
// different jobs. The last two development cases should both fall back.
const dev = [
  {job:"sre", github:"You added retries to the payment importer and tested that duplicate charges are rejected.", x:["You walk through replaying a failed payout without sending money twice.", "You share a photo of the giant duck in the harbor."]},
  {job:"slop", github:"You built a browser extension to turn meeting notes into karaoke lyrics."},
  {job:"hot", x:["You introduce job seekers to founders at a weekly dumpling dinner.", "You seat new members next to someone hiring in their field."]},
  {job:"adult", github:"You capped cloud spending per team and made trial deployments expire.", x:["You ask who will pay for the service when the free credits run out.", "You suggest canceling a pilot until someone owns the bill."]},
  {job:"sre", x:["You describe checking train timetables against actual arrivals.", "You time the airport transfer with luggage before recommending it to friends."]},
  {job:"slop", github:"You launched a voice memo tool and a browser game over one weekend.", x:["You reply to a request for a waitlist by sharing a working prototype.", "You show a working map built during a planning call."]},
  {job:"adult", x:["You let a junior designer run the client meeting while you take notes.", "You suggest giving new managers the credit and taking the blame yourself."]},
  {job:"hot", github:"You rewrote confusing setup instructions and recorded a walkthrough for first-time contributors.", x:["You host office hours for people making their first contribution.", "You ask which part of the installation made newcomers quit."]},
  {job:"smooth", github:"You built the ticket scanner and added an offline backup for check-in.", x:["You recruited volunteers for the door and negotiated with the venue.", "You published a seating plan for first-time guests."]},
  {job:"sre", github:"You added a monthly drill that restores archived photos to an empty machine.", x:["You posted vacation photos of a lighthouse.", "You recommend a seafood restaurant close to the beach."]},
  {job:"adult", x:["You show the view from a mountain trail.", "You describe your favorite noodle soup."]},
  {job:"slop", github:"You made several updates to the project."},
];
const holdout = [
  {job:"hot", x:["You bring founders to a running club and pair people by who they should meet.", "You post a coffee rota that pairs newcomers with regulars."]},
  {job:"adult", github:"You removed the one-click account deletion shortcut and required someone else to approve permanent deletions.", x:["You suggested giving support staff the power to pause a rollout.", "You recommend setting stop conditions before starting an experiment."]},
  {job:"slop", github:"You built a menu scanner that turns the lunch specials into a playable guessing game."},
  {job:"sre", github:"You added a check that fails the build whenever an example in the cookbook stops compiling.", x:["You demonstrate running every tutorial on a clean laptop.", "You flag instructions that only work for the author."]},
  {job:"adult", x:["You talk about the purple sneakers in your collection.", "You share a photo of the local clock tower."]},
  {job:"sre", github:"You changed the button color and replaced a few screenshots."},
  {job:"slop", x:["You suggest a calendar plugin that could find quiet lunch spots.", "You wonder if a bot could post the menu each morning."]},
  {job:"smooth", github:"You prototyped a booking tool and wrote the recovery process for double bookings.", x:["You found a sponsor for the workshop.", "You declined a bigger venue so tickets could stay free."]},
];
module.exports = { dev, holdout };
module.exports.fresh = [
  {job:"hot",x:["You pair new conference attendees with regulars on the train to the venue.", "You ask returning guests to bring someone who knows nobody."]},
  {job:"adult",github:"You cut the auto-renewal feature until customers could cancel without calling support."},
  {job:"slop",github:"You built a chatbot that negotiates whose turn it is to empty the dishwasher.",x:["You made a live leaderboard for a family argument about chores.", "You released a puzzle game during a delayed flight."]},
  {job:"sre",github:"You added a test for every broken link in the employee handbook.",x:["You walk through the onboarding instructions each month on a blank account.", "You explain how to catch expired invitation links before a new hire starts."]},
  {job:"sre",x:["You explain using a second alarm on a different power source.", "You keep a printed boarding pass in case the phone battery dies."]},
  {job:"slop",x:["You shared a live translation app before the language class finished.", "You made a flashcard tool on the bus home."]},
  {job:"hot",github:"You adjusted the retry timing on failed exports and patched a race condition."},
  {job:"adult",x:["You praise the new coffee cart in the lobby.", "You took a photo of a dog asleep in the office."]},
  {job:"smooth",github:"You built the auction website and tested recovery after a failed bid.",x:["You persuaded local shops to donate prizes for the auction.", "You set a ceiling on organizing expenses."]},
  {job:"slop",x:["You wonder whether a phone camera could spot an unripe avocado.", "You suggest someone make an app that picks the fastest checkout lane."]},
];
