import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const groqApiKey = req.headers.get("x-groq-api-key");
    if (!groqApiKey) {
      return NextResponse.json({ error: "Missing Groq API key" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as Blob | null;
    const model = formData.get("model") as string | null || "whisper-large-v3";
    const language = formData.get("language") as string | null || "en";

    if (!file) {
      return NextResponse.json({ error: "No audio file provided" }, { status: 400 });
    }

    const groqFormData = new FormData();
    groqFormData.append("file", file, "audio.webm");
    groqFormData.append("model", model);
    groqFormData.append("language", language);
    groqFormData.append("response_format", "json");

    const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${groqApiKey}`,
      },
      body: groqFormData,
    });

    if (!response.ok) {
      const errBody = await response.text();
      return NextResponse.json({ error: `Groq transcription failed: ${errBody}` }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json({ text: data.text });
  } catch (error) {
    console.error("Transcription Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
