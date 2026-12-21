import { SearchIcon, XIcon } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MAX_QUERY_LENGTH } from '@/lib/search'
import { cn } from '@/lib/utils'

const DELAY = 300 // ms without typing before the search starts

interface SearchBoxProps {
  label: string
  /** The search in effect, from the URL. */
  value?: string
  onSearch: (q: string | undefined) => void
  className?: string
}

export function SearchBox({ label, value = '', onSearch, className }: SearchBoxProps) {
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(value)
  const [sent, setSent] = useState(value)
  const [previousValue, setPreviousValue] = useState(value)

  // Follow changes made elsewhere, such as Back. The box's own search coming
  // back must not replace what has been typed since.
  if (value !== previousValue) {
    setPreviousValue(value)
    if (value !== sent) {
      setSent(value)
      setText(value)
    }
  }

  function search(q: string) {
    setSent(q)
    onSearch(q || undefined)
  }

  const searchLater = useEffectEvent(search)
  const typed = text.trim()
  useEffect(() => {
    if (typed === value) return
    const timer = setTimeout(() => searchLater(typed), DELAY)
    return () => clearTimeout(timer)
  }, [typed, value])

  function clear() {
    setText('')
    search('')
    input.current?.focus()
  }

  return (
    <div className={cn('relative', className)}>
      <SearchIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={`${label}…`}
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={MAX_QUERY_LENGTH}
        autoComplete="off"
        className="px-8 [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Clear search"
          onClick={clear}
          className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
        >
          <XIcon />
        </Button>
      )}
    </div>
  )
}
