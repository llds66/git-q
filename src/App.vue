<script setup lang="ts">
import { Box, ProgressBar, Text, computed, onKeyDown, ref, useExit, onMounted } from "vue-termui"
import { analyzeRepository } from "./analytics/analyze.js"
import ActivityPanel from "./components/ActivityPanel.vue"
import ContributorsPanel from "./components/ContributorsPanel.vue"
import OverviewPanel from "./components/OverviewPanel.vue"
import { theme } from "./theme.js"
import type { GitReport } from "./types/report.js"

const props = defineProps<{ repositoryPath?: string }>()
const exit = useExit()
const view = ref<"overview" | "activity" | "contributors">("overview")
const activityRange = ref<"7" | "30" | "all">("30")
const activityPage = ref(0)
const showContributorEmails = ref(false)
const contributorPage = ref(0)
const report = ref<GitReport>()
const error = ref("")
const progress = ref({ processed: 0, total: 0, percentage: 0 })
const views: Array<typeof view.value> = ["overview", "contributors", "activity"]
const contributorPageSize = 15
const contributorPageCount = computed(() =>
  report.value ? Math.max(1, Math.ceil(report.value.contributors.length / contributorPageSize)) : 1,
)
const visibleContributors = computed(
  () =>
    report.value?.contributors.slice(
      contributorPage.value * contributorPageSize,
      (contributorPage.value + 1) * contributorPageSize,
    ) ?? [],
)
const appTitle = computed(() =>
  report.value
    ? `Git Q · ${report.value.repository.name}仓库(${report.value.repository.branch})`
    : "Git Q · 本地 Git 仓库概览",
)
const activityTabOptions: Array<{
  name: string
  description: string
  value: typeof activityRange.value
}> = [
  { name: "最近 30 天", description: "按日统计最近 30 天的提交", value: "30" },
  { name: "最近 7 天", description: "按日统计最近 7 天的提交", value: "7" },
  { name: "全部历史", description: "按月统计全部提交历史", value: "all" },
]
const activityTabIndex = computed({
  get: () => ({ "30": 0, "7": 1, all: 2 })[activityRange.value],
  set: (index: number) => {
    activityRange.value = (["30", "7", "all"][index] ?? "30") as typeof activityRange.value
    activityPage.value = 0
  },
})

const isoDateDaysAgo = (days: number) => {
  const date = new Date()
  date.setDate(date.getDate() - days)
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

const countSince = (days: number) => {
  if (!report.value) return 0
  const start = isoDateDaysAgo(days - 1)
  return report.value.daily
    .filter((point) => point.date >= start)
    .reduce((total, point) => total + point.commits, 0)
}

const activityPoints = computed(() => {
  if (!report.value) return []
  const daily = report.value.daily
  if (activityRange.value !== "all") {
    const start = isoDateDaysAgo(Number(activityRange.value) - 1)
    return daily
      .filter((point) => point.date >= start)
      .map((point) => ({ label: point.date.slice(5), commits: point.commits }))
  }

  const monthly = new Map<string, number>()
  for (const point of daily) {
    const month = point.date.slice(0, 7)
    monthly.set(month, (monthly.get(month) ?? 0) + point.commits)
  }
  return [...monthly.entries()].map(([label, commits]) => ({ label, commits }))
})

const activityMax = computed(() =>
  Math.max(1, ...activityPoints.value.map((point) => point.commits)),
)
const activityRows = computed(() =>
  activityPoints.value.map((point) => ({
    ...point,
    // Use a 3/4-height block instead of a full-height block so adjacent chart
    // rows retain a small visual gap without consuming an additional terminal line.
    bar: "▆".repeat(Math.max(1, Math.round((point.commits / activityMax.value) * 24))),
  })),
)
const activityPageSize = 15
const activityPageCount = computed(() =>
  Math.max(1, Math.ceil(activityRows.value.length / activityPageSize)),
)
const visibleActivityRows = computed(() =>
  activityRange.value === "all"
    ? activityRows.value.slice(
        activityPage.value * activityPageSize,
        (activityPage.value + 1) * activityPageSize,
      )
    : activityRows.value,
)

const mostActivePoint = computed(() => {
  if (!activityPoints.value.length) return undefined
  return activityPoints.value.reduce((mostActive, point) =>
    point.commits > mostActive.commits ? point : mostActive,
  )
})

onKeyDown((key) => {
  if (key.name === "q") exit()
  else if (key.name === "tab") {
    key.preventDefault()
    const currentIndex = views.indexOf(view.value)
    const direction = key.shift ? -1 : 1
    view.value = views[(currentIndex + direction + views.length) % views.length]
  } else if (view.value === "activity" && (key.name === "left" || key.name === "right")) {
    const direction = key.name === "left" ? -1 : 1
    activityTabIndex.value =
      (activityTabIndex.value + direction + activityTabOptions.length) % activityTabOptions.length
  } else if (
    view.value === "activity" &&
    activityRange.value === "all" &&
    (key.name === "up" || key.name === "down")
  ) {
    const direction = key.name === "up" ? -1 : 1
    activityPage.value =
      (activityPage.value + direction + activityPageCount.value) % activityPageCount.value
  } else if (view.value === "contributors" && (key.name === "up" || key.name === "down")) {
    const direction = key.name === "up" ? -1 : 1
    contributorPage.value =
      (contributorPage.value + direction + contributorPageCount.value) % contributorPageCount.value
  } else if (view.value === "contributors" && key.name === "e")
    showContributorEmails.value = !showContributorEmails.value
})

onMounted(async () => {
  try {
    report.value = await analyzeRepository({
      path: props.repositoryPath,
      onProgress: (nextProgress) => {
        progress.value = nextProgress
      },
    })
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
})
</script>

<template>
  <Box flexDirection="column" :padding="1" :gap="1">
    <Text :fg="theme.primary" bold :content="appTitle" />
    <Box
      v-if="!report && !error"
      flexDirection="row"
      :gap="1"
      :border="true"
      borderColor="#42B883"
      :paddingX="1"
    >
      <ProgressBar
        :value="progress.processed"
        :max="progress.total || 1"
        :width="24"
        :color="theme.primary"
        :trackColor="theme.muted"
      />
      <Text :fg="theme.accent" content="加载中…" />
      <Text
        :fg="theme.muted"
        :content="`${progress.percentage}% (${progress.processed}/${progress.total})`"
      />
    </Box>
    <Text v-else-if="error" :fg="theme.danger" :content="`无法分析仓库：${error}`" />
    <template v-else-if="report">
      <Box flexDirection="row" :gap="2">
        <Text
          :fg="view === 'overview' ? theme.primary : theme.muted"
          :content="`${view === 'overview' ? '●' : '○'} 仓库概览`"
        />
        <Text
          :fg="view === 'contributors' ? theme.primary : theme.muted"
          :content="`${view === 'contributors' ? '●' : '○'} 贡献者`"
        />
        <Text
          :fg="view === 'activity' ? theme.primary : theme.muted"
          :content="`${view === 'activity' ? '●' : '○'} 提交活跃度`"
        />
      </Box>
      <OverviewPanel v-if="view === 'overview'" :report="report" />
      <ActivityPanel
        v-else-if="view === 'activity'"
        :report="report"
        :range="activityRange"
        :page="activityPage"
        :page-count="activityPageCount"
        :options="activityTabOptions"
        :recent30="countSince(30)"
        :recent7="countSince(7)"
        :rows="activityRows"
        :visible-rows="visibleActivityRows"
        :most-active-point="mostActivePoint"
      />
      <ContributorsPanel
        v-else
        :contributors="report.contributors"
        :visible-contributors="visibleContributors"
        :page="contributorPage"
        :page-count="contributorPageCount"
        :show-emails="showContributorEmails"
      />
    </template>
    <Text
      :fg="theme.muted"
      :content="
        view === 'activity'
          ? `Tab 切换页面 · ← → 切换活跃度范围${activityRange === 'all' ? ' · ↑ ↓ 翻页' : ''} · q 退出`
          : view === 'contributors'
            ? `Tab 切换页面 · ↑ ↓ 翻页 · e ${showContributorEmails ? '隐藏' : '显示'}邮箱 · q 退出`
            : 'Tab 切换页面 · q 退出'
      "
    />
  </Box>
</template>
