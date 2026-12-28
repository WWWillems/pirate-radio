import {
  type Block,
  createId,
  type Episode,
  type Group,
  type Item,
  type SoundBlock,
  type Speaker,
  type SpeechBlock,
} from "./episode";

const speech = (
  name: string,
  kind: SpeechBlock["kind"],
  ...lines: [Speaker, string][]
): SpeechBlock => ({
  type: "speech",
  id: createId(),
  name,
  kind,
  lines: lines.map(([speaker, text]) => ({ id: createId(), speaker, text })),
});

const sound = (name: string, prompt: string, seconds: number): SoundBlock => ({
  type: "sound",
  id: createId(),
  name,
  prompt,
  seconds,
});

const group = (name: string, ...blocks: Block[]): Group => ({
  type: "group",
  id: createId(),
  name,
  blocks,
});

const welcome = () =>
  speech("Welcome", "opening", [
    "host",
    "Good morning, and welcome to Glenelg Pirate Radio.",
  ]);
const weather = () =>
  speech("Weather", "news", ["host", "Here's what it's doing outside."]);
const news = () =>
  speech("News", "news", ["host", "Three things worth knowing today."]);
const meetTheGuest = () =>
  speech(
    "Meet the guest",
    "talk",
    [
      "host",
      "With me this morning is someone who knows this better than most.",
    ],
    ["guest", "That's generous. Thanks for having me."],
  );
const conversation = () =>
  speech(
    "Conversation",
    "talk",
    ["host", "Let's start at the beginning."],
    ["guest", "Well, it's a longer story than you'd think."],
  );
const commercial = () =>
  speech("Commercial", "ad", [
    "host",
    "This part of the show is brought to you by a friend of the station.",
  ]);
const signOff = () =>
  speech("Sign-off", "opening", ["host", "That's all from us. Fair winds."]);
const jingle = () => sound("Jingle", "Bright fiddle and a ship's bell", 6);
const interlude = () =>
  sound("Interlude", "Slow accordion, waves underneath", 12);
const interview = () =>
  group(
    "Interview",
    meetTheGuest(),
    conversation(),
    interlude(),
    conversation(),
  );
const adBreak = () =>
  group("Ad break", jingle(), commercial(), commercial(), jingle());

export const TEMPLATE_SECTIONS: { title: string; items: Item[] }[] = [
  {
    title: "Talk",
    items: [
      welcome(),
      weather(),
      news(),
      meetTheGuest(),
      conversation(),
      commercial(),
      signOff(),
    ],
  },
  { title: "Sound", items: [jingle(), interlude()] },
  { title: "Sets", items: [interview(), adBreak()] },
];

export const STARTERS: {
  name: string;
  create: () => Pick<Episode, "title" | "items">;
}[] = [
  {
    name: "Morning show",
    create: () => ({
      title: "Morning show",
      items: [
        welcome(),
        jingle(),
        weather(),
        news(),
        commercial(),
        interview(),
        signOff(),
      ],
    }),
  },
  {
    name: "Interview",
    create: () => ({
      title: "Interview",
      items: [welcome(), interview(), signOff()],
    }),
  },
  {
    name: "Short bulletin",
    create: () => ({
      title: "Short bulletin",
      items: [jingle(), news(), weather(), signOff()],
    }),
  },
];
