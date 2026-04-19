import { AppSettings, ChatMessage, Suggestion, SuggestionBatch, TranscriptChunk } from "./types";

export function getRecentTranscriptText(chunks: TranscriptChunk[], maxChars: number): string {
  let combined = "";
  for (let i = chunks.length - 1; i >= 0; i--) {
    const nextStr = `[${chunks[i].timestamp}] ${chunks[i].text}\n`;
    if (combined.length + nextStr.length > maxChars) break;
    combined = nextStr + combined;
  }
  return combined;
}

export function formatTimestamp(isoString: string | undefined): string {
  if (!isoString) return "";
  try {
    const d = new Date(isoString);
    return isNaN(d.getTime()) ? isoString : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return isoString;
  }
}


export function nowIso(): string {
  return new Date().toISOString();
}

export function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).substring(2, 11)}`;
}

export function compactSuggestionHistory(suggestions: Suggestion[], limit: number): Suggestion[] {
  return suggestions.slice(0, limit);
}

export function recentChatForPrompt(chat: ChatMessage[], max: number): ChatMessage[] {
  const filtered = chat.filter((c) => c.role !== "system");
  return filtered.slice(Math.max(0, filtered.length - max));
}

export function buildExportPayload({
  settings,
  transcriptChunks,
  suggestionBatches,
  chatMessages,
}: {
  settings: AppSettings;
  transcriptChunks: TranscriptChunk[];
  suggestionBatches: SuggestionBatch[];
  chatMessages: ChatMessage[];
}) {
  return { settings, transcriptChunks, suggestionBatches, chatMessages };
}

export function exportAsFile(filename: string, content: string, type: string) {
  if (typeof document === "undefined") return;
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}
