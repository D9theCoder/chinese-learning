"use client";
import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const hanzi = /[㐀-鿿豈-﫿]/;

/** Marks runs of Chinese so they take the app's Chinese type role. */
function markChinese(text: string) {
  if (!hanzi.test(text)) return text;
  const parts = text.split(/([㐀-鿿豈-﫿　-〿！-｠]+)/);
  return parts.map((part, index) =>
    index % 2 ? (
      <span key={index} lang="zh-Hans" className="tutor-zh">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function wrap(children: React.ReactNode): React.ReactNode {
  if (typeof children === "string") return markChinese(children);
  if (Array.isArray(children)) return children.map((child, index) => (typeof child === "string" ? <span key={index}>{markChinese(child)}</span> : child));
  return children;
}

const components: Components = {
  p: ({ children }) => <p>{wrap(children)}</p>,
  li: ({ children }) => <li>{wrap(children)}</li>,
  td: ({ children }) => <td>{wrap(children)}</td>,
  th: ({ children }) => <th>{wrap(children)}</th>,
  strong: ({ children }) => <strong>{wrap(children)}</strong>,
  em: ({ children }) => <em>{wrap(children)}</em>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="tutor-table" tabIndex={0}>
      <table>{children}</table>
    </div>
  ),
  img: () => null,
};

/** Renders tutor Markdown. Raw HTML is never rendered. */
export const TutorMarkdown = memo(function TutorMarkdown({ text }: { text: string }) {
  return (
    <div className="tutor-prose">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
        {text}
      </ReactMarkdown>
    </div>
  );
});
