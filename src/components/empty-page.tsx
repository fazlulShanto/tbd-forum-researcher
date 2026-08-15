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
import { buttonVariants } from "@/components/ui/button"

const EmptyPage = () => {
  return (
    <Empty className="h-screen">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <AlertCircle className="size-10 text-destructive" />
        </EmptyMedia>
        <EmptyTitle className="mt-4 text-2xl">Page not found</EmptyTitle>
        <EmptyDescription className="text-md">
          This route doesn&apos;t exist.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link className={buttonVariants({ variant: "outline" })} to="/">
          Go to Dashboard
        </Link>
      </EmptyContent>
    </Empty>
  )
}

export default EmptyPage
