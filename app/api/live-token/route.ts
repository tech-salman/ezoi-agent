import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

const ALLOWED_LIVE_MODELS = new Set([
  "gemini-4-live",
  "gemini-3.8-live",
  "gemini-3.8-live-extended-thinking",
  "gemini-3.1-flash-live-preview",
  "gemini-2.5-flash-native-audio-latest",
]);

export async function POST(request: Request) {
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

  let requestedModel = "";
  try {
    const body = (await request.json()) as { model?: unknown };
    if (typeof body.model === "string") {
      requestedModel = body.model.trim();
    }
  } catch {
    // No body sent: fall back to the default model below.
  }

  const envModel = process.env.GEMINI_LIVE_MODEL?.trim() ?? "";
  const model = ALLOWED_LIVE_MODELS.has(requestedModel)
    ? requestedModel
    : ALLOWED_LIVE_MODELS.has(envModel)
      ? envModel
      : "gemini-3.8-live";

  try {
    const client = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });

    const token = await client.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(Date.now() + 60 * 1000),
      },
    });

    if (!token.name) {
      return NextResponse.json(
        { error: "Voice session ka token nahi ban saka. Dobara try karo." },
        { status: 502 },
      );
    }

    return NextResponse.json({ token: token.name, model });
  } catch (error) {
    console.error("Live token failed:", error);
    const rawDetail = error instanceof Error ? error.message : "Unknown error";
    const detail = rawDetail
      .split(apiKey)
      .join("[key hidden]")
      .replace(/AIza[0-9A-Za-z_-]+/g, "[key hidden]")
      .slice(0, 400);
    return NextResponse.json(
      { error: `Voice session start nahi ho saka. Asal wajah: ${detail}` },
      { status: 502 },
    );
  }
}
