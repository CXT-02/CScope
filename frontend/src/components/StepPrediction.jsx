import React, { useState, useEffect } from 'react'

import { recordPrediction } from '../lib/predictionReview'
import { useLearningProfile } from './LearningProfileContext'

export default function StepPrediction({ position, task, advance, lab, context }) {
  const { user } = useLearningProfile()
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (result && result.position !== position) setResult(null)
  }, [position, result])

  function choose(choice) {
    const target = advance ? position + 1 : position
    const saved = recordPrediction(user.id, lab, context, task, choice)
    setResult({ ...task, choice, position: target, saved })
    advance?.(target)
  }

  if (!task && result?.position !== position) return null
  return <div className="live-explanation">
    <div role="status">
      {result && result.position === position && <>
        <strong>{result.answer === result.choice ? '预测正确' : '你选了“' + result.choice + '”，实际为“' + result.answer + '”'}</strong>
        <p>{result.reason}</p>
        {!result.saved && <p>未能更新本机复习记录。</p>}
        <button type="button" className="mini-reset-btn" onClick={() => {
          setResult(null)
          advance?.(position - 1)
        }}>再试一次</button>
      </>}
    </div>
    {task && (advance || !result) && <div role="group" aria-label={task.prompt}>
      <p>{advance ? '预测下一步 · 选择后推进' : '预测申请结果 · 只试算，不分配'}</p>
      <strong>{task.prompt}</strong>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        {task.choices.map(choice => <button type="button" className="mini-reset-btn" key={choice}
          style={{ padding: '8px 12px', fontSize: 14, color: '#fff', background: '#4338ca' }}
          onClick={() => choose(choice)}>{choice}</button>)}
      </div>
    </div>}
  </div>
}
