import { NextRequest, NextResponse } from "next/server";
import { generateSpeechFile, SPEECH_MODEL } from "@/lib/audio/speech";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      text,
      voice = "alloy", // Default voice
      speed = 1.0,
      response_format = "mp3", // mp3, opus, aac, flac, wav, or pcm
    } = body;

    // Validate required parameters
    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    // Validate voice parameter
    const validVoices = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"];
    if (!validVoices.includes(voice)) {
      return NextResponse.json(
        {
          error: `Invalid voice. Must be one of: ${validVoices.join(", ")}`,
        },
        { status: 400 }
      );
    }

    // Validate response format
    const validFormats = ["mp3", "opus", "aac", "flac", "wav", "pcm"];
    if (!validFormats.includes(response_format)) {
      return NextResponse.json(
        {
          error: `Invalid response_format. Must be one of: ${validFormats.join(
            ", "
          )}`,
        },
        { status: 400 }
      );
    }

    // Generate the speech
    console.log("Generating speech...");
    console.log("Model:", SPEECH_MODEL);
    console.log("Voice:", voice);
    console.log("Text:", text.substring(0, 100) + "...");

    const buffer = await generateSpeechFile(
      text,
      voice,
      Math.min(4, Math.max(0.25, Number(speed) || 1)),
      response_format
    );

    // Determine content type based on format
    const contentTypes: Record<string, string> = {
      mp3: "audio/mpeg",
      opus: "audio/opus",
      aac: "audio/aac",
      flac: "audio/flac",
      wav: "audio/wav",
      pcm: "audio/pcm",
    };

    // Return the audio file
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentTypes[response_format] || "audio/mpeg",
        "Content-Length": buffer.length.toString(),
        "Content-Disposition": `attachment; filename="speech.${response_format}"`,
      },
    });
  } catch (error: any) {
    console.error("Error generating speech:", error);

    return NextResponse.json(
      {
        error: "Failed to generate speech",
        details: error?.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}
