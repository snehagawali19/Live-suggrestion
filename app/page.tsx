"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChatPanel } from "@/components/ChatPanel";
import { SettingsPanel } from "@/components/SettingsPanel";
import { SuggestionsPanel } from "@/components/SuggestionsPanel";
import { TranscriptPanel } from "@/components/TranscriptPanel";
import { DEFAULT_SETTINGS, LOCAL_STORAGE_SETTINGS_KEY } from "@/lib/defaults";
import { AppSettings, ChatMessage, Suggestion, SuggestionBatch, TranscriptChunk } from "@/lib/types";
import {
  buildExportPayload,
  compactSuggestionHistory,
  exportAsFile,
  getRecentTranscriptText,
  nowIso,
  recentChatForPrompt,
  uid
} from "@/lib/utils";

type QueuedAudio = { blob: Blob; source: "auto" | "manual" };

function buildTextExport(params: {
  transcriptChunks: TranscriptChunk[];
  suggestionBatches: SuggestionBatch[];
  chatMessages: ChatMessage[];
  settings: AppSettings;
}): string {
  const { transcriptChunks, suggestionBatches, chatMessages, settings } = params;
  const lines: string[] = [];
  lines.push(`# Session Export (${nowIso()})`);
  lines.push("");
  lines.push("## Settings");
  lines.push(`- transcriptionModel: ${settings.transcriptionModel}`);
  lines.push(`- generationModel: ${settings.generationModel}`);
  lines.push(`- refreshIntervalSec: ${settings.refreshIntervalSec}`);
  lines.push(`- liveTranscriptWindowChars: ${settings.liveTranscriptWindowChars}`);
  lines.push(`- expandedTranscriptWindowChars: ${settings.expandedTranscriptWindowChars}`);
  lines.push(`- chatTranscriptWindowChars: ${settings.chatTranscriptWindowChars}`);
  lines.push("");
  lines.push("## Transcript");
  for (const chunk of transcriptChunks) {
    lines.push(`[${chunk.timestamp}] (${chunk.source}) ${chunk.text}`);
  }
  lines.push("");
  lines.push("## Suggestion Batches");
  for (const batch of suggestionBatches) {
    lines.push(`- Batch ${batch.id} @ ${batch.timestamp}`);
    batch.suggestions.forEach((s, index) => {
      lines.push(`  ${index + 1}. [${s.type}] ${s.title}`);
      lines.push(`     preview: ${s.preview}`);
      lines.push(`     why_now: ${s.why_now}`);
      lines.push(`     expand_prompt: ${s.expand_prompt}`);
      lines.push(`     timestamp: ${s.timestamp}`);
    });
  }
  lines.push("");
  lines.push("## Chat");
  for (const message of chatMessages) {
    lines.push(`[${message.timestamp}] ${message.role}/${message.source}: ${message.content}`);
  }
  return lines.join("\n");
}

function pickSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus"
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

export default function HomePage() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  const [transcriptChunks, setTranscriptChunks] = useState<TranscriptChunk[]>([]);
  const [suggestionBatches, setSuggestionBatches] = useState<SuggestionBatch[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSuggestionsLoading, setIsSuggestionsLoading] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const [chatInput, setChatInput] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  const transcriptBodyRef = useRef<HTMLDivElement | null>(null);
  const chatBodyRef = useRef<HTMLDivElement | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioQueueRef = useRef<QueuedAudio[]>([]);
  const nextChunkSourceRef = useRef<"auto" | "manual">("auto");
  const isProcessingQueueRef = useRef(false);
  const refreshLockRef = useRef(false);

  const settingsRef = useRef(settings);
  const transcriptRef = useRef(transcriptChunks);
  const suggestionsRef = useRef(suggestionBatches);
  const chatRef = useRef(chatMessages);

  useEffect(() => {
    settingsRef.current = settings;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    }
  }, [settings]);

  useEffect(() => {
    transcriptRef.current = transcriptChunks;
  }, [transcriptChunks]);

  useEffect(() => {
    suggestionsRef.current = suggestionBatches;
  }, [suggestionBatches]);

  useEffect(() => {
    chatRef.current = chatMessages;
  }, [chatMessages]);

  useEffect(() => {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_SETTINGS_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      setSettings({ ...DEFAULT_SETTINGS, ...parsed });
    } catch {
      // Ignore invalid storage.
    }
  }, []);

  useEffect(() => {
    const node = transcriptBodyRef.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [transcriptChunks.length]);

  useEffect(() => {
    const node = chatBodyRef.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [chatMessages.length]);

  const enqueueAudio = useCallback((blob: Blob, source: "auto" | "manual") => {
    if (blob.size <= 0) return;
    audioQueueRef.current.push({ blob, source });
  }, []);

  const fetchSuggestions = useCallback(async () => {
    const currentSettings = settingsRef.current;
    if (!currentSettings.groqApiKey) return;

    const transcriptContext = getRecentTranscriptText(
      transcriptRef.current,
      currentSettings.liveTranscriptWindowChars
    );
    if (!transcriptContext.trim()) return;

    setSuggestionError(null);
    setIsSuggestionsLoading(true);

    const flattened = suggestionsRef.current.flatMap((batch) => batch.suggestions);
    const suggestionHistory = compactSuggestionHistory(flattened, 12);

    const response = await fetch("/api/suggestions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-groq-api-key": currentSettings.groqApiKey
      },
      body: JSON.stringify({
        settings: currentSettings,
        transcriptContext,
        suggestionHistory,
        timestamp: nowIso()
      })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error || "Suggestion request failed.");
    }

    const suggestions = Array.isArray(data?.suggestions) ? (data.suggestions as Suggestion[]) : [];
    if (suggestions.length !== 3) {
      throw new Error("Suggestion response was not exactly 3 items.");
    }

    const batch: SuggestionBatch = {
      id: uid("batch"),
      timestamp: nowIso(),
      suggestions: suggestions.map((s) => ({ ...s, timestamp: s.timestamp || nowIso() }))
    };
    setSuggestionBatches((prev) => [batch, ...prev]);
  }, []);

  const processAudioQueue = useCallback(async () => {
    if (isProcessingQueueRef.current) return;
    const currentSettings = settingsRef.current;
    if (!currentSettings.groqApiKey) return;

    isProcessingQueueRef.current = true;
    setIsTranscribing(true);
    setTranscriptError(null);

    let anyTranscriptAdded = false;
    let shouldAutoSuggest = false;
    while (audioQueueRef.current.length > 0) {
      const item = audioQueueRef.current.shift();
      if (!item) continue;

      const fileType = item.blob.type || "audio/webm";
      const extension = fileType.includes("ogg") ? "ogg" : fileType.includes("mp4") ? "m4a" : "webm";
      const file = new File([item.blob], `chunk-${Date.now()}.${extension}`, { type: fileType });

      const formData = new FormData();
      formData.append("file", file);
      formData.append("model", currentSettings.transcriptionModel);
      formData.append("language", "en");

      try {
        const response = await fetch("/api/transcribe", {
          method: "POST",
          headers: {
            "x-groq-api-key": currentSettings.groqApiKey
          },
          body: formData
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || "Transcription failed.");
        }
        const text = String(data?.text || "").trim();
        if (text) {
          anyTranscriptAdded = true;
          if (item.source === "auto") {
            shouldAutoSuggest = true;
          }
          setTranscriptChunks((prev) => [
            ...prev,
            { id: uid("chunk"), timestamp: nowIso(), text, source: item.source }
          ]);
        }
      } catch (error) {
        setTranscriptError(error instanceof Error ? error.message : "Transcription failed.");
      }
    }

    setIsTranscribing(false);
    isProcessingQueueRef.current = false;

    if (anyTranscriptAdded && shouldAutoSuggest) {
      try {
        await fetchSuggestions();
      } catch (error) {
        setSuggestionError(error instanceof Error ? error.message : "Suggestion refresh failed.");
      } finally {
        setIsSuggestionsLoading(false);
      }
    }
  }, [fetchSuggestions]);

  const attachRecorder = useCallback(
    (stream: MediaStream, intervalSec: number) => {
      const mimeType = pickSupportedMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorder.ondataavailable = (event: BlobEvent) => {
        const source = nextChunkSourceRef.current;
        nextChunkSourceRef.current = "auto";
        enqueueAudio(event.data, source);
        void processAudioQueue();
      };
      recorder.onerror = () => {
        setTranscriptError("Microphone recording error occurred.");
      };
      recorder.start(Math.max(10, intervalSec) * 1000);
      recorderRef.current = recorder;
    },
    [enqueueAudio, processAudioQueue]
  );

  const startRecording = useCallback(async () => {
    setTranscriptError(null);
    setStatusMessage(null);
    const apiKey = settingsRef.current.groqApiKey.trim();
    if (!apiKey) {
      setTranscriptError("Paste your Groq API key in Settings before starting.");
      setSettingsOpen(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      attachRecorder(stream, settingsRef.current.refreshIntervalSec);
      setIsRecording(true);
      setStatusMessage("Microphone started. New transcript chunks appear every interval.");
    } catch (error) {
      setTranscriptError(
        error instanceof Error
          ? `Microphone permission error: ${error.message}`
          : "Unable to access microphone."
      );
    }
  }, [attachRecorder]);

  const stopRecording = useCallback(() => {
    setStatusMessage("Microphone stopped.");
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    recorderRef.current = null;

    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    streamRef.current = null;
    setIsRecording(false);
  }, []);

  useEffect(() => {
    if (!isRecording) return;
    const stream = streamRef.current;
    if (!stream) return;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    attachRecorder(stream, settings.refreshIntervalSec);
    setStatusMessage(`Refresh interval updated to ${settings.refreshIntervalSec}s.`);
  }, [attachRecorder, isRecording, settings.refreshIntervalSec]);

  const waitForQueueIdle = useCallback(async (timeoutMs: number) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const busy = isProcessingQueueRef.current || audioQueueRef.current.length > 0;
      if (!busy) return;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }, []);

  const manualRefresh = useCallback(async () => {
    if (refreshLockRef.current) return;
    refreshLockRef.current = true;
    setIsManualRefreshing(true);
    setSuggestionError(null);

    try {
      const recorder = recorderRef.current;
      if (isRecording && recorder && recorder.state === "recording") {
        nextChunkSourceRef.current = "manual";
        recorder.requestData();
        await waitForQueueIdle(15000);
      }
      await fetchSuggestions();
    } catch (error) {
      setSuggestionError(error instanceof Error ? error.message : "Manual refresh failed.");
    } finally {
      setIsSuggestionsLoading(false);
      setIsManualRefreshing(false);
      refreshLockRef.current = false;
    }
  }, [enqueueAudio, fetchSuggestions, isRecording, waitForQueueIdle]);

  const requestChatAnswer = useCallback(
    async ({
      mode,
      question,
      nextHistory
    }: {
      mode: "chat" | "expanded";
      question: string;
      nextHistory: ChatMessage[];
    }) => {
      const currentSettings = settingsRef.current;
      if (!currentSettings.groqApiKey) {
        setChatError("Paste your Groq API key in Settings before chatting.");
        setSettingsOpen(true);
        return;
      }

      setIsChatLoading(true);
      setChatError(null);

      const transcriptWindow =
        mode === "expanded"
          ? currentSettings.expandedTranscriptWindowChars
          : currentSettings.chatTranscriptWindowChars;

      const transcriptContext = getRecentTranscriptText(transcriptRef.current, transcriptWindow);
      const chatHistoryForPrompt = recentChatForPrompt(nextHistory, currentSettings.chatHistoryMessages)
        .map((m) => `${m.role}: ${m.content}`)
        .join("\n");

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-groq-api-key": currentSettings.groqApiKey
          },
          body: JSON.stringify({
            mode,
            question,
            transcriptContext,
            chatHistory: chatHistoryForPrompt,
            settings: currentSettings
          })
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || "Chat request failed.");
        }

        const assistantMessage: ChatMessage = {
          id: uid("chat"),
          role: "assistant",
          source: "assistant",
          timestamp: nowIso(),
          content: String(data?.answer || "").trim() || "No answer returned."
        };
        setChatMessages((prev) => [...prev, assistantMessage]);
      } catch (error) {
        setChatError(error instanceof Error ? error.message : "Chat generation failed.");
      } finally {
        setIsChatLoading(false);
      }
    },
    []
  );

  const onSuggestionClick = useCallback(
    (suggestion: Suggestion) => {
      const userMessage: ChatMessage = {
        id: uid("chat"),
        role: "user",
        source: "suggestion_click",
        timestamp: nowIso(),
        content: `[${suggestion.type}] ${suggestion.title}\n${suggestion.preview}`
      };
      const nextHistory = [...chatRef.current, userMessage];
      setChatMessages(nextHistory);

      const expansionQuestion = [
        `Suggestion title: ${suggestion.title}`,
        `Suggestion preview: ${suggestion.preview}`,
        `Why now: ${suggestion.why_now}`,
        `Expand prompt: ${suggestion.expand_prompt}`
      ].join("\n");

      void requestChatAnswer({
        mode: "expanded",
        question: expansionQuestion,
        nextHistory
      });
    },
    [requestChatAnswer]
  );

  const onChatSubmit = useCallback(() => {
    const question = chatInput.trim();
    if (!question || isChatLoading) return;
    setChatInput("");

    const userMessage: ChatMessage = {
      id: uid("chat"),
      role: "user",
      source: "typed",
      timestamp: nowIso(),
      content: question
    };

    const nextHistory = [...chatRef.current, userMessage];
    setChatMessages(nextHistory);

    void requestChatAnswer({
      mode: "chat",
      question,
      nextHistory
    });
  }, [chatInput, isChatLoading, requestChatAnswer]);

  const exportJson = useCallback(() => {
    const payload = buildExportPayload({
      settings: settingsRef.current,
      transcriptChunks: transcriptRef.current,
      suggestionBatches: suggestionsRef.current,
      chatMessages: chatRef.current
    });
    exportAsFile(
      `session-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
      JSON.stringify(payload, null, 2),
      "application/json"
    );
  }, []);

  const exportText = useCallback(() => {
    const text = buildTextExport({
      transcriptChunks: transcriptRef.current,
      suggestionBatches: suggestionsRef.current,
      chatMessages: chatRef.current,
      settings: settingsRef.current
    });
    exportAsFile(
      `session-${new Date().toISOString().replace(/[:.]/g, "-")}.txt`,
      text,
      "text/plain"
    );
  }, []);

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, [stopRecording]);

  const refreshDisabled = useMemo(
    () => isManualRefreshing || isSuggestionsLoading || isTranscribing,
    [isManualRefreshing, isSuggestionsLoading, isTranscribing]
  );

  return (
    <main className="appRoot">
      <header className="appHeader">
        <h1>TwinMind - Live Suggestions Web App (Reference Mockup)</h1>
        <p>3-column layout - Transcript - Live Suggestions - Chat</p>
      </header>

      <div className="threeColLayout">
        <TranscriptPanel
          chunks={transcriptChunks}
          isRecording={isRecording}
          isTranscribing={isTranscribing}
          statusMessage={statusMessage}
          errorMessage={transcriptError}
          onStart={startRecording}
          onStop={stopRecording}
          onOpenSettings={() => setSettingsOpen(true)}
          onExportJson={exportJson}
          onExportText={exportText}
          bodyRef={transcriptBodyRef}
        />
        <SuggestionsPanel
          batches={suggestionBatches}
          isLoading={isSuggestionsLoading}
          errorMessage={suggestionError}
          refreshIntervalSec={settings.refreshIntervalSec}
          onManualRefresh={manualRefresh}
          refreshDisabled={refreshDisabled}
          onSuggestionClick={onSuggestionClick}
        />
        <ChatPanel
          messages={chatMessages}
          input={chatInput}
          setInput={setChatInput}
          onSubmit={onChatSubmit}
          isLoading={isChatLoading}
          errorMessage={chatError}
          bodyRef={chatBodyRef}
        />
      </div>

      <SettingsPanel
        open={settingsOpen}
        settings={settings}
        onChange={setSettings}
        onClose={() => setSettingsOpen(false)}
        onReset={() => setSettings(DEFAULT_SETTINGS)}
      />
    </main>
  );
}
