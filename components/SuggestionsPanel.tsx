"use client";

import { Suggestion, SuggestionBatch } from "@/lib/types";
import { formatTimestamp } from "@/lib/utils";

interface SuggestionsPanelProps {
  batches: SuggestionBatch[];
  isLoading: boolean;
  errorMessage: string | null;
  refreshIntervalSec: number;
  onManualRefresh: () => void;
  refreshDisabled: boolean;
  onSuggestionClick: (suggestion: Suggestion) => void;
}

export function SuggestionsPanel({
  batches,
  isLoading,
  errorMessage,
  refreshIntervalSec,
  onManualRefresh,
  refreshDisabled,
  onSuggestionClick
}: SuggestionsPanelProps) {
  return (
    <section className="panel">
      <div className="panelHeader">
        <h2>2. LIVE SUGGESTIONS</h2>
        <span className="panelHeaderMeta">{batches.length} BATCHES</span>
      </div>

      <div className="panelControls">
        <button className="secondaryButton" onClick={onManualRefresh} disabled={refreshDisabled}>
          {refreshDisabled ? "Refreshing..." : "↻ Reload suggestions"}
        </button>
        <span className="mutedText">auto-refresh in {refreshIntervalSec}s</span>
      </div>

      {errorMessage ? <p className="errorText">{errorMessage}</p> : null}
      {isLoading ? <p className="infoText">Generating fresh suggestions...</p> : null}

      <div className="panelBody scrollArea">
        {batches.length === 0 ? (
          <p className="emptyStateText">
            Suggestions appear here once recording starts.
          </p>
        ) : (
          batches.map((batch, batchIndex) => (
            <div key={batch.id} className="suggestionBatch">
              <div className="batchMeta">Batch {formatTimestamp(batch.timestamp)}</div>
              <div className={`cardsColumn ${batchIndex > 0 ? "olderBatch" : ""}`}>
                {batch.suggestions.map((suggestion) => (
                  <button
                    key={`${batch.id}_${suggestion.id}`}
                    className="suggestionCard"
                    onClick={() => onSuggestionClick(suggestion)}
                  >
                    <div className="suggestionTop">
                      <span className="suggestionType">{suggestion.type}</span>
                      <span className="suggestionTime">{formatTimestamp(suggestion.timestamp)}</span>
                    </div>
                    <h3>{suggestion.title}</h3>
                    <p>{suggestion.preview}</p>
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
