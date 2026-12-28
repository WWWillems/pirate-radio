/** How to mark up lines for the speech model. Shared by every script prompt. */
export const DIRECTION_RULES = `HOW TO DIRECT THE VOICES:
The lines are read aloud by a speech model exactly as written, except for these two kinds of direction.
- Tone: a line may start with ONE cue in parentheses that sets the delivery of the whole line, e.g. "(warmly) Good morning." Put it only at the very start, use it only when the tone changes, and never use parentheses anywhere else.
- Moments: put a tag exactly where it should happen, e.g. "I fell in. <laugh> Twice." Use only these: <laugh>, <sigh>, <breath>, <gasp>, <short pause>, <long pause>. Use them sparingly.
- Write no other stage directions, sound effects, asterisks, emoji, markdown or speaker names in a line.
- Write numbers, times and abbreviations the way they should be spoken.`;
