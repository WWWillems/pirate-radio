/** How to mark up lines for the speech model. Shared by every script prompt. */
export const DIRECTION_RULES = `HOW TO DIRECT THE VOICES:
The lines are read aloud by a speech model exactly as written, except for these two kinds of direction.
- Tone: a line may start with ONE cue in parentheses that sets the delivery of the whole line, e.g. "(warmly) Good morning." Put it only at the very start, use it only when the tone changes, and never use parentheses anywhere else.
- Moments: put a tag exactly where it should happen, e.g. "I fell in. <laugh> Twice." Use only these: <laugh>, <sigh>, <breath>, <gasp>, <short pause>, <long pause>. Use them sparingly.
- Write no other stage directions, sound effects, asterisks, emoji, markdown or speaker names in a line.
- Write numbers, times and abbreviations the way they should be spoken.`;

/** How the parts of an episode are tied together. */
export const LINK_RULES = `LINKS BETWEEN BLOCKS:
Real radio carries the listener from one part to the next. The lines that do this are links:
- Teaser: early on, promise one concrete, intriguing thing from later without giving it away. "Later: the man who cured his writer's block by building a robot composer." Never "we have a great show".
- Hook: just before music or a commercial inside an interview, stop short of the payoff so the listener has to stay.
- Reset: straight after such a break, one line that says who is talking and where we were, moved on by a new detail or question. Never a summary.
- Handover: when the subject changes, a few words that lead from one to the other, ideally by something they share.
- Station ID: the station's name, dropped in briefly and worded differently each time.
- Callback: in the sign-off, a nod to one thing said earlier.
Keep each to one or two short sentences. Every link must be true for the running order: only tease what really comes later, and only look back at what has been. Leave a link out where the parts already flow. Too many recaps make a show sound canned.`;
