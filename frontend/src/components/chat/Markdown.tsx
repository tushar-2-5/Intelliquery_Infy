import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Source } from "../../types";
import { CitationChip } from "./CitationChip";
import { CodeBlock } from "./CodeBlock";

interface MarkdownProps {
  content: string;
  sources?: Source[];
  onCitationClick: (index: number) => void;
}

function renderWithCitations(
  children: React.ReactNode,
  sources: Source[] | undefined,
  onCitationClick: (index: number) => void
): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child !== "string") return child;
    const parts = child.split(/(\[\d+\])/g);
    if (parts.length === 1) return child;
    return parts.map((part, i) => {
      const match = part.match(/^\[(\d+)\]$/);
      if (!match) return part;
      const idx = Number(match[1]);
      const source = sources?.[idx - 1];
      return (
        <CitationChip
          key={`${idx}-${i}`}
          index={idx}
          source={source}
          onClick={onCitationClick}
        />
      );
    });
  });
}

export const Markdown: React.FC<MarkdownProps> = ({
  content,
  sources,
  onCitationClick,
}) => {
  return (
    <div className="iq-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p>{renderWithCitations(children, sources, onCitationClick)}</p>,
          li: ({ children }) => <li>{renderWithCitations(children, sources, onCitationClick)}</li>,
          td: ({ children }) => <td>{renderWithCitations(children, sources, onCitationClick)}</td>,
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || "");
            const text = String(children).replace(/\n$/, "");
            const isBlock = Boolean(match) || text.includes("\n");
            if (isBlock) {
              return <CodeBlock language={match?.[1] || "text"} code={text} />;
            }
            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
