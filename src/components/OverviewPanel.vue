<script setup lang="ts">
import { Box, Text } from "vue-termui"
import { theme } from "../theme.js"
import type { GitReport } from "../types/report.js"

defineProps<{ report: GitReport }>()

const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value)
</script>

<template>
  <Box flexDirection="column" :border="true" borderColor="#42B883" :paddingX="1">
    <Text :content="`贡献者：${report.summary.contributorCount}`" />
    <Text :content="`提交数：${report.summary.commitCount}`" />
    <Text :content="`活跃天数：${report.summary.activeDays}`" />
    <Box flexDirection="row" :gap="1">
      <Text content="历史代码变更：" />
      <Text :fg="theme.addition" :content="`+${formatNumber(report.summary.additions)}`" />
      <Text :fg="theme.danger" :content="`-${formatNumber(report.summary.deletions)}`" />
    </Box>
  </Box>
</template>
