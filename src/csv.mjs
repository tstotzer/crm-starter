export function parseCsv(text) {
  if (typeof text !== "string" || text.length > 1024 * 1024)
    throw new Error("Choose a CSV smaller than 1 MB.");
  text = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [],
    cell = "",
    quoted = false,
    ended = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          ended = true;
        }
      } else cell += c;
      continue;
    }
    if (c === '"') {
      if (cell || ended) throw new Error("Invalid quote in CSV.");
      quoted = true;
    } else if (c === ",") {
      row.push(cell);
      cell = "";
      ended = false;
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      cell = "";
      ended = false;
    } else {
      if (ended && c.trim())
        throw new Error("Unexpected text after a quoted CSV field.");
      if (!ended) cell += c;
    }
  }
  if (quoted) throw new Error("A quoted CSV field is not closed.");
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  const headers = rows.shift()?.map((v) => v.trim()) || [];
  if (
    !headers.length ||
    headers.some((h) => !h) ||
    new Set(headers.map((h) => h.toLowerCase())).size !== headers.length
  )
    throw new Error("CSV needs unique, nonempty column headers.");
  if (rows.length > 1000) throw new Error("Import up to 1,000 rows at a time.");
  return rows.map((values, i) => {
    if (values.length !== headers.length)
      throw new Error(
        `CSV row ${i + 2} has ${values.length} fields; expected ${headers.length}.`,
      );
    return Object.fromEntries(headers.map((h, j) => [h, values[j].trim()]));
  });
}
