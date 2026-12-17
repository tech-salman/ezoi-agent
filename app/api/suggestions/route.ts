import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

/** Live suggestion chips for the current lesson moment. */
export async function POST(request: Request) {
  let lessonTitle = "";
  let stepTitle = "";
  let recent = "";
  let previous: string[] = [];
  try {
    const body = (await request.json()) as Record<string, unknown>;
    lessonTitle = typeof body.lessonTitle === "string" ? body.lessonTitle : "";
    stepTitle = typeof body.stepTitle === "string" ? body.stepTitle : "";
    recent = typeof body.recent === "string" ? body.recent.slice(-1500) : "";
    previous = Array.isArray(body.previous)
      ? body.previous.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return NextResponse.json({ suggestions: [] });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!apiKey || !lessonTitle) {
    return NextResponse.json({ suggestions: [] });
  }

  const ai = new GoogleGenAI({ apiKey });
  for (const model of ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite"]) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Lesson: ${lessonTitle}\nCurrent step: ${stepTitle}\nTeacher recently said: ${recent}\nPrevious suggestions (DO NOT repeat these or anything similar): ${previous.join(" | ")}\nVariation seed: ${Date.now()}`,
        config: {
          systemInstruction: [
            "Create 3 short English suggestion chips a student could tap to CONTINUE the conversation from the teacher's latest response.",
            "Each chip is a topic phrase or short question (max 6 words) asking for deeper explanation, an example, or a related angle.",
            "Base them directly on the teacher's latest response: follow-up angles, examples, why/how questions, and the natural next point, so the discussion keeps flowing.",
            "The 3 suggestions must be completely different from the previous suggestions and from each other. Every refresh must bring fresh angles.",
            'Reply with only JSON: {"suggestions": ["...", "...", "..."]}',
          ].join("\n"),
          responseMimeType: "application/json",
          temperature: 1.1,
        },
      });
      const parsed = JSON.parse(response.text ?? "{}") as {
        suggestions?: unknown;
      };
      const suggestions = Array.isArray(parsed.suggestions)
        ? parsed.suggestions
            .filter((item): item is string => typeof item === "string")
            .slice(0, 3)
        : [];
      return NextResponse.json({ suggestions });
    } catch (error) {
      console.error(`Suggestions model ${model} failed:`, error);
    }
  }
  return NextResponse.json({ suggestions: [] });
}
