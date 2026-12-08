'use client'

import { type ImgHTMLAttributes, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

type ContentImageProps = ImgHTMLAttributes<HTMLImageElement>

export function ContentImage(props: ContentImageProps) {
  const { alt, className, src, ...rest } = props
  const [open, setOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !open) return

    if (!dialog.open) dialog.showModal()

    let active = true
    const onClose = () => {
      if (!active) return
      setOpen(false)
      triggerRef.current?.focus()
    }
    const onDialogClick = (event: MouseEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && target.closest('button')) return
      dialog.close()
    }

    dialog.addEventListener('close', onClose)
    dialog.addEventListener('click', onDialogClick)

    return () => {
      active = false
      dialog.removeEventListener('close', onClose)
      dialog.removeEventListener('click', onDialogClick)
      if (dialog.open) dialog.close()
    }
  }, [open])

  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      src={src}
      alt={alt ?? ''}
      loading={rest.loading ?? 'lazy'}
      decoding={rest.decoding ?? 'async'}
      className={cn(
        'h-auto w-full rounded-lg object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10',
        className,
      )}
    />
  )

  if (!src) return image

  const closeDialog = () => {
    if (dialogRef.current?.open) {
      dialogRef.current.close()
    } else {
      setOpen(false)
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={alt ? `放大查看：${alt}` : '放大查看图片'}
        className="block w-full cursor-zoom-in rounded-lg border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {image}
      </button>

      {open ? (
        <dialog
          ref={dialogRef}
          closedby="any"
          aria-label={alt ? `图片预览：${alt}` : '图片全屏预览'}
          className="image-lightbox-dialog"
        >
          <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 p-4 sm:p-8">
            <button
              type="button"
              onClick={closeDialog}
              aria-label="关闭图片预览"
              className="fixed top-4 right-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-lg leading-none text-white backdrop-blur-sm transition-colors hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              ×
            </button>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt ?? ''}
              className="max-h-[88dvh] max-w-[94vw] cursor-zoom-out rounded-lg object-contain shadow-2xl"
            />

            {alt ? (
              <p className="m-0 max-w-[min(90vw,48rem)] text-center text-sm text-white/85">
                {alt}
              </p>
            ) : null}
          </div>
        </dialog>
      ) : null}
    </>
  )
}
