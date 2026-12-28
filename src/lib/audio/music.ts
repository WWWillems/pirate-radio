import { GoogleAuth } from "google-auth-library";

/**
 * Enhances music prompts to be more specific and unique to avoid recitation checks
 */
export function enhanceMusicPrompt(prompt: string): string {
  // Add specific instrumentation and unique descriptors to make the prompt more original
  const instruments = [
    "303 Acid Bass",
    "808 Hip Hop Beat",
    "Accordion",
    "Alto Saxophone",
    "Bagpipes",
    "Balalaika Ensemble",
    "Banjo",
    "Bass Clarinet",
    "Bongos",
    "Boomy Bass",
    "Bouzouki",
    "Buchla Synths",
    "Cello",
    "Charango",
    "Clavichord",
    "Conga Drums",
    "Didgeridoo",
    "Dirty Synths",
    "Djembe",
    "Drumline",
    "Dulcimer",
    "Fiddle",
    "Flamenco Guitar",
    "Funk Drums",
    "Glockenspiel",
    "Guitar",
    "Hang Drum",
    "Harmonica",
    "Harp",
    "Harpsichord",
    "Hurdy-gurdy",
    "Kalimba",
    "Koto",
    "Lyre",
    "Mandolin",
    "Maracas",
    "Marimba",
    "Mbira",
    "Mellotron",
    "Metallic Twang",
    "Moog Oscillations",
    "Ocarina",
    "Persian Tar",
    "Pipa",
    "Precision Bass",
    "Ragtime Piano",
    "Rhodes Piano",
    "Shamisen",
    "Shredding Guitar",
    "Sitar",
    "Slide Guitar",
    "Smooth Pianos",
    "Spacey Synths",
    "Steel Drum",
    "Synth Pads",
    "Tabla",
    "TR-909 Drum Machine",
    "Trumpet",
    "Tuba",
    "Vibraphone",
    "Viola Ensemble",
    "Warm Acoustic Guitar",
    "Woodwinds",
  ];

  const moods = [
    "Acoustic Instruments",
    "Ambient",
    "Bright Tones",
    "Chill",
    "Crunchy Distortion",
    "Danceable",
    "Dreamy",
    "Echo",
    "Emotional",
    "Ethereal Ambience",
    "Experimental",
    "Fat Beats",
    "Funky",
    "Glitchy Effects",
    "Huge Drop",
    "Live Performance",
    "Lo-fi",
    "Ominous Drone",
    "Psychedelic",
    "Rich Orchestration",
    "Saturated Tones",
    "Subdued Melody",
    "Sustained Chords",
    "Swirling Phasers",
    "Tight Groove",
    "Unsettling",
    "Upbeat",
    "Virtuoso",
    "Weird Noises",
  ];

  const techniques = [
    "with gradual crescendos",
    "featuring gentle rhythmic variations",
    "with subtle harmonic shifts",
    "building layers progressively",
    "with soft dynamic swells",
    "incorporating ambient textures",
    "with natural phrasing",
    "featuring organic transitions",
  ];

  const genres = [
    "Acid Jazz",
    "Afrobeat",
    "Alternative Country",
    "Baroque",
    "Bengal Baul",
    "Bhangra",
    "Bluegrass",
    "Blues Rock",
    "Bossa Nova",
    "Breakbeat",
    "Celtic Folk",
    "Chillout",
    "Chiptune",
    "Classic Rock",
    "Contemporary R&B",
    "Cumbia",
    "Deep House",
    "Disco Funk",
    "Drum & Bass",
    "Dubstep",
    "EDM",
    "Electro Swing",
    "Funk Metal",
    "G-funk",
    "Garage Rock",
    "Glitch Hop",
    "Grime",
    "Hyperpop",
    "Indian Classical",
    "Indie Electronic",
    "Indie Folk",
    "Indie Pop",
    "Irish Folk",
    "Jam Band",
    "Jamaican Dub",
    "Jazz Fusion",
    "Latin Jazz",
    "Lo-Fi Hip Hop",
    "Marching Band",
    "Merengue",
    "New Jack Swing",
    "Minimal Techno",
    "Moombahton",
    "Neo-Soul",
    "Orchestral Score",
    "Piano Ballad",
    "Polka",
    "Post-Punk",
    "60s Psychedelic Rock",
    "Psytrance",
    "R&B",
    "Reggae",
    "Reggaeton",
    "Renaissance Music",
    "Salsa",
    "Shoegaze",
    "Ska",
    "Surf Rock",
    "Synthpop",
    "Techno",
    "Trance",
    "Trap Beat",
    "Trip Hop",
    "Vaporwave",
    "Witch house",
  ];

  // Randomly select enhancements
  const instrument =
    instruments[Math.floor(Math.random() * instruments.length)];
  const mood = moods[Math.floor(Math.random() * moods.length)];
  const technique = techniques[Math.floor(Math.random() * techniques.length)];

  // Build enhanced prompt
  const enhancedPrompt = `Original composition: ${prompt}, featuring ${instrument}, ${mood}, ${technique}. Instrumental music without vocals, designed for podcast background and transitions.`;

  return enhancedPrompt;
}

/** Ask Google Lyria for a clip. The model decides its length, about 30 seconds. */
export async function generateMusic(prompt: string): Promise<Buffer> {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID;
  const location = process.env.GOOGLE_CLOUD_LOCATION || "us-central1";
  if (!projectId) {
    throw new Error("GOOGLE_CLOUD_PROJECT_ID is not configured");
  }

  // Uses GOOGLE_APPLICATION_CREDENTIALS or gcloud's default credentials.
  const auth = new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  });
  const accessToken = await auth.getAccessToken();
  if (!accessToken) {
    throw new Error("Could not sign in to Google Cloud");
  }

  const response = await fetch(
    `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/lyria-002:predict`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        instances: [{ prompt, seed: Math.floor(Math.random() * 100000) }],
      }),
    },
  );
  if (!response.ok) {
    throw new Error(
      `Vertex AI error: ${response.status} - ${await response.text()}`,
    );
  }

  const result = await response.json();
  const prediction = result.predictions?.[0];
  // The field name has varied between responses.
  const audio =
    typeof prediction === "string"
      ? prediction
      : (prediction?.content ??
        prediction?.audio ??
        prediction?.audioContent ??
        prediction?.bytesBase64Encoded);
  if (!audio) throw new Error("Vertex AI returned no audio");
  return Buffer.from(audio, "base64");
}
