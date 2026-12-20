/**
 * The film's script. One entry per beat, in order.
 *
 * `shot` names the capture in shots/. `label`, `line` and `aside` are the
 * fixed subtitle band at the foot of the frame — the film has to teach with
 * the sound off, so every word spoken appears there. `say` is the same
 * sentence written to be read aloud: contractions, no step number, no
 * bracketed labels.
 *
 * `focus` is the region of the still the camera pushes into, in fractions of
 * the shot (x, y, w, h), and `ring` optionally circles the one control being
 * talked about, in the same coordinates.
 */
export type Beat = {
  shot: string;
  label: string;
  line: string;
  aside?: string;
  say: string;
  focus: [number, number, number, number];
  ring?: [number, number, number, number];
};

export const BEATS: Beat[] = [
  {
    shot: 'hero',
    label: 'The problem',
    line: 'Your mother is in the bazaar and you are not.',
    aside: 'Eleven photos arrive. The call drops. You cannot tell which one she means.',
    say: 'Your mother is in the bazaar and you are not. Eleven photos arrive, the call drops, and you still cannot tell which one she means.',
    focus: [0.02, 0.06, 0.62, 0.52],
  },
  {
    shot: 'chaos',
    label: 'Today',
    line: 'A chat thread is a pile of photos and a guess.',
    aside: 'Nobody can point at anything.',
    say: "Right now a chat thread is just a pile of photos and a guess. Nobody can point at anything.",
    focus: [0.04, 0.1, 0.92, 0.7],
  },
  {
    shot: 'hero',
    label: 'Picksy',
    line: 'One link. Everyone picks.',
    aside: 'Start one in about ten seconds.',
    say: "Picksy turns that into one link that everyone picks from. You can start one in about ten seconds.",
    focus: [0.02, 0.34, 0.5, 0.3],
    ring: [0.012, 0.44, 0.17, 0.09],
  },
  {
    shot: 'compose-photos',
    label: 'Step one',
    line: 'Add two to six photos of the real thing.',
    aside: 'Straight from the camera roll, no account needed.',
    say: "Add two to six photos of the real thing, straight from the camera roll. No account needed.",
    focus: [0.04, 0.12, 0.92, 0.5],
  },
  {
    shot: 'compose-regions',
    label: 'Step two',
    line: 'Four things in one photo? Mark them.',
    aside: 'Then people tap the exact one, even when two are the same colour.',
    say: "If four things share one photo, mark them. Then people tap the exact one, even when two of them are the same colour.",
    focus: [0.06, 0.1, 0.88, 0.62],
  },
  {
    shot: 'compose-ai',
    label: 'Or just talk',
    line: 'Say it out loud and Picksy fills the form.',
    aside: 'Or let it read the photos and write the details itself.',
    say: "Or just say it out loud and Picksy fills the form in for you. It can even read the photos and write the details itself.",
    focus: [0.06, 0.2, 0.88, 0.5],
  },
  {
    shot: 'share',
    label: 'Step three',
    line: 'Send the link to one person or to everyone.',
    aside: 'The address says what it is about, not a string of characters.',
    say: "Then send the link — to one person, or to the whole family group. The address says what it's about, instead of a string of characters.",
    focus: [0.06, 0.18, 0.88, 0.46],
  },
  {
    shot: 'vote',
    label: 'They open it',
    line: 'No app, no sign-up, no account.',
    aside: 'It opens in whatever browser they already have.',
    say: "Whoever you send it to just opens it. No app, no sign up, no account — it works in whatever browser they already have.",
    focus: [0.04, 0.08, 0.92, 0.56],
  },
  {
    shot: 'vote-region',
    label: 'They choose',
    line: 'They tap the exact one they mean.',
    aside: 'Down to the single item inside a crowded photo.',
    say: "They tap the exact one they mean, right down to a single item inside a crowded photo.",
    focus: [0.06, 0.1, 0.88, 0.6],
  },
  {
    shot: 'vote-reason',
    label: 'And they say why',
    line: 'A name, and one line of reasoning.',
    aside: 'So you know who picked it, and what they were thinking.',
    say: "They add their name and a line of reasoning, so you know who picked it and what they were thinking.",
    focus: [0.06, 0.26, 0.88, 0.5],
  },
  {
    shot: 'tally',
    label: 'It lands live',
    line: 'Picks appear while she is still at the counter.',
    aside: 'No refreshing, no waiting for the call to reconnect.',
    say: "The picks land while she's still standing at the counter. No refreshing, no waiting for the call to come back.",
    focus: [0.04, 0.1, 0.92, 0.6],
  },
  {
    shot: 'verdict',
    label: 'The answer',
    line: 'One winner, with the reasons attached.',
    aside: 'Picksy — one link, everyone picks.',
    say: "And you get one answer, with everyone's reasons attached. Picksy. One link, everyone picks.",
    focus: [0.06, 0.1, 0.88, 0.62],
  },
];
