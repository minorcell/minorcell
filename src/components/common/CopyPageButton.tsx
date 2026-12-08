'use client'

import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/ui/icon'
import { cn } from '@/lib/utils'

interface CopyPageButtonProps {
  content: string
  className?: string
}

type CopyStatus = 'idle' | 'copied' | 'error'

async function writeToClipboard(value: string) {
  if (
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    await navigator.clipboard.writeText(value)
    return
  }

  const textarea = document.createElement('textarea')
  textarea.value = value
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()

  const ok = document.execCommand('copy')
  document.body.removeChild(textarea)

  if (!ok) {
    throw new Error('Copy failed')
  }
}

export function CopyPageButton({ content, className }: CopyPageButtonProps) {
  const [status, setStatus] = useState<CopyStatus>('idle')
  const resetTimerRef = useRef<number | null>(null)

  const clearResetTimer = () => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current)
      resetTimerRef.current = null
    }
  }

  const scheduleReset = () => {
    clearResetTimer()
    resetTimerRef.current = window.setTimeout(() => {
      setStatus('idle')
    }, 1800)
  }

  const onCopy = async () => {
    try {
      await writeToClipboard(content)
      setStatus('copied')
    } catch (err) {
      console.error('Copy failed', err)
      setStatus('error')
    } finally {
      scheduleReset()
    }
  }

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  const statusAnnouncement =
    status === 'idle' ? '' : status === 'copied' ? '正文已复制' : '正文复制失败'

  return (
    <div className={cn('inline-flex', className)}>
      <span className="sr-only" aria-live="polite">
        {statusAnnouncement}
      </span>
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="复制正文"
        title="复制正文"
        onClick={() => void onCopy()}
      >
        <span className="inline-flex">
          {status === 'copied' ? (
            <Icon name="check-line" className="h-4 w-4 text-link-accent" />
          ) : (
            <Icon name="file-copy-line" className="h-4 w-4" />
          )}
        </span>
      </button>
    </div>
  )
}
