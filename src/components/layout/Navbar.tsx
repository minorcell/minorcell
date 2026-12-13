'use client'

import dynamic from 'next/dynamic'
import { Icon } from '@/components/ui/icon'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { siteContent } from '@/lib/site-content'

const PagefindSearch = dynamic(
  () =>
    import('@/components/common/PagefindSearch').then((m) => m.PagefindSearch),
  { ssr: false },
)

// Static exports on GitHub Pages can retain stale RSC assets after a deploy.
// Use document navigation for site links so the browser always loads the
// current page and its matching client assets.
/* oxlint-disable next/no-html-link-for-pages */
const navLinks = [
  { label: '文章', href: '/articles' },
  { label: '教程', href: '/tutorials' },
  { label: '项目', href: '/projects' },
  { label: 'Skills', href: '/skills' },
  { label: '关于', href: '/about' },
]

export function Navbar() {
  const pathname = usePathname()
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [isDark, setIsDark] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  useEffect(() => {
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = (dark: boolean) => {
      document.documentElement.classList.toggle('dark', dark)
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
      setIsDark(dark)
    }
    const syncTheme = () => {
      let saved: string | null = null
      try {
        saved = window.localStorage.getItem('minorcell-theme')
      } catch {
        // Ignore storage restrictions
      }
      if (saved === 'dark') {
        applyTheme(true)
      } else if (saved === 'light') {
        applyTheme(false)
      } else {
        applyTheme(systemTheme.matches)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }

      if (event.key === '/') {
        const target = event.target as HTMLElement | null
        const isTyping =
          target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.isContentEditable

        if (!isTyping) {
          event.preventDefault()
          setSearchOpen(true)
        }
      }
    }

    syncTheme()
    systemTheme.addEventListener('change', syncTheme)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      systemTheme.removeEventListener('change', syncTheme)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const toggleTheme = () => {
    const nextDark = !isDark
    document.documentElement.classList.toggle('dark', nextDark)
    document.documentElement.style.colorScheme = nextDark ? 'dark' : 'light'
    setIsDark(nextDark)
    try {
      window.localStorage.setItem(
        'minorcell-theme',
        nextDark ? 'dark' : 'light',
      )
    } catch {
      // Ignore storage restrictions
    }
  }

  const isActive = (href: string) => pathname.startsWith(href)

  return (
    <header className="navbar sticky top-0 z-nav border-b border-border/70 bg-background/82 backdrop-blur-xl">
      <div className="navbar-inner mx-auto flex w-full max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-10">
        <a
          href="/"
          aria-label={siteContent.name}
          className="navbar-brand inline-flex min-h-11 items-center rounded-md font-semibold text-foreground transition-colors hover:text-link-accent"
        >
          天天学习，好好向上。
        </a>

        <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              data-active={isActive(item.href) || undefined}
              className="nav-link type-caption text-muted-foreground hover:text-foreground active:bg-muted active:text-foreground"
            >
              {item.label}
              {isActive(item.href) ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 bottom-0.5 left-2.5 h-0.5 rounded-full bg-link-accent"
                />
              ) : null}
            </a>
          ))}

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="ml-1 inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted active:text-foreground"
            aria-label="搜索"
            title="搜索（⌘K）"
          >
            <Icon name="search-line" className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted active:text-foreground"
            aria-label={isDark ? '切换到亮色模式' : '切换到暗色模式'}
            title={isDark ? '切换到亮色模式' : '切换到暗色模式'}
          >
            <Icon
              name={isDark ? 'sun-line' : 'moon-line'}
              className="h-4 w-4"
            />
          </button>
        </nav>

        <div ref={menuRef} className="relative md:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted active:text-foreground"
            aria-label="打开导航菜单"
          >
            <Icon name="menu-line" className="h-5 w-5" />
          </button>

          {menuOpen ? (
            <div
              role="menu"
              className="z-menu absolute top-full right-0 mt-2 w-48 overflow-hidden rounded-md bg-popover p-1 text-popover-foreground shadow-overlay"
            >
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  role="menuitem"
                  href={item.href}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={`type-meta flex min-h-11 w-full items-center rounded-sm px-3 py-3 hover:bg-muted ${
                    isActive(item.href)
                      ? 'bg-accent text-accent-foreground'
                      : 'text-foreground'
                  }`}
                >
                  {item.label}
                </a>
              ))}

              <div className="my-1 h-px bg-border" role="separator" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  setSearchOpen(true)
                }}
                className="type-meta flex min-h-11 w-full items-center gap-2 rounded-sm px-3 py-3 text-left text-foreground hover:bg-muted"
              >
                <Icon name="search-line" className="h-4 w-4" />
                <span>搜索</span>
                <kbd className="type-caption ml-auto font-mono text-muted-foreground">
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  toggleTheme()
                  setMenuOpen(false)
                }}
                className="type-meta flex min-h-11 w-full items-center gap-2 rounded-sm px-3 py-3 text-left text-foreground hover:bg-muted"
              >
                <Icon
                  name={isDark ? 'sun-line' : 'moon-line'}
                  className="h-4 w-4"
                />
                <span>{isDark ? '亮色模式' : '暗色模式'}</span>
              </button>

              {/* feed.xml is a static public file, not a Next.js page */}
              {/* oxlint-disable-next-line next/no-html-link-for-pages */}
              <a
                role="menuitem"
                href="/feed.xml"
                onClick={() => setMenuOpen(false)}
                className="type-meta flex min-h-11 w-full items-center gap-2 rounded-sm px-3 py-3 text-foreground hover:bg-muted"
              >
                <Icon name="rss-line" className="h-4 w-4" />
                RSS
              </a>
            </div>
          ) : null}
        </div>
      </div>

      <PagefindSearch
        variant="overlay"
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        // Modal search palette: focusing the input on open is intended
        // focus management, not page-load autofocus.
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
      />
    </header>
  )
}
