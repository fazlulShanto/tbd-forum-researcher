import { useState, type FormEvent, type ReactNode } from "react"
import { Link } from "wouter"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  MessageSquare,
  Search,
  SearchX,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { searchForumPosts, type SearchResult } from "@/lib/tbd-api"
import { TopicDetails } from "./topic-details"

export default function Dashboard() {
  const [query, setQuery] = useState("")

  const [results, setResults] = useState<SearchResult[] | null>(null)
  const [searchPage, setSearchPage] = useState(1)
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null)

  const runSearch = (page = 1) => {
    const q = query.trim()
    if (!q) return
    setSearchLoading(true)
    setSearchError(null)
    searchForumPosts(q, page)
      .then((rows) => {
        setResults(rows)
        setSearchPage(page)
      })
      .catch((err: unknown) => {
        setSearchError(err instanceof Error ? err.message : "Search failed")
      })
      .finally(() => setSearchLoading(false))
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    runSearch(1)
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Search torrentbd.net forum topics and browse the discussion.
          </p>
        </div>
        <Link className={buttonVariants({ variant: "outline" })} to="settings">
          Settings
        </Link>
      </header>

      <form onSubmit={handleSubmit} className="mt-8 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-10 pl-9 text-sm"
            placeholder="Search forum posts… e.g. bldc"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Button
          type="submit"
          className="h-10 px-4"
          disabled={searchLoading || !query.trim()}
        >
          Search
        </Button>
      </form>

      {searchError && (
        <div className="mt-4 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {searchError}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-muted-foreground">Results</h2>
            {results && results.length > 0 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={searchPage <= 1 || searchLoading}
                  onClick={() => runSearch(searchPage - 1)}
                >
                  <ChevronLeft />
                  Prev
                </Button>
                <span className="text-xs text-muted-foreground">
                  Page {searchPage}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={searchLoading}
                  onClick={() => runSearch(searchPage + 1)}
                >
                  Next
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>

          {searchLoading && (
            <div className="space-y-3" data-testid="search-loading">
              <Skeleton className="h-[84px] w-full" />
              <Skeleton className="h-[84px] w-full" />
              <Skeleton className="h-[84px] w-full" />
            </div>
          )}

          {!searchLoading && results === null && (
            <EmptyState
              icon={<FileSearch className="size-8" />}
              title="Search the forum to get started"
              description='Find topics by keyword — for example "bldc" for fan reviews.'
            />
          )}

          {!searchLoading && results !== null && results.length === 0 && (
            <EmptyState
              icon={<SearchX className="size-8" />}
              title={`No results for “${query}”`}
              description="Try a different keyword or fewer words."
            />
          )}

          {!searchLoading &&
            results?.map((result) => (
              <button
                key={result.id}
                type="button"
                onClick={() => setSelectedTopicId(result.id)}
                className={cn(
                  "group w-full rounded-lg border bg-card p-4 text-left transition-colors",
                  "hover:border-ring hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none",
                  selectedTopicId === result.id &&
                    "border-ring bg-muted/40 ring-1 ring-ring/30",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm leading-snug font-medium">
                    {result.title}
                  </p>
                  <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary" className="gap-1">
                    <MessageSquare className="size-2.5" />
                    {result.replies_count} replies
                  </Badge>
                  <Badge variant="outline" className="gap-1">
                    <CalendarDays className="size-2.5" />
                    {result.created_at}
                  </Badge>
                  <span className="ml-auto tabular-nums">#{result.id}</span>
                </div>
              </button>
            ))}
        </section>

        <section>
          {selectedTopicId === null ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-lg border border-dashed px-4 py-12 text-center">
              <MessageSquare className="size-8 text-muted-foreground/50" />
              <p className="mt-3 text-sm font-medium">
                Select a result to view its topic
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                The discussion and comments will appear here.
              </p>
            </div>
          ) : (
            <TopicDetails key={selectedTopicId} topicId={selectedTopicId} />
          )}
        </section>
      </div>
    </main>
  )
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: ReactNode
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-12 text-center">
      <div className="text-muted-foreground/50">{icon}</div>
      <p className="mt-3 text-sm font-medium">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </div>
  )
}
