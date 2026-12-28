import { z } from "zod";

/** Gemini's built-in voices, with Google's one-word description of each. */
export const VOICES = {
  Achernar: "Soft",
  Achird: "Friendly",
  Algenib: "Gravelly",
  Algieba: "Smooth",
  Alnilam: "Firm",
  Aoede: "Breezy",
  Autonoe: "Bright",
  Callirrhoe: "Easy-going",
  Charon: "Informative",
  Despina: "Smooth",
  Enceladus: "Breathy",
  Erinome: "Clear",
  Fenrir: "Excitable",
  Gacrux: "Mature",
  Iapetus: "Clear",
  Kore: "Firm",
  Laomedeia: "Upbeat",
  Leda: "Youthful",
  Orus: "Firm",
  Puck: "Upbeat",
  Pulcherrima: "Forward",
  Rasalgethi: "Informative",
  Sadachbia: "Lively",
  Sadaltager: "Knowledgeable",
  Schedar: "Even",
  Sulafat: "Warm",
  Umbriel: "Easy-going",
  Vindemiatrix: "Gentle",
  Zephyr: "Bright",
  Zubenelgenubi: "Casual",
} as const;

export type Voice = keyof typeof VOICES;
export const VOICE_NAMES = Object.keys(VOICES) as Voice[];
export const voiceSchema = z.enum(VOICE_NAMES);
