#!/usr/bin/env node

import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('../dist/main.js', import.meta.url))
const child = spawn(process.execPath, [
  '--experimental-ffi',
  '--disable-warning=ExperimentalWarning',
  entry,
  ...process.argv.slice(2),
], { stdio: 'inherit', windowsHide: true })

child.on('error', (error) => {
  process.stderr.write(`无法启动 Git Q：${error.message}\n`)
  process.exitCode = 1
})

child.on('close', (code, signal) => {
  if (signal) process.kill(process.pid, signal)
  else process.exitCode = code ?? 1
})
