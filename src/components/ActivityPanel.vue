<script setup lang="ts">
import { Box, Text } from "vue-termui"
import { theme } from "../theme.js"
import type { GitReport } from "../types/report.js"

type ActivityRange = "7" | "30" | "all"
type ActivityRow = { label: string; commits: number; bar: string }
type ActivityOption = { name: string; value: ActivityRange }

defineProps<{
  report: GitReport
  range: ActivityRange
  page: number
  pageCount: number
  options: ActivityOption[]
  recent30: number
  recent7: number
  rows: ActivityRow[]
  visibleRows: ActivityRow[]
  mostActivePoint?: Pick<ActivityRow, "label" | "commits">
}>()
</script>

<template>
  <Text
    :content="`最近 30 天：${recent30} 次提交   最近 7 天：${recent7} 次提交   活跃天数：${report.summary.activeDays}`"
  />
  <Box flexDirection="column" :border="true" borderColor="#42B883" :paddingX="1">
    <Box flexDirection="row" :gap="2" :paddingBottom="1">
      <Text
        v-for="option in options"
        :key="option.value"
        :fg="range === option.value ? theme.primary : theme.muted"
        :content="`${range === option.value ? '●' : '○'} ${option.name}`"
      />
    </Box>
    <Text
      v-if="range === 'all'"
      :fg="theme.muted"
      :content="`共 ${rows.length} 个月 · 第 ${page + 1}/${pageCount} 页`"
    />
    <Text
      v-if="mostActivePoint"
      :fg="theme.accent"
      :content="`当前范围最活跃：${mostActivePoint.label}（${mostActivePoint.commits} 次提交）`"
    />
    <Text v-if="!rows.length" :fg="theme.muted" content="当前时间范围内没有提交记录。" />
    <Box v-for="point in visibleRows" :key="point.label" flexDirection="row" :gap="1">
      <Text :fg="theme.muted" :content="point.label.padEnd(8)" />
      <Text :fg="theme.primary" :content="point.bar" />
      <Text :content="String(point.commits)" />
    </Box>
  </Box>
</template>
