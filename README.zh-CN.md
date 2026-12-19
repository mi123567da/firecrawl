# Firecrawl 高亮摘录中的表格竖线

2026-12-19 修改了高亮摘录的表格重建逻辑，让表头和数据格里的竖线保留在原来的单元格中。

下面这张表只有两列。规格是 `甲|乙`，价格是 `18`。

```markdown
| 规格 | 价格 |
| --- | --- |
| 甲\|乙 | 18 |
```

用 [`parseMarkdownToSentences`](./apps/api/src/lib/highlight-spans.ts) 解析上面的 Markdown，再用 `assembleAnswer(sentences, [1])` 选出数据行。旧版会把规格里的竖线写成分隔符，导致 `marked` 回读时把「乙」当成价格，丢掉 `18`。修复后，摘录仍会补上表头，并保留规格里的反斜杠转义 `\|`，价格仍在第二列。

只有含字面竖线的行需要额外记录单元格边界。模型接收的候选文本和行号不变，空单元格仍按原逻辑处理。

## 离线复测

在已备好 API 依赖的环境中，从仓库根目录运行以下命令。

```sh
cd apps/api
pnpm exec vitest run src/lib/highlight-spans.test.ts
```

[回归测试](./apps/api/src/lib/highlight-spans.test.ts) 用 `marked` 回读表头和选中的数据行，覆盖带空格的竖线、行内代码、反斜杠和 HTML 实体。测试只使用本地样例，无需抓取网页或调用模型。

本次修改基于 [Firecrawl 上游版本](https://github.com/firecrawl/firecrawl/tree/29c815d941a34d0ed0003e58457d3f472d0815a7)，原作者为 [Firecrawl 团队及项目贡献者](https://github.com/firecrawl/firecrawl/graphs/contributors)。仓库根目录的 [LICENSE](./LICENSE) 载明 GNU AGPL v3.0，[API 包的 package.json](./apps/api/package.json#L100) 将 `license` 标为 `ISC`。
