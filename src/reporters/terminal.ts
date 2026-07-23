import type { GitReport } from "../types/report.js"

const number = new Intl.NumberFormat("en-US")

export function renderTerminal(report: GitReport): string {
  const { repository, summary } = report
  const rows = report.contributors
    .slice(0, 10)
    .map(
      (contributor) =>
        `  ${`${contributor.name} (${contributor.email})`.padEnd(64)} ${String(contributor.commits).padStart(5)}  +${number.format(contributor.additions)}  -${number.format(contributor.deletions)}`,
    )
  return [
    `Git Q · ${repository.name} 仓库分析`,
    `${repository.path} · ${repository.branch}`,
    "",
    `提交数：${number.format(summary.commitCount)}   贡献者：${number.format(summary.contributorCount)}   活跃天数：${number.format(summary.activeDays)}`,
    `历史代码变更：+${number.format(summary.additions)}  -${number.format(summary.deletions)}`,
    "",
    "贡献者排行",
    "  贡献者（邮箱）                                                    提交数  新增    删除",
    ...rows,
  ].join("\n")
}
