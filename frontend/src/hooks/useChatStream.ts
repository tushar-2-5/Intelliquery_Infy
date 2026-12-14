import { useCallback, useRef, useState } from "react";
import { streamQuery } from "../api/client";
import type { Message, ReasoningStep, Source, TransparencyData } from "../types";

export function useChatStream() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string>("Thinking…");
  const [transparencyData, setTransparencyData] = useState<TransparencyData>({
    sources: [],
    steps: [],
  });
  const abortRef = useRef<AbortController | null>(null);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
  }, []);

  const clearMessages = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setTransparencyData({ sources: [], steps: [] });
    setIsStreaming(false);
    setLiveStatus("Thinking…");
  }, []);

  const sendMessage = useCallback(
    async (text: string, sessionId: string, docIds?: string[]) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const userMsg: Message = {
        id: `user-${Date.now()}`,
        role: "user",
        content: trimmed,
      };
      const assistantId = `assistant-${Date.now() + 1}`;
      const placeholderAssistant: Message = {
        id: assistantId,
        role: "assistant",
        content: "",
        reasoning_steps: [],
        sources: [],
      };

      setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
      setTransparencyData({ sources: [], steps: [] });
      setLiveStatus("Rewriting question…");
      setIsStreaming(true);

      let collectedSteps: ReasoningStep[] = [];
      let collectedSources: Source[] = [];

      try {
        await streamQuery(
          { question: trimmed, session_id: sessionId, doc_ids: docIds },
          (event) => {
            if (event.type === "step") {
              const step: ReasoningStep = {
                name: event.name,
                latency_ms: event.latency_ms,
                output: event.output,
              };
              const lowerName = String(event.name || "").toLowerCase();
              if (lowerName.includes("memory")) setLiveStatus("Understanding query…");
              else if (lowerName.includes("understanding")) setLiveStatus("Checking cache…");
              else if (lowerName.includes("cache")) setLiveStatus("Searching documents…");
              else if (lowerName.includes("retrieval")) setLiveStatus("Generating answer…");
              else if (lowerName.includes("generation")) setLiveStatus("Verifying grounding…");

              collectedSteps = [...collectedSteps, step];
              setTransparencyData((prev) => ({ ...prev, steps: collectedSteps }));
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, reasoning_steps: collectedSteps } : m
                )
              );
            } else if (event.type === "sources") {
              collectedSources = event.sources || [];
              setTransparencyData((prev) => ({ ...prev, sources: collectedSources }));
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, sources: collectedSources } : m
                )
              );
            } else if (event.type === "token") {
              const tokenText = event.text || "";
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: m.content + tokenText } : m
                )
              );
            } else if (event.type === "cache_hit") {
              setTransparencyData((prev) => ({
                ...prev,
                confidence: event.confidence || "High",
                cached: true,
              }));
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: event.answer || "",
                        confidence: event.confidence || "High",
                        cached: true,
                      }
                    : m
                )
              );
            } else if (event.type === "clarification") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: event.question || "Could you clarify?",
                        clarification: {
                          question: event.question || "Could you clarify?",
                          options: event.options || [],
                        },
                      }
                    : m
                )
              );
            } else if (event.type === "done") {
              setTransparencyData((prev) => ({
                ...prev,
                confidence: event.confidence,
                grounding: event.grounding,
                abstained: event.abstained,
                abstain_reason: event.reason,
              }));
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        confidence: event.confidence,
                        grounding: event.grounding,
                        abstained: event.abstained,
                        abstain_reason: event.reason,
                      }
                    : m
                )
              );
            } else if (event.type === "error") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, error: event.message || "An unexpected error occurred." }
                    : m
                )
              );
            }
          },
          controller.signal
        );
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, error: err?.message || "Failed to reach server." }
                : m
            )
          );
        }
      } finally {
        setIsStreaming(false);
      }
    },
    [isStreaming]
  );

  return {
    messages,
    setMessages,
    sendMessage,
    stopStreaming,
    isStreaming,
    liveStatus,
    transparencyData,
    setTransparencyData,
    clearMessages,
  };
}
