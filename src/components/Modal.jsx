import { Fragment, useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({ title, children, onClose, wide = false }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className={`modal-card ${wide ? 'modal-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="modal-header">
          <h2>{title}</h2>
          <button
            type="button"
            aria-label="Đóng"
            className="icon-button"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}

const INLINE_TOKEN_PATTERN = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;

function renderInlineMarkdown(text, keyPrefix) {
  const parts = String(text || '').split(INLINE_TOKEN_PATTERN);

  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (!part) return null;

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={key}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

export function MarkdownText({ content = '', className = '' }) {
  const lines = String(content || '').split(/\r?\n/);
  const blocks = [];

  let listType = null;
  let listItems = [];
  let paragraphLines = [];

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    blocks.push({ type: 'p', lines: paragraphLines });
    paragraphLines = [];
  };

  const flushList = () => {
    if (!listItems.length) return;
    blocks.push({ type: listType, items: listItems });
    listType = null;
    listItems = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'h', text: headingMatch[1] });
      continue;
    }

    const unorderedMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (unorderedMatch) {
      flushParagraph();
      if (listType !== 'ul') {
        flushList();
        listType = 'ul';
      }
      listItems.push(unorderedMatch[1]);
      continue;
    }

    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      flushParagraph();
      if (listType !== 'ol') {
        flushList();
        listType = 'ol';
      }
      listItems.push(orderedMatch[1]);
      continue;
    }

    // Continuation line indented under a list item
    if (listType && /^\s{2,}/.test(rawLine) && listItems.length > 0) {
      listItems[listItems.length - 1] = `${listItems[listItems.length - 1]}\n${trimmed}`;
      continue;
    }

    flushList();
    paragraphLines.push(trimmed);
  }

  flushParagraph();
  flushList();

  return (
    <div className={className ? `markdown-text ${className}` : 'markdown-text'}>
      {blocks.map((block, blockIndex) => {
        const isLast = blockIndex === blocks.length - 1;
        if (block.type === 'h') {
          return (
            <h4
              key={`h-${blockIndex}`}
              style={{ margin: isLast ? 0 : '0 0 8px', fontSize: '1.05em' }}
            >
              {renderInlineMarkdown(block.text, `h-${blockIndex}`)}
            </h4>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul
              key={`ul-${blockIndex}`}
              style={{ margin: isLast ? '6px 0 0' : '6px 0 8px', paddingLeft: '18px' }}
            >
              {block.items.map((item, itemIndex) => (
                <li key={`uli-${blockIndex}-${itemIndex}`} style={{ marginBottom: '4px' }}>
                  {item.split('\n').map((subline, subIndex) => (
                    <Fragment key={`ulis-${subIndex}`}>
                      {subIndex > 0 && <br />}
                      {renderInlineMarkdown(subline, `ul-${blockIndex}-${itemIndex}-${subIndex}`)}
                    </Fragment>
                  ))}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol
              key={`ol-${blockIndex}`}
              style={{ margin: isLast ? '6px 0 0' : '6px 0 8px', paddingLeft: '20px' }}
            >
              {block.items.map((item, itemIndex) => (
                <li key={`oli-${blockIndex}-${itemIndex}`} style={{ marginBottom: '4px' }}>
                  {item.split('\n').map((subline, subIndex) => (
                    <Fragment key={`olis-${subIndex}`}>
                      {subIndex > 0 && <br />}
                      {renderInlineMarkdown(subline, `ol-${blockIndex}-${itemIndex}-${subIndex}`)}
                    </Fragment>
                  ))}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={`p-${blockIndex}`} style={{ margin: isLast ? 0 : '0 0 8px' }}>
            {block.lines.map((line, lineIndex) => (
              <Fragment key={`pl-${lineIndex}`}>
                {lineIndex > 0 && <br />}
                {renderInlineMarkdown(line, `p-${blockIndex}-${lineIndex}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
