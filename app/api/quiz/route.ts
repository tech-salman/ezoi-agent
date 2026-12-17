import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

/** Quiz questions from the current lesson and discussion. */
export async function POST(request: Request) {
  let lessonTitle = "";
  let content = "";
  try {
    const body = (await request.json()) as Record<string, unknown>;
    lessonTitle = typeof body.lessonTitle === "string" ? body.lessonTitle : "";
    content = typeof body.content === "string" ? body.content.slice(0, 8000) : "";
  } catch {
    return NextResponse.json({ error: "Lesson nahi mila." }, { status: 400 });
  }
  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!apiKey || !lessonTitle || !content) {
    return NextResponse.json({ error: "Quiz ke liye lesson chahiye." }, { status: 400 });
  }
  const ai = new GoogleGenAI({ apiKey });
  for (const model of ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite"]) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Lesson: ${lessonTitle}\n\n${content}`,
        config: {
          systemInstruction: [
            "Create a quiz from this lesson for a Pakistani student.",
            "Questions in simple English, each with 4 options, one correct answer, and a short Roman Urdu explanation.",
            "Cover the whole lesson, mix easy and thinking questions, do not invent facts outside the lesson.",
            'Reply with only JSON: {"questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"..."}]}',
          ].join("\n"),
          responseMimeType: "application/json",
        },
      });
      const parsed = JSON.parse(response.text ?? "{}") as { questions?: unknown };
      if (Array.isArray(parsed.questions) && parsed.questions.length) {
        return NextResponse.json({ questions: parsed.questions });
      }
    } catch (error) {
      console.error(`Quiz model ${model} failed:`, error);
    }
  }
  return NextResponse.json({ error: "Quiz nahi ban saka. Dobara try karo." }, { status: 502 });
}
