import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const groqApiKey = req.headers.get("x-groq-api-key");
    if (!groqApiKey) {
      return NextResponse.json({ error: "Missing Groq API key" }, { status: 401 });
    }

    const body = await req.json();
    const { transcriptContext, settings } = body;
    const generationModel = settings?.generationModel || "llama-3.3-70b-versatile";

    const systemPrompt = `You are an AI assistant analyzing a live meeting transcript. Generate exactly 3 concise, helpful suggestions or insights based on the conversation so far. Return ONLY a JSON object with a single "suggestions" array.
Format:
{
  "suggestions": [
    {
      "type": "insight" | "action" | "question",
      "title": "Short title",
      "preview": "Brief description",
      "why_now": "Why this is relevant right now",
      "expand_prompt": "Prompt to expand this in chat"
    }
  ]
}
Ensure the result is valid JSON.`;

    const userPrompt = `Here is the recent transcript context:\n\n${transcriptContext}`;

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
        response_format: { type: "json_object" },
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      return NextResponse.json({ error: `Groq generation failed: ${errBody}` }, { status: response.status });
    }

    const data = await response.json();
    const contentStr = data.choices?.[0]?.message?.content || "{}";
    let suggestionsData = { suggestions: [] as any[] };
    
    try {
      suggestionsData = JSON.parse(contentStr);
    } catch {
      // If parsing fails fallback to empty
    }

    // fallback mapping if it failed to return 3 items
    while (!suggestionsData.suggestions || suggestionsData.suggestions.length < 3) {
      if (!suggestionsData.suggestions) suggestionsData.suggestions = [];
      suggestionsData.suggestions.push({
        type: "insight",
        title: "No suggestion",
        preview: "Not enough context for a suggestion.",
        why_now: "Waiting for more context",
        expand_prompt: "Can you provide more general insights?",
      });
    }

    return NextResponse.json({ suggestions: suggestionsData.suggestions.slice(0, 3) });
  } catch (error) {
    console.error("Suggestions Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
