"use client";

import { FormEvent, RefObject } from "react";
import { ChatMessage } from "@/lib/types";
import { formatTimestamp } from "@/lib/utils";

interface ChatPanelProps {
  messages: ChatMessage[];
  input: string;
  setInput: (value: string) => void;
  onSubmit: () => void;
  isLoading: boolean;
  errorMessage: string | null;
  bodyRef: RefObject<HTMLDivElement | null>;
}

export function ChatPanel({
  messages,
  input,
  setInput,
  onSubmit,
  isLoading,
  errorMessage,
  bodyRef
}: ChatPanelProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <section className="panel">
      <div className="panelHeader">
        <h2>3. CHAT (DETAILED ANSWERS)</h2>
        <span className="panelHeaderMeta">SESSION-ONLY</span>
      </div>

      {errorMessage ? <p className="errorText">{errorMessage}</p> : null}
      {isLoading ? <p className="infoText">Generating detailed answer...</p> : null}

      <div className="panelBody scrollArea" ref={bodyRef}>
        {messages.length === 0 ? (
          <div className="chatIntroWrap">
            <div className="topInfoBox">
              Clicking a suggestion adds it to this chat and streams a detailed answer (separate prompt, more
              context). User can also type questions directly. One continuous chat per session - no login, no
              persistence.
            </div>
            <p className="emptyStateText">Click a suggestion or type a question below.</p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={message.role === "assistant" ? "chatMessage assistant" : "chatMessage user"}
            >
              <div className="chatMeta">
                <span>{message.role}</span>
                <span>{message.source}</span>
                <span>{formatTimestamp(message.timestamp)}</span>
              </div>
              <p>{message.content}</p>
            </div>
          ))
        )}
      </div>

      <form className="chatComposer" onSubmit={handleSubmit}>
        <textarea
          rows={1}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask anything..."
        />
        <button className="primaryButton" type="submit" disabled={isLoading || !input.trim()}>
          Send
        </button>
      </form>
    </section>
  );
}
