import { useState, type FormEvent } from "react"
import { Link } from "wouter"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Search,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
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
    <main className="mx-auto max-w-6xl px-6 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <Link className="text-sm text-muted-foreground hover:text-foreground" to="settings">
          Settings
        </Link>
      </header>

      <form onSubmit={handleSubmit} className="mt-8 flex gap-2">
        <Input
          className="h-9"
          placeholder="Search forum posts… e.g. bldc"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button type="submit" size="lg" disabled={searchLoading || !query.trim()}>
          <Search />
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
                <span className="text-xs text-muted-foreground">Page {searchPage}</span>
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
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          )}

          {!searchLoading && results === null && (
            <p className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              Search the forum to get started
            </p>
          )}

          {!searchLoading && results !== null && results.length === 0 && (
            <p className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No results for &quot;{query}&quot;
            </p>
          )}

          {!searchLoading &&
            results?.map((result) => (
              <button
                key={result.id}
                type="button"
                onClick={() => setSelectedTopicId(result.id)}
                className={`w-full rounded-md border p-4 text-left transition-colors hover:border-ring ${
                  selectedTopicId === result.id ? "border-ring bg-card" : "bg-card"
                }`}
              >
                <p className="text-sm leading-snug font-medium">{result.title}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary" className="gap-1">
                    <MessageSquare className="size-2.5" />
                    {result.replies_count} replies
                  </Badge>
                  <Badge variant="outline" className="gap-1">
                    <CalendarDays className="size-2.5" />
                    {result.created_at}
                  </Badge>
                  <span>#{result.id}</span>
                </div>
              </button>
            ))}
        </section>

        <section>
          {selectedTopicId === null ? (
            <p className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              Select a result to view its topic and comments
            </p>
          ) : (
            <TopicDetails key={selectedTopicId} topicId={selectedTopicId} />
          )}
        </section>
      </div>
    </main>
  )
}
