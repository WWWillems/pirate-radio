import { NextRequest, NextResponse } from "next/server";
import * as fs from "fs/promises";
import * as path from "path";
import { randomUUID } from "crypto";
import { enhanceMusicPrompt, generateMusic } from "@/lib/audio/music";

// Directory to store temporary audio files
const TEMP_AUDIO_DIR = path.join(process.cwd(), "temp_audio");

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      prompt,
      duration = 30, // Duration in seconds
      segment_id, // Optional: unique segment ID to use as filename
      temperature = 1.0, // Controls randomness (0-2)
    } = body;

    // Validate required parameters
    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt is required" },
        { status: 400 }
      );
    }

    // Validate duration
    if (duration < 1 || duration > 300) {
      return NextResponse.json(
        { error: "Duration must be between 1 and 300 seconds" },
        { status: 400 }
      );
    }

    // Enhance the prompt to avoid recitation checks
    const enhancedPrompt = enhanceMusicPrompt(prompt);

    console.log("Generating music with Google Lyria via Vertex AI...");
    console.log("Original Prompt:", prompt);
    console.log("Enhanced Prompt:", enhancedPrompt);

    const buffer = await generateMusic(enhancedPrompt);

    // Ensure temp directory exists
    await fs.mkdir(TEMP_AUDIO_DIR, { recursive: true });

    // Generate unique filename - use segment_id if provided, otherwise generate random UUID
    const fileId = segment_id || randomUUID();
    const filename = `${fileId}.wav`;
    const filepath = path.join(TEMP_AUDIO_DIR, filename);

    // Save the audio file to server
    await fs.writeFile(filepath, buffer);

    console.log(`Music file saved: ${filename}`);

    // Return metadata about the saved file
    return NextResponse.json({
      success: true,
      filename,
      filepath,
      size: buffer.length,
      format: "mp3",
      type: "music",
      prompt,
      duration,
      temperature,
      model: "google-lyria",
      ...(segment_id && { segment_id }), // Include segment_id if provided
    });
  } catch (error: any) {
    console.error("Error generating music:", error);

    // Handle specific errors
    if (error?.message?.includes("401") || error?.message?.includes("403")) {
      return NextResponse.json(
        {
          error: "Failed to authenticate with Vertex AI",
          details: error?.message || "Unknown error",
          hint: "Set GOOGLE_APPLICATION_CREDENTIALS environment variable to your service account key file path, or run 'gcloud auth application-default login'",
        },
        { status: 503 }
      );
    }

    if (error?.message?.includes("404")) {
      return NextResponse.json(
        {
          error: "Vertex AI Lyria model not found",
          details: error?.message || "Unknown error",
          hint: "Verify the model name (lyria-002) and that it's available in your project region",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        error: "Failed to generate music",
        details: error?.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}
