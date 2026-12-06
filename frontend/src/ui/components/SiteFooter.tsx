import { SOURCE_URL, SOURCE_URL_SET } from '../legal'
import type { Overlay } from '../overlay'

export function SiteFooter({ onOpen }: { onOpen: (overlay: Overlay) => void }) {
  const link = (overlay: Overlay, label: string) => (
    <a
      href={`#${overlay}`}
      onClick={(event) => {
        event.preventDefault()
        onOpen(overlay)
      }}
    >
      {label}
    </a>
  )

  return (
    <footer className="site-footer">
      {link('privacy', 'Privacy')}
      <span aria-hidden="true">·</span>
      {link('imprint', 'Imprint')}
      {SOURCE_URL_SET && (
        <>
          <span aria-hidden="true">·</span>
          <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">
            Source code
          </a>
        </>
      )}
    </footer>
  )
}
