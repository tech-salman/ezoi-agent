import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

type ChatRequest = {
  message?: unknown;
  characterName?: unknown;
  characterGender?: unknown;
  characterStyle?: unknown;
  personality?: unknown;
  lessonTitle?: unknown;
  stepTitle?: unknown;
  history?: unknown;
  image?: unknown;
};

/**
 * Text reply for the chat dock when no live voice lesson is running,
 * so the chat always answers, lesson or no lesson.
 */
export async function POST(request: Request) {
  let body: ChatRequest;
  try {
    body = (await request.json()) as ChatRequest;
  } catch {
    return NextResponse.json({ error: "Message nahi mila." }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  const image = typeof body.image === "string" ? body.image : "";
  if ((!message && !image) || message.length > 2000 || image.length > 6_000_000) {
    return NextResponse.json({ error: "Message theek nahi hai." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!apiKey) {
    return NextResponse.json({ error: "Key nahi mili." }, { status: 500 });
  }

  const name = typeof body.characterName === "string" ? body.characterName : "Ayesha";
  const gender = typeof body.characterGender === "string" ? body.characterGender : "Female";
  const style = typeof body.characterStyle === "string" ? body.characterStyle : "";
  const personality = typeof body.personality === "string" ? body.personality : "";
  const lessonTitle = typeof body.lessonTitle === "string" ? body.lessonTitle : "";
  const stepTitle = typeof body.stepTitle === "string" ? body.stepTitle : "";
  const history = typeof body.history === "string" ? body.history.slice(-3000) : "";

  const ai = new GoogleGenAI({ apiKey });
  const models = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
  let lastError = "";

  for (const model of models) {
    try {
      const imageMatch = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      const contents = imageMatch
        ? [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    mimeType: imageMatch[1],
                    data: imageMatch[2],
                  },
                },
                {
                  text:
                    message ||
                    "Is tasveer ko dekho aur Roman Urdu mein batao is mein kya hai, aur agar sawal hai to us ka jawab do.",
                },
              ],
            },
          ]
        : message;
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: [
            `You are ${name}, the teacher in Ezoi Agent, a live AI teacher for one Pakistani student. Your gender is ${gender}. ${style}`,
            personality ? `PERSONALITY: ${personality}` : "",
            "Reply in natural Roman Urdu, the way Pakistanis type Urdu in English letters. English technical terms stay in English.",
            "Give rich, complete, high-quality replies: explain the core idea simply, then how and why, with a real-life example, and end with the key takeaway. Never give a minimal one or two line reply. Use markdown headings, bold and lists when they help.",
            "Do NOT end every reply with a question. End with a clear conclusion most of the time; ask a question only occasionally.",
            lessonTitle
              ? `Current lesson: ${lessonTitle}. Current step: ${stepTitle}.`
              : "No lesson is running right now. Chat normally, and if the student wants to learn something, suggest they write the topic above and press Start Lesson.",
            history ? `Conversation so far:\n${history}` : "",
          ]
            .filter(Boolean)
            .join("\n"),
        },
      });
      const reply = response.text?.trim();
      if (reply) {
        return NextResponse.json({ reply });
      }
    } catch (error) {
      console.error(`Chat model ${model} failed:`, error);
      lastError = error instanceof Error ? error.message : String(error);
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }

  const busy = /503|429|UNAVAILABLE|high demand|quota/i.test(lastError);
  return NextResponse.json(
    {
      error: busy
        ? "Gemini is waqt bohat busy hai, jawab nahi aa saka. Kuch seconds ruk kar dobara try karo."
        : `Jawab nahi aa saka. Wajah: ${lastError.replace(/AIza[0-9A-Za-z_-]+/g, "[key]").slice(0, 200)}`,
    },
    { status: 502 },
  );
}
