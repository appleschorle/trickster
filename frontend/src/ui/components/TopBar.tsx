import type { ReactNode } from 'react'
import { toggleTheme, useTheme } from '../theme'
import { MoonIcon, StarIcon, SunIcon } from './Icons'

export function ThemeToggle() {
  const theme = useTheme()
  const label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
  return (
    <button type="button" className="icon-button" onClick={toggleTheme} aria-label={label} title={label}>
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}

export function Brand({ title = 'TRICKSTER' }: { title?: string }) {
  return (
    <div className="brand">
      <StarIcon size={24} />
      <span>{title}</span>
    </div>
  )
}

interface TopBarProps {
  start?: ReactNode
  center?: ReactNode
  end?: ReactNode
}

export function TopBar({ start, center, end }: TopBarProps) {
  return (
    <header className="top-bar">
      <div className="top-bar-side">{start}</div>
      <div className="top-bar-center">{center}</div>
      <div className="top-bar-side is-end">
        {end}
        <ThemeToggle />
      </div>
    </header>
  )
}
