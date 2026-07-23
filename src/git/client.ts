import { spawn } from "node:child_process"

export class GitCommandError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "GitCommandError"
  }
}

export function runGit(args: string[], cwd: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("git", args, { cwd, shell: false, windowsHide: true })
    let stdout = ""
    let stderr = ""
    child.stdout.setEncoding("utf8")
    child.stderr.setEncoding("utf8")
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk
    })
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk
    })
    child.on("error", (error) => reject(new GitCommandError(error.message)))
    child.on("close", (code) => {
      if (code === 0) resolve(stdout.trim())
      else reject(new GitCommandError(stderr.trim() || `git ${args[0]} exited with code ${code}`))
    })
  })
}

/** Reads Git output progressively, without using a shell or exec buffer. */
export function streamGit(
  args: string[],
  cwd: string,
  onChunk: (chunk: string) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("git", args, { cwd, shell: false, windowsHide: true })
    let stderr = ""
    child.stdout.setEncoding("utf8")
    child.stderr.setEncoding("utf8")
    child.stdout.on("data", onChunk)
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk
    })
    child.on("error", (error) => reject(new GitCommandError(error.message)))
    child.on("close", (code) => {
      if (code === 0) resolve()
      else reject(new GitCommandError(stderr.trim() || `git ${args[0]} exited with code ${code}`))
    })
  })
}
