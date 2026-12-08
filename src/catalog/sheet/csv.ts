/**
 * Lê um CSV como o Google Sheets exporta (RFC 4180): vírgula, aspas com `""`,
 * quebra de linha dentro de aspas, CRLF ou LF. Ignora o BOM e a quebra final.
 */
export function parseCsv(text: string): string[][] {
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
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
    else if (ch === ',') {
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
