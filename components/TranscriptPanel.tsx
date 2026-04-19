"use client";

import { TranscriptChunk } from "@/lib/types";
import { formatTimestamp } from "@/lib/utils";
import { RefObject } from "react";

interface TranscriptPanelProps {
  chunks: TranscriptChunk[];
  isRecording: boolean;
  isTranscribing: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onStart: () => void;
  onStop: () => void;
  onOpenSettings: () => void;
  onExportJson: () => void;
  onExportText: () => void;
  bodyRef: RefObject<HTMLDivElement | null>;
}

export function TranscriptPanel(props: TranscriptPanelProps) {
  const {
    chunks,
    isRecording,
    isTranscribing,
    statusMessage,
    errorMessage,
    onStart,
    onStop,
    onOpenSettings,
    onExportJson,
    onExportText,
    bodyRef
  } = props;

  return (
    <section className="panel">
      <div className="panelHeader">
        <h2>1. MIC &amp; TRANSCRIPT</h2>
        <span className="panelHeaderMeta">{isRecording ? "RECORDING" : "IDLE"}</span>
      </div>

      <div className="heroRow">
        <button className="micButton" onClick={isRecording ? onStop : onStart} aria-label="Toggle microphone">
          <span className="micDot" />
        </button>
        <p className="heroText">Click mic to start. Transcript appends every ~30s.</p>
      </div>

      <div className="topInfoBox">
        The transcript scrolls and appends new chunks every ~30 seconds while recording. Use the mic button to
        start/stop. Export the full session from the controls below.
      </div>

      <div className="controlsRow compact">
        <div className="inlineButtons">
          <button className="ghostButton small" onClick={onOpenSettings}>
            Settings
          </button>
          <button className="ghostButton small" onClick={onExportJson}>
            Export JSON
          </button>
          <button className="ghostButton small" onClick={onExportText}>
            Export TXT
          </button>
        </div>
      </div>

      <div className="statusRow">
        <span className={isRecording ? "statusPill live" : "statusPill idle"}>
          {isRecording ? "Recording" : "Stopped"}
        </span>
        {isTranscribing ? <span className="statusPill transcribing">Transcribing</span> : null}
      </div>

      {statusMessage ? <p className="infoText">{statusMessage}</p> : null}
      {errorMessage ? <p className="errorText">{errorMessage}</p> : null}

      <div className="panelBody scrollArea" ref={bodyRef}>
        {chunks.length === 0 ? (
          <p className="emptyStateText">No transcript yet - start the mic.</p>
        ) : (
          chunks.map((chunk) => (
            <div key={chunk.id} className="transcriptChunk">
              <div className="chunkMeta">
                <span>{formatTimestamp(chunk.timestamp)}</span>
                <span>{chunk.source}</span>
              </div>
              <p>{chunk.text}</p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
