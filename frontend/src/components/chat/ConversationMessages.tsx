"use client";

import {
  Children,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { FileCode2, ThumbsDown, ThumbsUp } from "lucide-react";
import { Streamdown, type ExtraProps } from "streamdown";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block";
import { Message, MessageContent, MessageFooter } from "@/components/ui/message";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "cn";
import type { Conversation, FeedbackStatus } from "./types";

type ConversationMessagesProps = {
  conversation: Conversation;
  activeId: string | null;
  historyHasMore: boolean;
  historyError?: string;
  isStreaming: boolean;
  isLoadingOlder: boolean;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onLoadOlder: () => void;
  onRateMessage: (
    messageId: string,
    conversationId: string,
    currentRating: FeedbackStatus | undefined,
    requestedRating: Exclude<FeedbackStatus, "none">,
  ) => void;
};

function UserMessageText({ content }: { content: string }) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);

  useEffect(() => {
    const text = textRef.current;
    if (!text) return;

    const measureOverflow = () => {
      setHasOverflow(text.scrollHeight > text.clientHeight + 1);
    };

    measureOverflow();
    const observer = new ResizeObserver(measureOverflow);
    observer.observe(text);
    return () => observer.disconnect();
  }, [content]);

  return (
    <>
      <p
        ref={textRef}
        className={cn(
          "whitespace-pre-wrap wrap-break-words",
          !expanded && "line-clamp-4",
        )}
      >
        {content}
      </p>
      {(hasOverflow || expanded) && (
        <Button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          className="p-0 text-xs font-medium text-primary-foreground"
          aria-expanded={expanded}
          variant="link"
        >
          {expanded ? "Read less" : "Read more"}
        </Button>
      )}
    </>
  );
}

function MessageAction({
  label,
  children,
  ...props
}: ComponentProps<typeof Button> & { label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
  );
}

type MarkdownCodeProps = ComponentProps<"code"> & ExtraProps;

function getCodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }

  if (Array.isArray(node)) {
    return node.map(getCodeText).join("");
  }

  if (isValidElement<{ children?: ReactNode }>(node)) {
    return getCodeText(node.props.children);
  }

  return "";
}

function MarkdownCodeBlock({ children }: ComponentProps<"pre"> & ExtraProps) {
  const codeElement = Children.toArray(children).find((child) =>
    isValidElement(child),
  );
  const codeProps = isValidElement<MarkdownCodeProps>(codeElement)
    ? codeElement.props
    : undefined;
  const code = getCodeText(codeProps?.children ?? children);
  const language =
    codeProps?.className?.match(/(?:^|\s)language-([^\s]+)/)?.[1] ?? "text";

  return (
    <CodeBlock className="my-3">
      <CodeBlockHeader>
        <CodeBlockTitle>
          {language === "text" ? "Code" : language}
        </CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockCopyButton value={code} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent lineNumbers>{code}</CodeBlockContent>
    </CodeBlock>
  );
}

export function ConversationMessages({
  conversation,
  activeId,
  historyHasMore,
  historyError,
  isStreaming,
  isLoadingOlder,
  scrollContainerRef,
  onLoadOlder,
  onRateMessage,
}: ConversationMessagesProps) {
  return (
<div
              ref={scrollContainerRef}
              className="flex-1 overflow-y-auto px-4 py-8 sm:px-6"
            >
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
                {activeId && historyHasMore && (
                  <div className="flex flex-col items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        isStreaming || isLoadingOlder
                      }
                      onClick={() => {
                        void onLoadOlder();
                      }}
                    >
                      {isLoadingOlder
                        ? "Loading older messages…"
                        : "Load older messages"}
                    </Button>
                    {historyError && (
                      <p role="alert" className="text-xs text-destructive">
                        {historyError}
                      </p>
                    )}
                  </div>
                )}
                {conversation.messages.map((message) => (
                  <Message
                    key={message.id}
                    align={message.role === "user" ? "end" : "start"}
                  >
                    <MessageContent className="w-full">
                      {message.role === "user" ? (
                        <MessageContent className="max-w-[85%] gap-2 sm:max-w-[75%]">
                          <Bubble
                            align="end"
                            variant="muted"
                            className="max-w-full"
                          >
                            <BubbleContent className="px-4 py-3 text-sm">
                              <UserMessageText content={message.content} />
                            </BubbleContent>
                          </Bubble>
                        </MessageContent>
                      ) : (
                        <div className="text-justify max-w-full wrap-break-words [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-primary/40 [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-background/70 [&_code]:px-1 [&_code]:py-0.5 [&_h1]:mb-3 [&_h1]:mt-5 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_p]:my-2 [&_p]:whitespace-pre-wrap [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-background/70 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:w-full [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:bg-background/70 [&_th]:p-2 [&_tr:nth-child(even)]:bg-background/40 [&_ul]:my-2">
                          {message.content ? (
                            <Streamdown
                              components={{ pre: MarkdownCodeBlock }}
                              isAnimating={message.status === "streaming"}
                            >
                              {message.content}
                            </Streamdown>
                          ) : message.status === "streaming" ? (
                            <p>Thinking...</p>
                          ) : null}
                        </div>
                      )}
                      {message.errors?.map((error, index) => (
                        <p
                          key={`${message.id}-error-${index}`}
                          role="alert"
                          className="px-1 text-sm text-destructive"
                        >
                          {error}
                        </p>
                      ))}
                      {message.tools?.map((tool, index) => (
                        <details
                          key={`${tool.name}-${index}`}
                          className="px-1 text-xs text-muted-foreground"
                        >
                          <summary className="cursor-pointer">
                            Used {tool.name}
                          </summary>
                          {tool.argument && (
                            <pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded bg-muted p-2">
                              {tool.argument}
                            </pre>
                          )}
                        </details>
                      ))}
                      {message.sources && message.sources.length > 0 && (
                        <Accordion
                          type="single"
                          collapsible
                          className="mt-1 rounded-lg border bg-background/50 px-3"
                        >
                          <AccordionItem value={`${message.id}-sources`}>
                            <AccordionTrigger className="py-2 text-xs font-semibold text-muted-foreground hover:no-underline">
                              Sources ({message.sources.length})
                            </AccordionTrigger>
                            <AccordionContent>
                              <div className="flex flex-wrap gap-2">
                                {message.sources.map((source, index) => (
                                  <span
                                    key={`${source.file_id ?? source.embed_id ?? "source"}-${index}`}
                                    title={
                                      source.file_id ??
                                      source.embed_id ??
                                      undefined
                                    }
                                    className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-muted/60 px-2.5 py-1 text-xs font-medium"
                                  >
                                    <FileCode2 className="size-3.5 shrink-0 text-primary" />
                                    <span className="truncate">
                                      {source.file_name ??
                                        (source.file_id
                                          ? `File ${source.file_id.slice(0, 8)}`
                                          : `Source ${index + 1}`)}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                        </Accordion>
                      )}
                      {message.status === "cancelled" && (
                        <span className="px-1 text-xs text-muted-foreground">
                          Response stopped.
                        </span>
                      )}
                      <MessageFooter className="gap-1 px-0">
                        <span className="mr-auto px-1 text-[11px] text-muted-foreground">
                          {message.role === "user" ? "You" : "Assistant"}
                        </span>
                        {message.role === "assistant" &&
                          message.status === "complete" &&
                          message.conversationId &&
                          activeId && (
                            <>
                              <MessageAction
                                label="Good response"
                                aria-pressed={message.rating === "like"}
                                disabled={message.ratingPending}
                                onClick={() =>
                                  onRateMessage(
                                    message.id,
                                    message.conversationId!,
                                    message.rating,
                                    "like",
                                  )
                                }
                                className={
                                  message.rating === "like"
                                    ? "text-primary"
                                    : "text-muted-foreground"
                                }
                              >
                                <ThumbsUp
                                  className={
                                    message.rating === "like"
                                      ? "fill-current"
                                      : undefined
                                  }
                                />
                              </MessageAction>
                              <MessageAction
                                label="Bad response"
                                aria-pressed={message.rating === "dislike"}
                                disabled={message.ratingPending}
                                onClick={() =>
                                  onRateMessage(
                                    message.id,
                                    message.conversationId!,
                                    message.rating,
                                    "dislike",
                                  )
                                }
                                className={
                                  message.rating === "dislike"
                                    ? "text-destructive"
                                    : "text-muted-foreground"
                                }
                              >
                                <ThumbsDown
                                  className={
                                    message.rating === "dislike"
                                      ? "fill-current"
                                      : undefined
                                  }
                                />
                              </MessageAction>
                            </>
                          )}
                      </MessageFooter>
                    </MessageContent>
                  </Message>
                ))}
              </div>
            </div>
  );
}
