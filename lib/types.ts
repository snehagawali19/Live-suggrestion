export interface AppSettings {
  transcriptionModel: string;
  generationModel: string;
  refreshIntervalSec: number;
  liveTranscriptWindowChars: number;
  expandedTranscriptWindowChars: number;
  chatTranscriptWindowChars: number;
  chatHistoryMessages: number;
  groqApiKey: string;
  suggestionTemperature: number;
  chatTemperature: number;
  suggestionMaxTokens: number;
  chatMaxTokens: number;
  liveSuggestionPrompt: string;
  expandedAnswerPrompt: string;
  chatPrompt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  source: string;
  timestamp: string;
  content: string;
}

export interface Suggestion {
  id?: string;
  type: string;
  title: string;
  preview: string;
  why_now: string;
  expand_prompt: string;
  timestamp?: string;
}

export interface SuggestionBatch {
  id: string;
  timestamp: string;
  suggestions: Suggestion[];
}

export interface TranscriptChunk {
  id: string;
  timestamp: string;
  text: string;
  source: "auto" | "manual";
}
