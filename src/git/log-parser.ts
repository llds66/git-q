import type { ParsedCommit } from "../types/report.js"

const RECORD_SEPARATOR = "\x1e"
const FIELD_SEPARATOR = "\x1f"

export function parseCommitRecord(record: string): ParsedCommit | undefined {
  const [header, ...numstatLines] = record.trim().split("\n")
  if (!header) return undefined
  const [hash, parents, authorName, authorEmail, authoredAt, subject] =
    header.split(FIELD_SEPARATOR)
  if (!hash || !authorName || !authorEmail || !authoredAt) return undefined

  let additions = 0
  let deletions = 0
  for (const line of numstatLines) {
    const [added, deleted] = line.split("\t")
    if (added && deleted && added !== "-" && deleted !== "-") {
      additions += Number(added)
      deletions += Number(deleted)
    }
  }
  return {
    hash,
    parents: parents ? parents.split(" ") : [],
    authorName,
    authorEmail,
    authoredAt,
    subject: subject ?? "",
    additions,
    deletions,
  }
}

export class GitLogStreamParser {
  private buffer = ""

  push(chunk: string, onCommit: (commit: ParsedCommit) => void): void {
    this.buffer += chunk
    const records = this.buffer.split(RECORD_SEPARATOR)
    this.buffer = records.pop() ?? ""
    for (const record of records) this.emit(record, onCommit)
  }

  finish(onCommit: (commit: ParsedCommit) => void): void {
    this.emit(this.buffer, onCommit)
    this.buffer = ""
  }

  private emit(record: string, onCommit: (commit: ParsedCommit) => void): void {
    const commit = parseCommitRecord(record)
    if (commit) onCommit(commit)
  }
}
