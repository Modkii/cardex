/** Separadores aceitos: vírgula (Google Sheets), ponto e vírgula (Excel em português) e tabulação. */
const DELIMITERS = [',', ';', '\t'];

/** O separador mais usado na primeira linha, fora de aspas. Sem nenhum, vírgula. */
export function detectDelimiter(text: string): string {
  const counts = new Map<string, number>(DELIMITERS.map((delimiter) => [delimiter, 0]));
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (quoted) continue;
    else if (ch === '\n' || ch === '\r') break;
    else if (counts.has(ch)) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  let best = ',';
  for (const delimiter of DELIMITERS) {
    if ((counts.get(delimiter) ?? 0) > (counts.get(best) ?? 0)) best = delimiter;
  }
  return best;
}

/**
 * Lê um CSV (RFC 4180): aspas com `""`, quebra de linha dentro de aspas, CRLF ou LF.
 * O separador é descoberto pela primeira linha. Ignora o BOM e a quebra final.
 */
export function parseCsv(text: string, delimiter?: string): string[][] {
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const separator = delimiter ?? detectDelimiter(input);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  const endRow = () => {
    row.push(cell);
    rows.push(row);
    row = [];
    cell = '';
  };

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (input[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === separator) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') endRow();
    else if (ch === '\r') {
      if (input[i + 1] === '\n') i++;
      endRow();
    } else cell += ch;
  }
  // Última linha sem quebra no fim.
  if (cell !== '' || row.length > 0) endRow();
  return rows;
}

/**
 * Grava um CSV que o Excel em português abre com dois cliques: BOM (acentos), ponto e vírgula e CRLF.
 * O que esta função grava, `parseCsv` lê igual.
 */
export function formatCsv(rows: string[][], delimiter = ';'): string {
  const needsQuotes = (cell: string) => cell.includes(delimiter) || /["\r\n]/.test(cell) || cell !== cell.trim();
  const line = (row: string[]) =>
    row.map((cell) => (needsQuotes(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(delimiter);
  return `\uFEFF${rows.map((row) => `${line(row)}\r\n`).join('')}`;
}
