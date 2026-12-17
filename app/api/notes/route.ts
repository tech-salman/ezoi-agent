import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

/** Downloadable markdown notes from the current lesson and discussion. */
export async function POST(request: Request) {
  let lessonTitle = "";
  let content = "";
  try {
    const body = (await request.json()) as Record<string, unknown>;
    lessonTitle = typeof body.lessonTitle === "string" ? body.lessonTitle : "";
    content = typeof body.content === "string" ? body.content.slice(0, 10000) : "";
  } catch {
    return NextResponse.json({ error: "Lesson nahi mila." }, { status: 400 });
  }
  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!apiKey || !lessonTitle || !content) {
    return NextResponse.json({ error: "Notes ke liye lesson chahiye." }, { status: 400 });
  }
  const ai = new GoogleGenAI({ apiKey });
  for (const model of ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite"]) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Lesson: ${lessonTitle}\n\n${content}`,
        config: {
          systemInstruction: [
            "Write complete study notes in markdown for a Pakistani student.",
            "Use headings per section, bullet points, bold key terms, examples, and a final summary.",
            "Write in simple English with Roman Urdu explanations where they help understanding.",
            "Cover everything taught, do not invent facts outside the lesson. Reply with only markdown.",
          ].join("\n"),
        },
      });
      const notes = response.text?.trim();
      if (notes) return NextResponse.json({ notes });
    } catch (error) {
      console.error(`Notes model ${model} failed:`, error);
    }
  }
  return NextResponse.json({ error: "Notes nahi ban sakay. Dobara try karo." }, { status: 502 });
}
