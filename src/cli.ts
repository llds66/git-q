import { analyzeRepository } from "./analytics/analyze.js"
import { renderTerminal } from "./reporters/terminal.js"

export async function runCli(args: string[]): Promise<boolean> {
  const [command, ...rest] = args
  if (command !== "summary") return false
  const json =
    rest.includes("--format=json") ||
    (rest.includes("--format") && rest[rest.indexOf("--format") + 1] === "json")
  const repositoryPath = rest.find((arg) => !arg.startsWith("-") && arg !== "json")
  const report = await analyzeRepository(repositoryPath)
  process.stdout.write(`${json ? JSON.stringify(report, null, 2) : renderTerminal(report)}\n`)
  return true
}
