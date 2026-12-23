import { useEffect, useRef, useState } from 'react'
import { FileUp, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

const EXAMPLES = [
  { file: 'long.json', name: 'Forty years of filings' },
  { file: 'messy.json', name: 'Several bad filings' },
  { file: 'empty.json', name: 'An empty list' },
  { file: 'broken.json', name: 'A broken file' },
]

type Props = { open: boolean; onClose: () => void; onLoad: (text: string, name: string) => void }

export function FilePicker({ open, onClose, onLoad }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pasted, setPasted] = useState('')
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (open) dialog.current?.showModal()
    else dialog.current?.close()
  }, [open])

  const load = (text: string, name: string) => {
    setProblem('')
    setPasted('')
    onLoad(text, name)
  }

  const read = async (file: File | undefined) => {
    if (!file) return
    // Refuse before reading: a huge file could freeze the page. This is the parser's own limit, in characters.
    if (file.size > 2_000_000) return setProblem('This file is too large. Choose one under about 2 MB.')
    try {
      load(await file.text(), file.name)
    } catch {
      setProblem('We could not open this file. Check that it still exists, then try again.')
    }
  }

  const loadExample = async (file: string, name: string) => {
    try {
      const response = await fetch(`./samples/${file}`)
      if (!response.ok) throw new Error(String(response.status))
      load(await response.text(), name)
    } catch {
      setProblem('We could not load this example. Check your connection, then try again.')
    }
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="picker-title"
      className="m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl bg-card text-foreground shadow-xl backdrop:bg-hero/60"
    >
      <div className="space-y-6 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="picker-title" className="text-xl font-semibold">Try another file</h2>
            <p className="text-muted-foreground">Your file stays in this browser. It is not uploaded.</p>
          </div>
          <Button variant="ghost" size="icon" className="-mt-1 -mr-2 size-11" aria-label="Close" onClick={onClose}>
            <X aria-hidden />
          </Button>
        </div>

        {problem && <p role="alert" className="rounded-lg border border-loss/40 bg-loss/5 p-3 text-loss">{problem}</p>}

        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            void read(e.dataTransfer.files[0])
          }}
          className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-chart/40 p-6 text-center hover:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring"
        >
          <FileUp aria-hidden className="text-chart" />
          <span className="font-semibold">Choose a JSON file</span>
          <span className="text-sm text-muted-foreground">or drop it here</span>
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => {
              const input = e.currentTarget
              void read(input.files?.[0])
              input.value = ''
            }}
          />
        </label>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            load(pasted, 'Pasted text')
          }}
        >
          <label htmlFor="pasted" className="font-semibold">Or paste the contents</label>
          <textarea
            id="pasted"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={3}
            spellCheck={false}
            placeholder='{ "company": "…", "filings": [ … ] }'
            className="mt-2 block w-full rounded-md border border-input bg-background p-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          />
          <Button type="submit" className="mt-2 h-11" disabled={pasted.trim() === ''}>Read this text</Button>
        </form>

        <div>
          <h3 className="font-semibold">Or see how an example is handled</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <Button key={example.file} variant="outline" className="h-11 sm:h-9" onClick={() => void loadExample(example.file, example.name)}>
                {example.name}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </dialog>
  )
}
