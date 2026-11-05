/* Native color input that separates live dragging from the final pick.
   React's onChange fires on every `input` event, so the native `change` event (fired once
   when the picker closes) is attached directly. One pick = one commit = one undo step. */
import { useEffect, useRef } from 'react'
import * as Color from '../lib/color'
import type { Hex } from '../lib/color'

interface Props {
  value: Hex
  label: string
  onDraft?: (hex: Hex) => void
  onCommit: (hex: Hex) => void
  onOpen?: () => void
  className?: string
}

export function ColorInput({ value, label, onDraft, onCommit, onOpen, className = 'color-overlay' }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const commit = useRef(onCommit)
  const draft = useRef(onDraft)
  useEffect(() => { commit.current = onCommit; draft.current = onDraft })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onInput = () => { const h = Color.normalizeHex(el.value); if (h) draft.current?.(h) }
    const onChange = () => { const h = Color.normalizeHex(el.value); if (h) commit.current(h) }
    el.addEventListener('input', onInput)
    el.addEventListener('change', onChange)
    return () => { el.removeEventListener('input', onInput); el.removeEventListener('change', onChange) }
  }, [])
  // Keep the DOM value in sync without making React own the input.
  useEffect(() => { if (ref.current && Color.normalizeHex(ref.current.value) !== value) ref.current.value = value.toLowerCase() }, [value])
  return <input ref={ref} type="color" className={className} defaultValue={value.toLowerCase()} aria-label={label} onClick={onOpen} />
}
