<script setup lang="ts">
import { computed } from "vue"
import { Box, Text } from "vue-termui"
import { theme } from "../theme.js"
import type { GitReport } from "../types/report.js"

type Contributor = GitReport["contributors"][number]

const props = defineProps<{
  contributors: Contributor[]
  visibleContributors: Contributor[]
  page: number
  pageCount: number
  showEmails: boolean
}>()

const identityWidth = computed(() => (props.showEmails ? 66 : 30))
const header = computed(() => (props.showEmails ? "贡献者（邮箱）" : "贡献者"))
const identity = (contributor: Contributor) =>
  props.showEmails ? `${contributor.name} (${contributor.email})` : contributor.name
const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value)
</script>

<template>
  <Box flexDirection="column" :border="true" borderColor="#42B883" :paddingX="1">
    <Box flexDirection="row">
      <Box :width="identityWidth">
        <Text :fg="theme.accent" :content="header" />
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
      :content="`共 ${contributors.length} 位贡献者 · 第 ${page + 1}/${pageCount} 页`"
    />
    <Box
      v-for="contributor in visibleContributors"
      :key="`${contributor.name}\u0000${contributor.email}`"
      flexDirection="row"
    >
      <Box :width="identityWidth">
        <Text :content="identity(contributor)" />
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
