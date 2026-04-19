import { AppSettings } from "./types";

export const LOCAL_STORAGE_SETTINGS_KEY = "live_meeting_copilot_settings";

export const DEFAULT_SETTINGS: AppSettings = {
  transcriptionModel: "whisper-large-v3",
  generationModel: "llama-3.3-70b-versatile",
  refreshIntervalSec: 15,
  liveTranscriptWindowChars: 4000,
  expandedTranscriptWindowChars: 8000,
  chatTranscriptWindowChars: 8000,
  chatHistoryMessages: 10,
  groqApiKey: "",
  suggestionTemperature: 0.3,
  chatTemperature: 0.5,
  suggestionMaxTokens: 512,
  chatMaxTokens: 512,
  liveSuggestionPrompt: "You are an AI assistant analyzing a live meeting transcript. Generate exactly 3 concise, helpful suggestions or insights based on the conversation so far.",
  expandedAnswerPrompt: "You are an AI assistant connected to a live meeting. The user has selected a suggestion. Elaborate on this based on the transcript context.",
  chatPrompt: "You are a helpful AI assistant connected to a live meeting. Answer user queries based on the meeting transcription."
};
