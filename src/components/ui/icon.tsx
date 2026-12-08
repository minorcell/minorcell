import { Icon as IconifyIcon } from '@iconify/react'
import remixIcons from '@iconify-json/ri/icons.json'
import type { SVGProps } from 'react'

type Props = Omit<SVGProps<SVGSVGElement>, 'children'> & {
  name: string
}

export function Icon({ name, className, ...props }: Props) {
  const source = (remixIcons.icons as Record<string, { body: string }>)[name]
  if (source) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width="1em"
        height="1em"
        fill="currentColor"
        aria-hidden="true"
        className={className}
        {...props}
        dangerouslySetInnerHTML={{ __html: source.body }}
      />
    )
  }
  return <IconifyIcon icon={`ri:${name}`} className={className} />
}
