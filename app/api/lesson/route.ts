import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

type LessonStep = {
  title: string;
  narrationUrdu: string;
  keyPoints: string[];
  diagram: {
    title: string;
    nodes: { label: string; detail: string }[];
  };
};

type Lesson = {
  title: string;
  steps: LessonStep[];
};

const lessonSchema = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "Short lesson title in English",
    },
    steps: {
      type: "array",
      description:
        "As many sections as the topic actually needs. Small topics need fewer, big topics need more. Do not force 5 or 6.",
      items: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description: "Short step title in English, e.g. 'Power stroke'",
          },
          narrationUrdu: {
            type: "string",
            description:
              "What the teacher says in this step, written in Urdu script, simple spoken Urdu, 3 to 5 sentences",
          },
          keyPoints: {
            type: "array",
            items: { type: "string" },
            description: "Short key points in English",
          },
          diagram: {
            type: "object",
            properties: {
              title: { type: "string" },
              nodes: {
                type: "array",
                description:
                  "Planned sub-topics for this section, as many as this section needs (2 or more). Vary the count between sections; do not use the same count everywhere.",
                items: {
                  type: "object",
                  properties: {
                    label: {
                      type: "string",
                      description: "Short English label for one diagram box",
                    },
                    detail: {
                      type: "string",
                      description: "One short English line explaining the box",
                    },
                  },
                  required: ["label", "detail"],
                },
              },
            },
            required: ["title", "nodes"],
          },
        },
        required: ["title", "narrationUrdu", "keyPoints", "diagram"],
      },
    },
  },
  required: ["title", "steps"],
};

function isValidLesson(value: unknown): value is Lesson {
  if (!value || typeof value !== "object") return false;
  const lesson = value as Partial<Lesson>;
  if (typeof lesson.title !== "string" || !Array.isArray(lesson.steps)) {
    return false;
  }
  if (lesson.steps.length < 3) return false;
  return lesson.steps.every(
    (step) =>
      step &&
      typeof step.title === "string" &&
      typeof step.narrationUrdu === "string" &&
      Array.isArray(step.keyPoints) &&
      step.diagram &&
      typeof step.diagram.title === "string" &&
      Array.isArray(step.diagram.nodes) &&
      step.diagram.nodes.every(
        (node) =>
          node &&
          typeof node.label === "string" &&
          typeof node.detail === "string",
      ),
  );
}

export async function POST(request: Request) {
  let topic = "";
  try {
    const body = (await request.json()) as { topic?: unknown };
    topic = typeof body.topic === "string" ? body.topic.trim() : "";
  } catch {
    return NextResponse.json(
      { error: "Topic theek se nahi mila. Dobara likh kar try karo." },
      { status: 400 },
    );
  }

  if (topic.length < 3 || topic.length > 200) {
    return NextResponse.json(
      { error: "Topic 3 se 200 characters ke darmiyan likho." },
      { status: 400 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY .env.local mein nahi mili. Key daal kar dev server restart karo.",
      },
      { status: 500 },
    );
  }

  // If the main model is busy (503 high demand), fall back to the next
  // verified text model instead of failing the whole lesson.
  const models = [
    process.env.GEMINI_TEXT_MODEL,
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
  ].filter(
    (model, index, list): model is string =>
      Boolean(model) && list.indexOf(model) === index,
  );
  const ai = new GoogleGenAI({ apiKey });

  try {
    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null =
      null;
    let lastError: unknown = null;

    for (const model of models) {
      try {
        response = await ai.models.generateContent({
          model,
          contents: `Topic: ${topic}`,
          config: {
            systemInstruction: [
              "You are the lesson planner for Ezoi Agent, a live AI teacher for a Pakistani student.",
              "Turn the topic into a step-by-step lesson with as many sections as the topic actually needs, from introduction to summary. A small topic may need only 3 or 4 sections, a big topic may need 8 to 12. Do not force 5 or 6 sections. Each section has as many planned sub-topics (diagram nodes) as it needs, 2 or more, varying between sections.",
              "The teacher speaks simple, friendly spoken Urdu. Write narrationUrdu in Urdu script, 3 to 5 short sentences per step, as if speaking to one student.",
              "Step titles, key points and diagram labels stay in English, like labels on a classroom board.",
              "Each diagram must show the flow of that step as 2 to 5 boxes in order.",
              "Be factually correct. Do not invent numbers, names or dates. If the topic is unclear, teach the most common meaning of it.",
            ].join("\n"),
            responseMimeType: "application/json",
            responseJsonSchema: lessonSchema,
          },
        });
        break;
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : "";
        const busy =
          message.includes("404") ||
          message.includes("503") ||
          message.includes("429") ||
          message.includes("UNAVAILABLE") ||
          message.includes("high demand");
        console.error(`Lesson planner model ${model} failed:`, error);
        if (!busy) throw error;
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }

    if (!response) {
      throw lastError ?? new Error("All lesson models are busy.");
    }

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: "Gemini ne khaali jawab diya. Dobara Start Lesson dabao." },
        { status: 502 },
      );
    }

    const lesson: unknown = JSON.parse(text);
    if (!isValidLesson(lesson)) {
      return NextResponse.json(
        { error: "Lesson ka format theek nahi aaya. Dobara try karo." },
        { status: 502 },
      );
    }

    return NextResponse.json({ lesson });
  } catch (error) {
    console.error("Lesson planner failed:", error);
    const rawDetail =
      error instanceof Error ? error.message : "Unknown error";
    const detail = rawDetail
      .split(apiKey)
      .join("[key hidden]")
      .replace(/AIza[0-9A-Za-z_-]+/g, "[key hidden]")
      .slice(0, 400);
    const busy =
      detail.includes("503") ||
      detail.includes("429") ||
      detail.includes("UNAVAILABLE") ||
      detail.includes("high demand");
    return NextResponse.json(
      {
        error: busy
          ? "Gemini is waqt bohot busy hai, lesson nahi ban saka. Aik minute ruk kar dobara Start Lesson dabao."
          : `Lesson nahi ban saka. Asal wajah: ${detail}`,
      },
      { status: 502 },
    );
  }
}
