/** Breaks a name into lines that fit, at most `max`; what does not fit ends in an ellipsis. */
export function wrap(
  text: string,
  width: number,
  max: number,
  measure: (line: string) => number,
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (!line || measure(next) <= width) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, max);
  return shown.map((shownLine, i) => {
    let cut = shownLine;
    const more = i === max - 1 && lines.length > max;
    if (!more && measure(cut) <= width) return cut;
    while (cut && measure(`${cut}…`) > width) cut = cut.slice(0, -1);
    return `${cut.trimEnd()}…`;
  });
}
