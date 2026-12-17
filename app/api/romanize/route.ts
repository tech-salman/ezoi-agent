import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

/**
 * Converts one chat transcript (Urdu/Hindi script) into natural Roman Urdu.
 * Called in the background after a turn ends, so speech is never blocked.
 */
export async function POST(request: Request) {
  let text = "";
  try {
    const body = (await request.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text.trim() : "";
  } catch {
    return NextResponse.json({ error: "Text nahi mila." }, { status: 400 });
  }

  if (!text || text.length > 4000) {
    return NextResponse.json({ error: "Text theek nahi hai." }, { status: 400 });
  }

  // Already Roman/English: nothing to do.
  if (!/[\u0600-\u06FF\u0900-\u097F]/.test(text)) {
    return NextResponse.json({ roman: text });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!apiKey) {
    return NextResponse.json({ error: "Key nahi mili." }, { status: 500 });
  }

  const ai = new GoogleGenAI({ apiKey });
  const models = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite"];

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: text,
        config: {
          systemInstruction: [
            "Rewrite the user's text in natural Roman Urdu, the way Pakistanis type Urdu in English letters on WhatsApp.",
            "Keep English words and technical terms in English exactly as they are.",
            "Keep the meaning and punctuation. Do not translate into English. Do not add anything.",
            "Reply with only the Roman Urdu text, nothing else.",
          ].join("\n"),
        },
      });
      const roman = response.text?.trim();
      if (roman) {
        return NextResponse.json({ roman });
      }
    } catch (error) {
      console.error(`Romanize model ${model} failed:`, error);
    }
  }

  return NextResponse.json(
    { error: "Roman Urdu nahi ban saka." },
    { status: 502 },
  );
}
