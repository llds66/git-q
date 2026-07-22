export interface ContributorStats {
  name: string
  email: string
  commits: number
  additions: number
  deletions: number
  firstCommitAt: string
  lastCommitAt: string
}

export interface DailyActivity {
  date: string
  commits: number
}

export interface CommitTypeStats {
  type: string
  count: number
}

export interface GitReport {
  repository: {
    name: string
    path: string
    branch: string
  }
  summary: {
    commitCount: number
    contributorCount: number
    additions: number
    deletions: number
    activeDays: number
  }
  contributors: ContributorStats[]
  daily: DailyActivity[]
  commitTypes: CommitTypeStats[]
  generatedAt: string
}

export interface ParsedCommit {
  hash: string
  parents: string[]
  authorName: string
  authorEmail: string
  authoredAt: string
  subject: string
  additions: number
  deletions: number
}

export interface AnalysisProgress {
  processed: number
  total: number
  percentage: number
}
