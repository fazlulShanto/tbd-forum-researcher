import { useEffect, useState } from "react"
import { ChevronLeft, ChevronRight, ThumbsUp, User } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getForumPostDetails, type ForumPostDetails } from "@/lib/tbd-api"

interface TopicDetailsProps {
  topicId: number
}

export function TopicDetails({ topicId }: TopicDetailsProps) {
  const [page, setPage] = useState(1)
  const [details, setDetails] = useState<ForumPostDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getForumPostDetails(topicId, { page, allPages: false })
      .then((result) => {
        if (!cancelled) {
          setDetails(result)
          setError(null)
          setLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load topic")
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [topicId, page])

  const goToPage = (nextPage: number) => {
    setLoading(true)
    setError(null)
    setPage(nextPage)
  }

  if (loading) {
    return (
      <div className="space-y-3" data-testid="topic-loading">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        {error}
      </div>
    )
  }

  if (!details) return null

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold leading-snug">{details.title}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <User className="size-3" />
            {details.user_name ?? "Unknown"}
            {details.user_id !== null && ` (id: ${details.user_id})`}
          </span>
          <span>{details.created_at}</span>
          <Badge variant="secondary">topic #{details.id}</Badge>
        </div>
      </div>

      <div className="rounded-md border bg-card p-4 text-sm leading-relaxed whitespace-pre-wrap">
        {details.post_content || "No content"}
      </div>

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted-foreground">
          {details.comments.length} comment{details.comments.length === 1 ? "" : "s"} on this page
        </h3>
        {details.total_pages > 1 && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => goToPage(page - 1)}
            >
              <ChevronLeft />
              Prev
            </Button>
            <span className="text-xs text-muted-foreground">
              Page {page} of {details.total_pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= details.total_pages}
              onClick={() => goToPage(page + 1)}
            >
              Next
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {details.comments.length === 0 && (
          <p className="text-sm text-muted-foreground">No comments on this page.</p>
        )}
        {details.comments.map((comment) => (
          <div key={comment.comment_id} className="rounded-md border bg-card p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <User className="size-3" />
                {comment.user_name ?? "Unknown"}
              </span>
              {comment.user_id !== null && <span>id: {comment.user_id}</span>}
              <span className="ml-auto inline-flex items-center gap-1">
                <ThumbsUp className="size-3" />
                {comment.vote_count}
              </span>
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{comment.content}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
