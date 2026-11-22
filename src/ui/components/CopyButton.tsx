import { useEffect, useState } from 'react'

type CopyState = 'idle' | 'copied' | 'failed'

/**
 * Copies text to the clipboard. The Clipboard API only works on HTTPS or
 * localhost, so on plain-HTTP LAN testing it reports failure and the user
 * can select the visible text instead.
 */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<CopyState>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = window.setTimeout(() => setState('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [state])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <button type="button" onClick={() => void copy()}>
      {state === 'copied' ? 'Copied!' : state === 'failed' ? 'Copy failed - select it instead' : label}
    </button>
  )
}
