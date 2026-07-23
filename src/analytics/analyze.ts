import path from "node:path"
import { runGit, streamGit } from "../git/client.js"
import { GitLogStreamParser } from "../git/log-parser.js"
import type {
  AnalysisProgress,
  CommitTypeStats,
  ContributorStats,
  GitReport,
  ParsedCommit,
} from "../types/report.js"

const CONVENTIONAL_TYPES = new Set([
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
])

export interface AnalyzeRepositoryOptions {
  path?: string
  onProgress?: (progress: AnalysisProgress) => void
}

export async function analyzeRepository(
  input: string | AnalyzeRepositoryOptions = process.cwd(),
): Promise<GitReport> {
  const options = typeof input === "string" ? { path: input } : input
  const inputPath = options.path ?? process.cwd()
  const cwd = path.resolve(inputPath)
  const isRepository = await runGit(["rev-parse", "--is-inside-work-tree"], cwd).catch(() => "")
  if (isRepository !== "true") throw new Error(`不是 Git 仓库：${cwd}`)

  const [root, branch, commitCountText] = await Promise.all([
    runGit(["rev-parse", "--show-toplevel"], cwd),
    runGit(["branch", "--show-current"], cwd),
    runGit(["rev-list", "--count", "HEAD"], cwd),
  ])
  const commitCount = Number(commitCountText)
  if (commitCount === 0) throw new Error(`Git 仓库没有提交记录：${root}`)

  const contributors = new Map<string, ContributorStats>()
  const daily = new Map<string, number>()
  const types = new Map<string, number>()
  let additions = 0
  let deletions = 0
  let processed = 0
  const parser = new GitLogStreamParser()
  const onCommit = (commit: ParsedCommit) => {
    processed++
    additions += commit.additions
    deletions += commit.deletions
    const key = `${commit.authorName}\u0000${commit.authorEmail}`
    const existing = contributors.get(key)
    if (existing) {
      existing.commits++
      existing.additions += commit.additions
      existing.deletions += commit.deletions
      if (commit.authoredAt < existing.firstCommitAt) existing.firstCommitAt = commit.authoredAt
      if (commit.authoredAt > existing.lastCommitAt) existing.lastCommitAt = commit.authoredAt
    } else {
      contributors.set(key, {
        name: commit.authorName,
        email: commit.authorEmail,
        commits: 1,
        additions: commit.additions,
        deletions: commit.deletions,
        firstCommitAt: commit.authoredAt,
        lastCommitAt: commit.authoredAt,
      })
    }
    const date = commit.authoredAt.slice(0, 10)
    daily.set(date, (daily.get(date) ?? 0) + 1)
    const match = /^([a-z]+)(?:\([^)]+\))?!?:/i.exec(commit.subject)
    const type =
      match && CONVENTIONAL_TYPES.has(match[1].toLowerCase()) ? match[1].toLowerCase() : "other"
    types.set(type, (types.get(type) ?? 0) + 1)
    options.onProgress?.({
      processed,
      total: commitCount,
      percentage: Math.min(100, Math.round((processed / commitCount) * 100)),
    })
  }

  await streamGit(
    [
      "log",
      "HEAD",
      "--numstat",
      "--date=iso-strict",
      "--pretty=format:%x1e%H%x1f%P%x1f%aN%x1f%aE%x1f%aI%x1f%s",
    ],
    root,
    (chunk) => parser.push(chunk, onCommit),
  )
  parser.finish(onCommit)

  return {
    repository: { name: path.basename(root), path: root, branch: branch || "HEAD (detached)" },
    summary: {
      commitCount,
      contributorCount: contributors.size,
      additions,
      deletions,
      activeDays: daily.size,
    },
    contributors: [...contributors.values()].sort(
      (a, b) => b.commits - a.commits || a.name.localeCompare(b.name),
    ),
    daily: [...daily.entries()]
      .map(([date, commits]) => ({ date, commits }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    commitTypes: [...types.entries()]
      .map(([type, count]): CommitTypeStats => ({ type, count }))
      .sort((a, b) => b.count - a.count),
    generatedAt: new Date().toISOString(),
  }
}
