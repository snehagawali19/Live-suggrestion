"use client";

import { AppSettings } from "@/lib/types";

interface SettingsPanelProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onChange: (next: AppSettings) => void;
  onReset: () => void;
}

function numberOrFallback(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function SettingsPanel({ open, settings, onClose, onChange, onReset }: SettingsPanelProps) {
  if (!open) return null;

  const updateField = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="modalOverlay" role="dialog" aria-modal>
      <div className="modalCard">
        <div className="modalHeader">
          <h2>Settings</h2>
          <button className="ghostButton" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="settingsGrid">
          <label>
            Groq API Key
            <input
              type="password"
              value={settings.groqApiKey}
              onChange={(event) => updateField("groqApiKey", event.target.value)}
              placeholder="gsk_..."
            />
          </label>

          <label>
            Transcription model
            <input
              value={settings.transcriptionModel}
              onChange={(event) => updateField("transcriptionModel", event.target.value)}
            />
          </label>

          <label>
            Generation model
            <input
              value={settings.generationModel}
              onChange={(event) => updateField("generationModel", event.target.value)}
            />
          </label>

          <label>
            Refresh interval (sec)
            <input
              type="number"
              min={10}
              value={settings.refreshIntervalSec}
              onChange={(event) =>
                updateField("refreshIntervalSec", numberOrFallback(event.target.value, 30))
              }
            />
          </label>

          <label>
            Live transcript window (chars)
            <input
              type="number"
              min={500}
              value={settings.liveTranscriptWindowChars}
              onChange={(event) =>
                updateField("liveTranscriptWindowChars", numberOrFallback(event.target.value, 5000))
              }
            />
          </label>

          <label>
            Expanded transcript window (chars)
            <input
              type="number"
              min={1000}
              value={settings.expandedTranscriptWindowChars}
              onChange={(event) =>
                updateField(
                  "expandedTranscriptWindowChars",
                  numberOrFallback(event.target.value, 12000)
                )
              }
            />
          </label>

          <label>
            Chat transcript window (chars)
            <input
              type="number"
              min={1000}
              value={settings.chatTranscriptWindowChars}
              onChange={(event) =>
                updateField("chatTranscriptWindowChars", numberOrFallback(event.target.value, 10000))
              }
            />
          </label>

          <label>
            Chat history messages
            <input
              type="number"
              min={2}
              max={30}
              value={settings.chatHistoryMessages}
              onChange={(event) =>
                updateField("chatHistoryMessages", numberOrFallback(event.target.value, 8))
              }
            />
          </label>

          <label>
            Suggestion temperature
            <input
              type="number"
              step="0.1"
              min={0}
              max={1}
              value={settings.suggestionTemperature}
              onChange={(event) =>
                updateField("suggestionTemperature", numberOrFallback(event.target.value, 0.2))
              }
            />
          </label>

          <label>
            Chat temperature
            <input
              type="number"
              step="0.1"
              min={0}
              max={1}
              value={settings.chatTemperature}
              onChange={(event) =>
                updateField("chatTemperature", numberOrFallback(event.target.value, 0.3))
              }
            />
          </label>

          <label>
            Suggestion max tokens
            <input
              type="number"
              min={100}
              value={settings.suggestionMaxTokens}
              onChange={(event) =>
                updateField("suggestionMaxTokens", numberOrFallback(event.target.value, 900))
              }
            />
          </label>

          <label>
            Chat max tokens
            <input
              type="number"
              min={200}
              value={settings.chatMaxTokens}
              onChange={(event) => updateField("chatMaxTokens", numberOrFallback(event.target.value, 1100))}
            />
          </label>

          <label className="fullWidth">
            Live suggestion prompt
            <textarea
              rows={10}
              value={settings.liveSuggestionPrompt}
              onChange={(event) => updateField("liveSuggestionPrompt", event.target.value)}
            />
          </label>

          <label className="fullWidth">
            Expanded answer prompt
            <textarea
              rows={8}
              value={settings.expandedAnswerPrompt}
              onChange={(event) => updateField("expandedAnswerPrompt", event.target.value)}
            />
          </label>

          <label className="fullWidth">
            Chat prompt
            <textarea
              rows={8}
              value={settings.chatPrompt}
              onChange={(event) => updateField("chatPrompt", event.target.value)}
            />
          </label>
        </div>
        <div className="modalFooter">
          <button className="ghostButton" onClick={onReset}>
            Reset defaults
          </button>
          <button className="primaryButton" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
