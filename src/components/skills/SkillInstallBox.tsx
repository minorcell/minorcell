'use client'

import { useState } from 'react'
import { CopyCommand } from '@/components/common/CopyCommand'
import { Icon } from '@/components/ui/icon'

export interface CliInstallOption {
  label: string
  command: string
}

interface SkillInstallBoxProps {
  agentPrompt: string
  cliCommands: CliInstallOption[]
  manifestHref?: string
  className?: string
}

export function SkillInstallBox({
  agentPrompt,
  cliCommands,
  manifestHref = '/skills.md',
  className = '',
}: SkillInstallBoxProps) {
  const [mode, setMode] = useState<'agent' | 'cli'>('agent')
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(agentPrompt)
      setCopiedPrompt(true)
      window.setTimeout(() => setCopiedPrompt(false), 1800)
    } catch {
      // Clipboard API may be unavailable in non-secure contexts.
    }
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="安装方式"
          className="inline-flex rounded-md bg-muted/80 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'agent'}
            onClick={() => setMode('agent')}
            className={`type-caption inline-flex h-8 items-center gap-1.5 rounded px-3 font-medium transition-colors ${
              mode === 'agent'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon name="robot-2-line" className="h-3.5 w-3.5" />
            <span>For Agents</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'cli'}
            onClick={() => setMode('cli')}
            className={`type-caption inline-flex h-8 items-center gap-1.5 rounded px-3 font-medium transition-colors ${
              mode === 'cli'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon name="terminal-box-line" className="h-3.5 w-3.5" />
            <span>CLI</span>
          </button>
        </div>

        {mode === 'agent' ? (
          <a
            href={manifestHref}
            className="type-caption inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
          >
            <span>查看 skills.md</span>
            <Icon name="arrow-up-right-line" className="h-3.5 w-3.5" />
          </a>
        ) : null}
      </div>

      {mode === 'agent' ? (
        <div role="tabpanel" className="mt-3">
          <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/70 px-4 py-3.5 sm:items-center">
            <p className="m-0 min-w-0 flex-1 break-words font-mono text-[13px] leading-relaxed text-foreground sm:text-sm">
              {agentPrompt}
            </p>
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="type-caption inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-background px-2.5 font-medium text-muted-foreground hover:text-foreground"
              aria-label={copiedPrompt ? '已复制指令' : '复制 Agent 安装指令'}
            >
              <Icon
                name={copiedPrompt ? 'check-line' : 'file-copy-line'}
                className="h-3.5 w-3.5"
              />
              <span>{copiedPrompt ? '已复制' : '复制'}</span>
            </button>
          </div>
          <p className="type-caption mb-0 mt-2 text-muted-foreground">
            复制上面这句话发给 Codex、Claude Code、Cursor、Antigravity 等任意
            Agent，即可由它自动完成安装与依赖检查。
          </p>
        </div>
      ) : (
        <div role="tabpanel" className="mt-3 space-y-2.5">
          {cliCommands.map((item) => (
            <CopyCommand
              key={item.command}
              command={item.command}
              label={item.label}
            />
          ))}
        </div>
      )}
    </div>
  )
}
