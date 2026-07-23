<script setup lang="ts">
import {
  Box,
  ProgressBar,
  TabSelect,
  Text,
  computed,
  onKeyDown,
  ref,
  useExit,
  onMounted,
} from "vue-termui"
import { analyzeRepository } from "./analytics/analyze.js"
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
const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value)
const views: Array<typeof view.value> = ["overview", "contributors", "activity"]
const contributorIdentityWidth = computed(() => (showContributorEmails.value ? 66 : 30))
const contributorHeader = computed(() =>
  showContributorEmails.value ? "贡献者（邮箱）" : "贡献者",
)
const contributorIdentity = (name: string, email: string) =>
  showContributorEmails.value ? `${name} (${email})` : name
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
const activityTabOptions = [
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
      <Box
        v-if="view === 'overview'"
        flexDirection="column"
        :border="true"
        borderColor="#42B883"
        :paddingX="1"
      >
        <Text :content="`贡献者：${report.summary.contributorCount}`" />
        <Text :content="`提交数：${report.summary.commitCount}`" />
        <Text :content="`活跃天数：${report.summary.activeDays}`" />
        <Box flexDirection="row" :gap="1">
          <Text content="历史代码变更：" />
          <Text :fg="theme.addition" :content="`+${formatNumber(report.summary.additions)}`" />
          <Text :fg="theme.danger" :content="`-${formatNumber(report.summary.deletions)}`" />
        </Box>
      </Box>
      <Box
        v-else-if="view === 'activity'"
        flexDirection="column"
        :border="true"
        borderColor="#42B883"
        :paddingX="1"
      >
        <TabSelect
          v-model="activityTabIndex"
          :options="activityTabOptions"
          :width="72"
          :tabWidth="24"
          :showDescription="false"
          :showScrollArrows="false"
          :focusable="false"
          :textColor="theme.muted"
          :focusedBackgroundColor="theme.surface"
          :focusedTextColor="theme.primary"
          :selectedBackgroundColor="theme.surface"
          :selectedTextColor="theme.selectedText"
        />
        <Text
          :content="`最近 30 天：${countSince(30)} 次提交   最近 7 天：${countSince(7)} 次提交   活跃天数：${report.summary.activeDays}`"
        />
        <Text
          v-if="activityRange === 'all'"
          :fg="theme.muted"
          :content="`共 ${activityRows.length} 个月 · 第 ${activityPage + 1}/${activityPageCount} 页`"
        />
        <Text
          v-if="mostActivePoint"
          :fg="theme.accent"
          :content="`当前范围最活跃：${mostActivePoint.label}（${mostActivePoint.commits} 次提交）`"
        />
        <Text
          v-if="!activityRows.length"
          :fg="theme.muted"
          content="当前时间范围内没有提交记录。"
        />
        <Box v-for="point in visibleActivityRows" :key="point.label" flexDirection="row" :gap="1">
          <Text :fg="theme.muted" :content="point.label.padEnd(8)" />
          <Text :fg="theme.primary" :content="point.bar" />
          <Text :content="String(point.commits)" />
        </Box>
      </Box>
      <Box v-else flexDirection="column" :border="true" borderColor="#42B883" :paddingX="1">
        <Box flexDirection="row">
          <Box :width="contributorIdentityWidth">
            <Text :fg="theme.accent" :content="contributorHeader" />
          </Box>
          <Box :width="9" justifyContent="flex-end">
            <Text :fg="theme.accent" content="提交数" />
          </Box>
          <Box :width="13" justifyContent="flex-end">
            <Text :fg="theme.addition" content="新增" />
          </Box>
          <Box :width="13" justifyContent="flex-end">
            <Text :fg="theme.danger" content="删除" />
          </Box>
        </Box>
        <Text
          :fg="theme.muted"
          :content="`共 ${report.contributors.length} 位贡献者 · 第 ${contributorPage + 1}/${contributorPageCount} 页`"
        />
        <Box
          v-for="contributor in visibleContributors"
          :key="`${contributor.name}\u0000${contributor.email}`"
          flexDirection="row"
        >
          <Box :width="contributorIdentityWidth">
            <Text :content="contributorIdentity(contributor.name, contributor.email)" />
          </Box>
          <Box :width="9" justifyContent="flex-end">
            <Text :content="String(contributor.commits)" />
          </Box>
          <Box :width="13" justifyContent="flex-end">
            <Text :fg="theme.addition" :content="`+${formatNumber(contributor.additions)}`" />
          </Box>
          <Box :width="13" justifyContent="flex-end">
            <Text :fg="theme.danger" :content="`-${formatNumber(contributor.deletions)}`" />
          </Box>
        </Box>
      </Box>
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
