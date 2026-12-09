import React from 'react';

function renderItalicSegments(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={`${keyPrefix}-em-${idx}`} className="italic text-[#EED3D9]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={`${keyPrefix}-txt-${idx}`}>{part}</React.Fragment>;
  });
}

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*.+?\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`b-${idx}`} className="font-semibold text-[#F5E8DD]">
          {renderItalicSegments(part.slice(2, -2), `b-${idx}`)}
        </strong>
      );
    }
    return <React.Fragment key={`r-${idx}`}>{renderItalicSegments(part, `r-${idx}`)}</React.Fragment>;
  });
}

export function FormattedReadingText({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);

  return (
    <div className="space-y-2.5 text-sm text-[#CCD3CA] leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line || line === '---') {
          return line === '---' ? (
            <hr key={idx} className="border-[#374254] my-3" />
          ) : (
            <div key={idx} className="h-1" />
          );
        }

        if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
          const headingText = line.replace(/^#{1,3}\s+/, '');
          return (
            <h3
              key={idx}
              className="font-display text-xl font-semibold text-[#EED3D9] pt-2"
            >
              {renderInlineBold(headingText)}
            </h3>
          );
        }

        if (/^[-*]\s+/.test(line)) {
          const itemText = line.replace(/^[-*]\s+/, '');
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="text-[#EED3D9] mt-1.5 text-[10px]" aria-hidden="true">
                ◆
              </span>
              <p className="flex-1">{renderInlineBold(itemText)}</p>
            </div>
          );
        }

        const numberedMatch = line.match(/^(\d+\.)\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="font-mono text-xs font-semibold text-[#EED3D9] mt-0.5 tabular-nums shrink-0">
                {numberedMatch[1]}
              </span>
              <p className="flex-1">{renderInlineBold(numberedMatch[2])}</p>
            </div>
          );
        }

        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}
