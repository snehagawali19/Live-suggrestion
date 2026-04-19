import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const groqApiKey = req.headers.get("x-groq-api-key");
    if (!groqApiKey) {
      return NextResponse.json({ error: "Missing Groq API key" }, { status: 401 });
    }

    const body = await req.json();
    const { mode, question, transcriptContext, chatHistory, settings } = body;
    const generationModel = settings?.generationModel || "llama-3.3-70b-versatile";

    const systemPrompt = `You are a helpful AI assistant connected to a live meeting. You have access to the meeting transcript. Provide concise and accurate answers to the user's questions or requests, based strictly on the transcription provided if relevant.`;

    const userPrompt = `Meeting context:\n${transcriptContext}\n\nChat history:\n${chatHistory}\n\nUser Question:\n${question}`;

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${groqApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: generationModel,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.5,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      return NextResponse.json({ error: `Groq generation failed: ${errBody}` }, { status: response.status });
    }

    const data = await response.json();
    const answer = data.choices?.[0]?.message?.content || "No answer generated.";

    return NextResponse.json({ answer });
  } catch (error) {
    console.error("Chat Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
