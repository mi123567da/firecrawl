import { marked } from "marked";
import { parseMarkdownToSentences, assembleAnswer } from "./highlight-spans";

describe("parseMarkdownToSentences", () => {
  it("splits paragraphs into sentence spans and tags source", () => {
    const s = parseMarkdownToSentences("# Title\n\nFirst. Second.");
    expect(s).toEqual([
      { text: "Title", source: "heading", blockId: 0 },
      { text: "First.", source: "text", blockId: 1 },
      { text: "Second.", source: "text", blockId: 1 },
    ]);
  });

  it("emits a header span plus one span per table row, sharing a blockId", () => {
    const md =
      "| Size | Price |\n| --- | --- |\n| 128GB | $799 |\n| 256GB | $899 |";
    const s = parseMarkdownToSentences(md);
    expect(s).toEqual([
      { text: "Size | Price", source: "table", blockId: 0, isHeader: true },
      { text: "128GB | $799", source: "table", blockId: 0 },
      { text: "256GB | $899", source: "table", blockId: 0 },
    ]);
  });
});

describe("assembleAnswer", () => {
  it("rebuilds a table and auto-includes its header when only a row is selected", () => {
    const md =
      "| Size | Price |\n| --- | --- |\n| 128GB | $799 |\n| 256GB | $899 |";
    const sentences = parseMarkdownToSentences(md);
    // Select only the "256GB" row (index 2) — header (index 0) must be pulled in.
    const out = assembleAnswer(sentences, [2]);
    expect(out).toBe("| Size | Price |\n| --- | --- |\n| 256GB | $899 |");
  });

  it.each([
    ["甲\\|乙", "甲|乙"],
    ["A \\| B", "A | B"],
    ["`x\\|y`", "x|y"],
    [String.raw`x\\\|y`, String.raw`x\|y`],
    ["A&#124;B", "A|B"],
    ["A&amp;#124;B", "A&#124;B"],
  ])("keeps %s in one cell without losing the price", (cell, text) => {
    const md = `| Name | Price |\n| --- | --- |\n| ${cell} | 18 |`;
    const sentences = parseMarkdownToSentences(md);
    expect(sentences.map(s => s.text)).toEqual([
      "Name | Price",
      `${text} | 18`,
    ]);

    const answer = assembleAnswer(sentences, [1]);
    expect(marked.parse(answer)).toContain(`<td>${text}</td>`);
    expect(marked.lexer(answer)[0]).toMatchObject({
      type: "table",
      rows: [[expect.anything(), { text: "18" }]],
    });
  });

  it("keeps spaced pipes in the header and selected rows", () => {
    const md = [
      "| Name \\| ID | Price |",
      "| --- | --- |",
      "| A \\| B | 18 |",
      "| Skip | 20 |",
      "| C\\|D | 24 |",
    ].join("\n");
    const sentences = parseMarkdownToSentences(md);
    expect(sentences.map(s => s.text)).toEqual([
      "Name | ID | Price",
      "A | B | 18",
      "Skip | 20",
      "C|D | 24",
    ]);

    const answer = assembleAnswer(sentences, [3, 1]);
    expect(marked.lexer(answer)[0]).toMatchObject({
      type: "table",
      header: [{ text: "Name | ID" }, { text: "Price" }],
      rows: [
        [{ text: "A | B" }, { text: "18" }],
        [{ text: "C|D" }, { text: "24" }],
      ],
    });
  });

  it("escapes pipes and asterisks when only the header is selected", () => {
    const header = "| A\\|B\\* | Price |\n| --- | --- |";
    const sentences = parseMarkdownToSentences(header + "\n| Tea | 18 |");
    expect(assembleAnswer(sentences, [0])).toBe(header);
  });

  it("merges same-block text spans back into one paragraph", () => {
    const sentences = parseMarkdownToSentences("Alpha. Beta. Gamma.");
    const out = assembleAnswer(sentences, [0, 2]);
    expect(out).toBe("Alpha. Gamma.");
  });

  it("rebuilds a fenced code block from consecutive code spans", () => {
    const md = "```js\nconst a = 1;\nconst b = 2;\n```";
    const sentences = parseMarkdownToSentences(md);
    const out = assembleAnswer(sentences, [0, 1]);
    expect(out).toBe("```js\nconst a = 1;\nconst b = 2;\n```");
  });

  it("returns empty string when nothing is selected", () => {
    const sentences = parseMarkdownToSentences("Alpha. Beta.");
    expect(assembleAnswer(sentences, [])).toBe("");
  });

  it("ignores out-of-range indices", () => {
    const sentences = parseMarkdownToSentences("Alpha.");
    expect(assembleAnswer(sentences, [5, -1])).toBe("");
  });
});
