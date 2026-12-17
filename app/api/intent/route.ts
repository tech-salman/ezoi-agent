import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

/**
 * Intelligently decides whether a chat message is asking for an image
 * to be generated/edited, in any language or spelling.
 */
export async function POST(request: Request) {
  let message = "";
  let hasImage = false;
  try {
    const body = (await request.json()) as {
      message?: unknown;
      hasImage?: unknown;
    };
    message = typeof body.message === "string" ? body.message.trim() : "";
    hasImage = body.hasImage === true;
  } catch {
    return NextResponse.json({ imageGeneration: false });
  }

  if (!message) {
    return NextResponse.json({ imageGeneration: false });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!apiKey) {
    return NextResponse.json({ imageGeneration: false });
  }

  const ai = new GoogleGenAI({ apiKey });
  const models = ["gemini-3.5-flash-lite", "gemini-3.5-flash"];

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Student message: "${message}"\nImage attached: ${hasImage ? "yes" : "no"}`,
        config: {
          systemInstruction: [
            "You classify a student's chat message for an AI teacher app.",
            "Decide if the student wants an image GENERATED, drawn, created, or an attached image EDITED/transformed into a new image.",
            "The message may be in English, Roman Urdu, Urdu script, or mixed, with any spelling (tasveer/tasweer, banao/kro/karo, etc.).",
            "Examples that ARE image generation: 'ek billi ki tasveer banao', 'image generate kro', 'is photo ko cartoon bana do', 'draw a car engine', 'poster chahiye school ke liye', 'mujhe ek wallpaper bana kar do'.",
            "Examples that are NOT: 'is tasveer mein kya hai?', 'ye photo samjhao', 'tasveer kaisi banti hai?', normal questions, greetings, lesson requests.",
            "If image generation, also write imagePrompt: a clear English description of the image to create, based on the student's request. If an image is attached and they want it changed, describe the requested change in English.",
            'Reply with only JSON: {"imageGeneration": true or false, "imagePrompt": "..."}',
          ].join("\n"),
          responseMimeType: "application/json",
        },
      });
      const parsed = JSON.parse(response.text ?? "{}") as {
        imageGeneration?: unknown;
        imagePrompt?: unknown;
      };
      return NextResponse.json({
        imageGeneration: parsed.imageGeneration === true,
        imagePrompt:
          typeof parsed.imagePrompt === "string" ? parsed.imagePrompt : "",
      });
    } catch (error) {
      console.error(`Intent model ${model} failed:`, error);
    }
  }

  return NextResponse.json({ imageGeneration: false });
}
