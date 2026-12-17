import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

/** Creates a short topic title from the chat conversation. */
export async function POST(request: Request) {
  let history = "";
  try {
    const body = (await request.json()) as { history?: unknown };
    history = typeof body.history === "string" ? body.history.slice(-3000) : "";
  } catch {
    return NextResponse.json({ error: "History nahi mili." }, { status: 400 });
  }

  if (!history.trim()) {
    return NextResponse.json({ error: "History khaali hai." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!apiKey) {
    return NextResponse.json({ error: "Key nahi mili." }, { status: 500 });
  }

  const ai = new GoogleGenAI({ apiKey });
  const models = ["gemini-3.5-flash-lite", "gemini-3.5-flash"];

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: history,
        config: {
          systemInstruction: [
            "Create a short title for this chat conversation, like a chat app names a thread.",
            "2 to 5 words, in English or Roman Urdu, whichever fits the topic better.",
            "If it is just greeting or small talk, title it 'General Chat'.",
            "Reply with only the title, no quotes, no punctuation at the end.",
          ].join("\n"),
        },
      });
      const title = response.text?.trim().replace(/^["']|["']$/g, "");
      if (title) {
        return NextResponse.json({ title: title.slice(0, 60) });
      }
    } catch (error) {
      console.error(`Chat title model ${model} failed:`, error);
    }
  }

  return NextResponse.json({ error: "Title nahi ban saka." }, { status: 502 });
}
