import { createApp } from "vue-termui"
import App from "./App.vue"
import { runCli } from "./cli.js"

try {
  if (await runCli(process.argv.slice(2))) process.exit(0)

  const app = await createApp(
    App,
    { repositoryPath: process.argv[2] },
    {
      exitOnCtrlC: true,
      consoleMode: import.meta.env.PROD ? "disabled" : "console-overlay",
    },
  )

  app.mount()
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  process.stderr.write(`Git Q 无法分析此目录。\n\n原因：${message}\n`)
  process.exitCode = 1
}
