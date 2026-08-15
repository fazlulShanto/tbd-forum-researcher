import { useState } from "react"
import { Link } from "wouter"
import { ArrowLeft, Check, KeyRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getAdminApiKey, setAdminApiKey } from "@/lib/tbd-api"

export default function Settings() {
  const [apiKeyDraft, setApiKeyDraft] = useState(getAdminApiKey())
  const [saved, setSaved] = useState(false)

  const storedKey = getAdminApiKey()
  const dirty = apiKeyDraft.trim() !== storedKey

  const save = () => {
    setAdminApiKey(apiKeyDraft.trim())
    setSaved(true)
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Settings</h1>
        <Link
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          to="/"
        >
          <ArrowLeft className="size-4" />
          Back to Dashboard
        </Link>
      </header>

      <section className="mt-8 space-y-4 rounded-md border bg-card p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-medium">API Access</h2>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          The admin API key is sent as the{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-[0.625rem]">
            x-admin-api-key
          </code>{" "}
          header on every request to the forum API. It is stored locally in your
          browser and never sent anywhere else.
        </p>
        <div className="flex items-end gap-2">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="admin-api-key">Admin API key</Label>
            <Input
              id="admin-api-key"
              type="password"
              placeholder="Paste your admin API key"
              value={apiKeyDraft}
              onChange={(event) => {
                setApiKeyDraft(event.target.value)
                setSaved(false)
              }}
            />
          </div>
          <Button variant="secondary" onClick={save} disabled={!dirty}>
            {saved && !dirty && <Check />}
            {saved && !dirty ? "Saved" : "Save"}
          </Button>
        </div>
      </section>
    </main>
  )
}
