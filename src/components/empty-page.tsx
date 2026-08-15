import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { AlertCircle } from "lucide-react"
import { Link } from "wouter"

const EmptyPage = () => {
  return (
    <Empty className="h-screen">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <AlertCircle className="size-10 text-red-600" />
        </EmptyMedia>
        <EmptyTitle className="mt-4 text-2xl">No data</EmptyTitle>
        <EmptyDescription className="text-md">No data found</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link
          className="rounded-md bg-green-400 px-4 py-2 text-lg font-medium"
          to="/"
        >
          Go to Home
        </Link>
      </EmptyContent>
    </Empty>
  )
}

export default EmptyPage
