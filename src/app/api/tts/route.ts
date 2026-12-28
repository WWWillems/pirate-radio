import { NextRequest, NextResponse } from "next/server";
import { generateSpeechFile, SPEECH_MODEL } from "@/lib/audio/speech";
import * as fs from "fs/promises";
import * as path from "path";
import { randomUUID } from "crypto";

// Directory to store temporary audio files
const TEMP_AUDIO_DIR = path.join(process.cwd(), "temp_audio");

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      text,
      voice = "alloy", // Default voice
      speed = 1.0,
      response_format = "mp3", // mp3, opus, aac, flac, wav, or pcm
      type, // Optional: segment type (dialogue, ad, etc.)
      segment_id, // Optional: unique segment ID to use as filename
    } = body;

    // Validate required parameters
    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    // Validate segment type if provided
    if (type) {
      const validTypes = ["dialogue", "ad", "music", "weather"];
      if (!validTypes.includes(type)) {
        return NextResponse.json(
          {
            error: `Invalid type. Must be one of: ${validTypes.join(", ")}`,
          },
          { status: 400 }
        );
      }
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
    if (type) {
      console.log("Type:", type);
    }
    console.log("Text:", text.substring(0, 100) + "...");

    const buffer = await generateSpeechFile(
      text,
      voice,
      Math.min(4, Math.max(0.25, Number(speed) || 1)),
      response_format
    );

    // Ensure temp directory exists
    await fs.mkdir(TEMP_AUDIO_DIR, { recursive: true });

    // Generate unique filename - use segment_id if provided, otherwise generate random UUID
    const fileId = segment_id || randomUUID();
    const filename = `${fileId}.${response_format}`;
    const filepath = path.join(TEMP_AUDIO_DIR, filename);

    // Save the audio file to server
    await fs.writeFile(filepath, buffer);

    console.log(`Audio file saved: ${filename}`);

    // Return metadata about the saved file
    return NextResponse.json({
      success: true,
      filename,
      filepath,
      size: buffer.length,
      format: response_format,
      voice,
      model: SPEECH_MODEL,
      ...(type && { type }), // Include type if provided
      ...(segment_id && { segment_id }), // Include segment_id if provided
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
