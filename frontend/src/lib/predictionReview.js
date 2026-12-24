const labs = ['cache-mapping', 'cpu-pipeline', 'deadlock', 'tcp-connection']
const key = id => 'cscope-prediction-review-v1:' + id

function valid(item) {
  return labs.includes(item?.lab) && typeof item.context === 'string' &&
    typeof item.prompt === 'string' && typeof item.reason === 'string' &&
    Array.isArray(item.choices) && item.choices.every(c => typeof c === 'string') &&
    item.choices.includes(item.answer) && item.choices.includes(item.choice) &&
    item.answer !== item.choice && Number.isSafeInteger(item.errors) && item.errors > 0
}

export function predictionQueue(id) {
  try {
    if (!id) return []
    const items = JSON.parse(localStorage.getItem(key(id)))
    return Array.isArray(items) ? items.filter(valid).slice(0, 40) : []
  } catch { return [] }
}

export function recordPrediction(id, lab, context, task, choice) {
  if (!id || !task.choices.includes(choice)) return false
  const { prompt, choices, answer, reason } = task
  const items = predictionQueue(id)
  const index = items.findIndex(r => r.lab === lab && r.context === context &&
    r.prompt === prompt && r.answer === answer)
  if (index < 0 && choice === answer) return true
  const errors = (items[index]?.errors || 0) + 1
  if (index >= 0) items.splice(index, 1)
  if (choice !== answer) {
    const entry = { lab, context, prompt, choices, answer, reason, choice, errors }
    if (!valid(entry)) return false
    items.unshift(entry)
  }
  try {
    localStorage.setItem(key(id), JSON.stringify(items.slice(0, 40)))
    return true
  } catch { return false }
}

export function priorityPrediction(items) {
  return items.reduce((best, item) => !best || item.errors > best.errors ? item : best, null)
}
