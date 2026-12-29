// Deliberately inspect only timeline entries, never recursively collect quoted
// tweets or conversation context as if the account had authored them.
export function collectTweets(data) {
  const user = data?.user?.result
  const instructions = user?.timeline?.timeline?.instructions ?? user?.timeline_v2?.timeline?.instructions
  if (!Array.isArray(instructions)) throw new Error('Unrecognized timeline response')
  const out = []
  const add = item => {
    let tweet = item?.tweet_results?.result
    if (tweet?.__typename === 'TweetWithVisibilityResults') tweet = tweet.tweet
    if (tweet?.legacy) out.push(tweet)
  }
  for (const instruction of instructions) {
    const entries = instruction.entries ?? (instruction.entry ? [instruction.entry] : [])
    for (const entry of entries) {
      const content = entry.content
      if (entry.promotedMetadata || content?.promotedMetadata) continue
      add(content?.itemContent)
      for (const item of content?.items ?? []) {
        if (!item.item?.promotedMetadata) add(item.item?.itemContent)
      }
    }
    for (const item of instruction.moduleItems ?? []) add(item.item?.itemContent)
  }
  return out
}

// The bottom cursor is what advances a timeline. The top cursor points back at
// the newest entries, so passing it again re-fetches the first page.
export function bottomCursor(data) {
  const user = data?.user?.result
  const instructions = user?.timeline?.timeline?.instructions ?? user?.timeline_v2?.timeline?.instructions
  if (!Array.isArray(instructions)) return null
  let value = null
  const consider = content => {
    if (content?.entryType === 'TimelineTimelineCursor' && content.cursorType === 'Bottom' && content.value) value = content.value
  }
  for (const instruction of instructions) {
    const entries = instruction.entries ?? (instruction.entry ? [instruction.entry] : [])
    for (const entry of entries) {
      consider(entry.content)
      for (const item of entry.content?.items ?? []) consider(item.content)
    }
  }
  return value
}

export function ownTweets(lists, userId) {
  const seen = new Set()
  return lists.flat().filter(tweet => {
    const legacy = tweet.legacy
    const id = tweet.rest_id || legacy?.id_str
    const author = legacy?.user_id_str || tweet.core?.user_results?.result?.rest_id
    if (!id || String(author) !== String(userId) || seen.has(id) || !Number.isFinite(Date.parse(legacy?.created_at))) return false
    seen.add(id)
    return true
  })
}

export function replyTarget(tweet) {
  const legacy = tweet.legacy
  const user = tweet.core?.in_reply_to_user_result?.result
  return {
    id: legacy?.in_reply_to_user_id_str || legacy?.in_reply_to_user_id,
    name: legacy?.in_reply_to_screen_name || user?.core?.screen_name || user?.legacy?.screen_name,
  }
}
