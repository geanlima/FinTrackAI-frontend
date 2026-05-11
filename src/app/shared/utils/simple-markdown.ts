function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Negrito **texto** e listas com prefixo "- " ou "* " (sem biblioteca). */
export function simpleMarkdownToHtml(text: string): string {
  const lines = text.split(/\r?\n/);
  const blocks: string[] = [];
  let listBuf: string[] = [];

  const flushList = (): void => {
    if (listBuf.length) {
      blocks.push(`<ul>${listBuf.map((item) => `<li>${item}</li>`).join('')}</ul>`);
      listBuf = [];
    }
  };

  for (const line of lines) {
    const listMatch = line.match(/^\s*[-*]\s+(.+)$/);
    if (listMatch) {
      listBuf.push(applyInline(escapeHtml(listMatch[1] ?? '')));
      continue;
    }
    flushList();
    if (line.trim() === '') {
      blocks.push('<br/>');
    } else {
      blocks.push(`<p>${applyInline(escapeHtml(line))}</p>`);
    }
  }
  flushList();
  return blocks.join('');
}

function applyInline(s: string): string {
  return s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}
