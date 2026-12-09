"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Send, Square } from "lucide-react";
import { isToolUIPart, isDynamicToolUIPart } from "ai";
import type { WorkspaceAgentChat } from "@/hooks/use-workspace-agent-chat";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { MicButton } from "@/components/MicButton";
import { useUpgradeDialog } from "@/components/UpgradeDialog";
import { PROMPT_LIMIT_ERROR, UPGRADE_REASONS } from "@/lib/plan-limits";
import { submitOnEnter } from "@/lib/utils";

const TOOL_LABELS: Record<string, string> = {
  createRectangle: "Drawing rectangle",
  createEllipse: "Drawing ellipse",
  createDiamond: "Drawing diamond",
  createText: "Adding text",
  createArrow: "Connecting shapes",
  updateShape: "Updating shape",
  deleteShapes: "Removing shapes",
  createEntityTable: "Creating ERD table",
  addColumn: "Adding table column",
  updateColumn: "Updating table column",
  removeColumn: "Removing table column",
  connectRelationship: "Connecting relationship",
  insertDocContent: "Writing to document",
  updateDocBlock: "Updating document block",
  deleteDocBlocks: "Removing document blocks",
  replaceDoc: "Rewriting document",
};

export function AgentChatPanel({ chat, hasCanvas, hasDocument, pendingPrompt }: {
  chat: WorkspaceAgentChat;
  hasCanvas: boolean;
  hasDocument: boolean;
  pendingPrompt?: string;
}) {
  const [input, setInput] = useState("");
  const { messages, sendMessage, stop, status, error } = chat;
  const openUpgrade = useUpgradeDialog();

  const isBusy = status === "submitted" || status === "streaming";
  const isReady = hasCanvas || hasDocument;
  const submitting = useRef(false);
  const promptInput = useRef<HTMLTextAreaElement>(null);
  const canCompose = isReady && !pendingPrompt;

  useEffect(() => {
    if (canCompose) promptInput.current?.focus();
  }, [canCompose]);
  const [notice, setNotice] = useState("");
  const lastPrompt = messages.findLast((message) => message.role === "user")?.parts
    .flatMap((part) => part.type === "text" ? [part.text] : []).join("\n");
  const lastAssistant = messages.findLast((message) => message.role === "assistant");
  const toolParts = lastAssistant?.parts.filter((part) => isToolUIPart(part) || isDynamicToolUIPart(part)) ?? [];
  const hasToolFailure = toolParts.some((part) =>
    part.state === "output-error" || ("output" in part && typeof part.output === "object" &&
    part.output !== null && "ok" in part.output && part.output.ok === false)
  );

  const handleSend = () => {
    const trimmed = input.trim();
    // Enter must not send mid-response either: a second request running alongside the first
    // makes the SDK re-add the in-progress assistant message, duplicating its id.
    if (!trimmed || !isReady || isBusy || submitting.current || pendingPrompt) return;
    if (!hasCanvas && /\b(?:on|in|to) (?:the )?canvas\b/i.test(trimmed)) {
      setNotice("Open Canvas or Both before asking the agent to draw there.");
      return;
    }
    if (!hasDocument && /\b(?:on|in|to) (?:the )?(?:doc|document)\b/i.test(trimmed)) {
      setNotice("Open Document or Both before asking the agent to write there.");
      return;
    }

    setNotice("");
    setInput("");
    submitting.current = true;
    void sendMessage({ text: trimmed }).catch(() => {
      setInput((previous) => previous || trimmed);
      setNotice("Could not send the prompt. Your draft is still available.");
    }).finally(() => { submitting.current = false; });
  };

  return (
    // A resizable group of its own, laid over the workspace below the header, so opening the chat
    // doesn't resize the doc and canvas. The empty left panel lets clicks through to the editors;
    // only the handle and the chat itself take them. Sizes are in px.
    <div id="workspace-agent" className="pointer-events-none fixed inset-x-0 top-[var(--workspace-header-height)] bottom-0 z-30">
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel />
        <ResizableHandle className="pointer-events-auto" />
        <ResizablePanel
          defaultSize={360}
          minSize={280}
          maxSize={640}
          className="pointer-events-auto flex flex-col border-l border-white/10 bg-card shadow-2xl max-lg:fixed max-lg:inset-x-0 max-lg:top-[var(--workspace-header-height)] max-lg:bottom-0 max-lg:w-full!"
        >
          <div className="flex h-14 shrink-0 items-center gap-2 border-b border-white/6 px-4 text-sm font-medium">
            <Image src="/brand/orbis-mark.png" alt="" width={18} height={18} className="size-4.5" />
            Orbis Agent
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Ask the agent to draw a diagram, write or edit the doc, or both. Say
                &ldquo;in the doc&rdquo; or &ldquo;on the canvas&rdquo; to keep it to one side.
              </p>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`max-w-[85%] space-y-1.5 rounded-lg px-3 py-2 text-sm ${
                    message.role === "user"
                      ? "ml-auto bg-primary text-primary-foreground"
                      : "bg-white/5 text-foreground"
                  }`}
                >
                  {message.parts.map((part, i) => {
                    if (part.type === "text")
                      return <span key={i}>{part.text}</span>;
                    if (isToolUIPart(part) || isDynamicToolUIPart(part)) {
                      const toolName = isDynamicToolUIPart(part)
                        ? part.toolName
                        : part.type.replace(/^tool-/, "");
                      const label = TOOL_LABELS[toolName] ?? toolName;
                      const output =
                        part.state === "output-available" && typeof part.output === "object" && part.output !== null
                          ? (part.output as { ok?: boolean; error?: string })
                          : null;
                      const isFailed = output?.ok === false;
                      const statusIcon =
                        part.state !== "output-available" ? "…" : isFailed ? "✕" : "✓";

                      return (
                        <div
                          key={i}
                          title={toolName}
                          className={`rounded-md px-2 py-1 text-xs ${
                            isFailed
                              ? "bg-destructive/15 text-destructive"
                              : "bg-black/20 text-muted-foreground"
                          }`}
                        >
                          <span>{statusIcon} {label}</span>
                          {isFailed && output?.error && (
                            <p className="mt-0.5 text-[11px] opacity-90">{output.error}</p>
                          )}
                        </div>
                      );
                    }
                    return null;
                  })}
                </div>
              ))
            )}
            {isBusy && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="inline-flex gap-0.5">
                  <span className="size-1 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                  <span className="size-1 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                  <span className="size-1 animate-bounce rounded-full bg-muted-foreground" />
                </span>
                {toolParts.length ? "Applying changes…" : "Generating response…"}
              </p>
            )}
            {error && (
              <p className="rounded-md border border-white/10 bg-white/3 px-3 py-2 text-xs text-muted-foreground">
                {error.message.includes(PROMPT_LIMIT_ERROR) ? (
                  <>
                    You&apos;re out of agent prompts this month.{" "}
                    <button
                      type="button"
                      onClick={() => openUpgrade(UPGRADE_REASONS.prompts)}
                      className="font-medium text-primary hover:underline"
                    >
                      Upgrade
                    </button>
                  </>
                ) : (
                  "Something went wrong. Try sending that again."
                )}
              </p>
            )}
          </div>

          <div className="border-t border-white/6 px-3 pt-2 text-xs text-muted-foreground" role="status">
            {notice || (pendingPrompt
              ? "Waiting for both editors before starting your workspace prompt."
              : !isReady ? "Waiting for an editor to load." : "")}
            {!isBusy && (error || hasToolFailure) && lastPrompt && (
              <Button size="sm" variant="ghost" onClick={() => {
                setInput(`Continue this task from the current workspace state. Keep changes that already applied and only complete missing work.\n\n${lastPrompt}`);
                setNotice("Review the retry prompt and existing changes before sending.");
              }}>Prepare retry</Button>
            )}
          </div>
          <div className="flex shrink-0 items-end gap-2 border-t border-white/6 p-3">
            <textarea
              ref={promptInput}
              aria-label="Prompt input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(event) => submitOnEnter(handleSend)(event)}
              placeholder="Ask the agent..."
              rows={1}
              disabled={!isReady || !!pendingPrompt}
              className="max-h-32 flex-1 resize-none rounded-md border border-white/10 bg-transparent px-3 py-2 text-sm outline-none focus:border-ring disabled:opacity-50"
            />
            <MicButton value={input} onChange={setInput} disabled={!isReady || !!pendingPrompt} />
            {isBusy ? (
              <Button size="icon" variant="secondary" onClick={stop} aria-label="Stop generation">
                <Square className="size-3.5" />
              </Button>
            ) : (
              <Button size="icon" onClick={handleSend} disabled={!input.trim() || !isReady || !!pendingPrompt} aria-label="Send prompt">
                <Send className="size-4" />
              </Button>
            )}
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
