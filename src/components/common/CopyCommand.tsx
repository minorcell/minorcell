'use client'

import { useState } from 'react'
import { Icon } from '@/components/ui/icon'

interface CopyCommandProps {
  command: string
  label?: string
  className?: string
}

export function CopyCommand({
  command,
  label,
  className = '',
}: CopyCommandProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API may be unavailable in non-secure contexts.
    }
  }

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-lg bg-muted/70 px-4 py-3 ${className}`}
    >
      <div className="min-w-0 flex-1 overflow-x-auto">
        {label ? (
          <div className="type-caption mb-1 text-muted-foreground">{label}</div>
        ) : null}
        <code className="block whitespace-nowrap font-mono text-[13px] text-foreground sm:text-sm">
          {command}
        </code>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="type-caption inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-background px-2.5 font-medium text-muted-foreground hover:text-foreground"
        aria-label={copied ? '已复制命令' : `复制命令：${command}`}
      >
        <Icon
          name={copied ? 'check-line' : 'file-copy-line'}
          className="h-3.5 w-3.5"
        />
        <span>{copied ? '已复制' : '复制'}</span>
      </button>
    </div>
  )
}
