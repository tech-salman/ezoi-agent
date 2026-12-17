import { GoogleGenAI, Modality } from "@google/genai";
import { NextResponse } from "next/server";

/** Generates an image from a text prompt for the chat dock. */
export async function POST(request: Request) {
  let prompt = "";
  let image = "";
  try {
    const body = (await request.json()) as {
      prompt?: unknown;
      image?: unknown;
    };
    prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    image = typeof body.image === "string" ? body.image : "";
  } catch {
    return NextResponse.json({ error: "Prompt nahi mila." }, { status: 400 });
  }

  if (!prompt || prompt.length > 2000) {
    return NextResponse.json(
      { error: "Tasveer ke liye kuch likho, masalan: ek billi ki tasveer banao." },
      { status: 400 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!apiKey) {
    return NextResponse.json({ error: "Key nahi mili." }, { status: 500 });
  }

  const ai = new GoogleGenAI({ apiKey });

  // Train the image prompt: turn the request into a rich visual scene
  // description that shows the concept, with no text in the picture.
  let visualPrompt = prompt;
  try {
    const enhanced = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: visualPrompt,
      config: {
        systemInstruction: [
          "You write image generation prompts that VISUALIZE concepts.",
          "Turn the request into one rich English scene description: the actual objects, people, process, movement and relationships that make the concept clear at a glance.",
          "Think like a textbook illustrator: show cause and effect, before and after, inside and outside, parts working together, whichever reveals the concept.",
          "Specify style: clean realistic educational illustration, clear composition, good lighting, one focal point.",
          "STRICTLY forbid any text, words, letters, numbers, labels, captions or signs in the image.",
          "Reply with only the image prompt, nothing else.",
        ].join("\n"),
      },
    });
    if (enhanced.text?.trim()) visualPrompt = enhanced.text.trim();
  } catch {
    // keep original prompt
  }
  const models = [
    "gemini-3.1-flash-image",
    "gemini-2.5-flash-image",
    "gemini-3.1-flash-lite-image",
    "gemini-3-pro-image",
  ];
  let lastError = "";
  const fallbackStatuses: number[] = [];

  for (const model of models) {
    try {
      const imageMatch = image.match(
        /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/,
      );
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
                  text: `Is tasveer ko bunyaad bana kar nayi tasveer generate karo. Hidayat: ${visualPrompt}`,
                },
              ],
            },
          ]
        : prompt;
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          responseModalities: [Modality.TEXT, Modality.IMAGE],
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const mimeType = part.inlineData.mimeType ?? "image/png";
          return NextResponse.json({
            image: `data:${mimeType};base64,${part.inlineData.data}`,
          });
        }
      }
      console.error(`Image model ${model} returned no image.`);
    } catch (error) {
      console.error(`Image model ${model} failed:`, error);
      lastError =
        error instanceof Error ? error.message : JSON.stringify(error);
    }
  }

  // Free fallback: Gemini image models have no free quota on this key
  // (429), so generate through Pollinations, which needs no key.
  const pollinationsKey = process.env.POLLINATIONS_API_KEY?.trim();
  if (pollinationsKey) {
    try {
      const seed = Math.floor(Math.random() * 1_000_000);
      const keyed = await fetch(
        `https://gen.pollinations.ai/image/${encodeURIComponent(
          image
            ? `${visualPrompt}. Create a new image inspired by the uploaded reference image.`
            : visualPrompt,
        )}?width=1024&height=1024&seed=${seed}`,
        { headers: { Authorization: `Bearer ${pollinationsKey}` } },
      );
      if (keyed.ok) {
        const buffer = Buffer.from(await keyed.arrayBuffer());
        if (buffer.length > 1000) {
          const mimeType = keyed.headers.get("content-type") ?? "image/jpeg";
          return NextResponse.json({
            image: `data:${mimeType};base64,${buffer.toString("base64")}`,
          });
        }
      }
      console.error(`Pollinations keyed status ${keyed.status}`);
    } catch (error) {
      console.error("Pollinations keyed failed:", error);
    }
  }

  const fallbackPrompt = image
    ? `${visualPrompt}. Create a new image inspired by the uploaded reference image.`
    : visualPrompt;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      // No query parameters: this free endpoint requires an API key
      // as soon as any parameter (width, seed, ...) is present.
      const attemptPrompt =
        attempt === 0
          ? fallbackPrompt
          : `${fallbackPrompt} (different variation ${attempt})`;
      const fallback = await fetch(
        `https://gen.pollinations.ai/image/${encodeURIComponent(attemptPrompt)}`,
      );
      if (fallback.ok) {
        const buffer = Buffer.from(await fallback.arrayBuffer());
        if (buffer.length > 1000) {
          const mimeType =
            fallback.headers.get("content-type") ?? "image/jpeg";
          return NextResponse.json({
            image: `data:${mimeType};base64,${buffer.toString("base64")}`,
          });
        }
      }
      fallbackStatuses.push(fallback.status);
      console.error(
        `Pollinations attempt ${attempt + 1} status ${fallback.status}`,
      );
    } catch (error) {
      console.error(`Pollinations attempt ${attempt + 1} failed:`, error);
    }
    if (attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }

  // Older free endpoint: 1 image every 45 seconds per network.
  // Wait patiently and retry instead of failing immediately.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const seed = Math.floor(Math.random() * 1_000_000);
      const fallback = await fetch(
        `https://image.pollinations.ai/prompt/${encodeURIComponent(
          fallbackPrompt,
        )}?width=1024&height=1024&nologo=true&seed=${seed}`,
      );
      if (fallback.ok) {
        const buffer = Buffer.from(await fallback.arrayBuffer());
        if (buffer.length > 1000) {
          const mimeType =
            fallback.headers.get("content-type") ?? "image/jpeg";
          return NextResponse.json({
            image: `data:${mimeType};base64,${buffer.toString("base64")}`,
          });
        }
      }
      fallbackStatuses.push(fallback.status);
      console.error(
        `Old Pollinations attempt ${attempt + 1} status ${fallback.status}`,
      );
    } catch (error) {
      console.error(`Old Pollinations attempt ${attempt + 1} failed:`, error);
    }
    if (attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 15000));
    }
  }

  const safeDetail = lastError
    .replace(/AIza[0-9A-Za-z_-]+/g, "[key]")
    .slice(0, 300);
  return NextResponse.json(
    {
      error: safeDetail.includes("429")
        ? `Tasveer nahi ban saki. Gemini ke image models ka free quota khatam hai aur backup service bhi jawab nahi de rahi (status: ${fallbackStatuses.join(", ") || "network error"}). Thodi dair baad dobara try karo.`
        : "Tasveer nahi ban saki. Dobara try karo.",
    },
    { status: 502 },
  );
}
