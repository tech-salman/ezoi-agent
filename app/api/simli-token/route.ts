import { generateSimliSessionToken } from "simli-client";
import { NextResponse } from "next/server";

export async function POST() {
  const apiKey = process.env.SIMLI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  const faceId = process.env.SIMLI_FACE_ID?.trim().replace(/^["']|["']$/g, "");

  if (!apiKey || !faceId) {
    return NextResponse.json(
      {
        error:
          "SIMLI_API_KEY ya SIMLI_FACE_ID .env.local mein nahi hai. Avatar ke baghair class chalegi.",
      },
      { status: 501 },
    );
  }

  try {
    const { session_token } = await generateSimliSessionToken({
      apiKey,
      config: {
        faceId,
        handleSilence: true,
        maxSessionLength: 600,
        maxIdleTime: 60,
      },
    });
    return NextResponse.json({ session_token });
  } catch (error) {
    console.error("Simli token failed:", error);
    const detail =
      error instanceof Error
        ? error.message
        : typeof error === "string"
          ? error
          : JSON.stringify(error);
    return NextResponse.json(
      { error: `Avatar start nahi ho saka. Asal wajah: ${detail.slice(0, 300)}` },
      { status: 502 },
    );
  }
}
