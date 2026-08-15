import { useState } from "react"
import { Link } from "wouter"
import { ArrowLeft, Check, Cookie, KeyRound } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  getAdminApiKey,
  getTbdCookiesRaw,
  setAdminApiKey,
  setTbdCookies,
} from "@/lib/tbd-api"

export default function Settings() {
  const [apiKeyDraft, setApiKeyDraft] = useState(getAdminApiKey())
  const [apiKeySaved, setApiKeySaved] = useState(false)

  const [cookiesDraft, setCookiesDraft] = useState(getTbdCookiesRaw())
  const [cookiesSaved, setCookiesSaved] = useState(false)

  const storedKey = getAdminApiKey()
  const apiKeyDirty = apiKeyDraft.trim() !== storedKey

  const storedCookies = getTbdCookiesRaw()
  const cookiesDirty = cookiesDraft.trim() !== storedCookies

  const saveApiKey = () => {
    setAdminApiKey(apiKeyDraft.trim())
    setApiKeySaved(true)
  }

  const saveCookies = () => {
    setTbdCookies(cookiesDraft)
    setCookiesSaved(true)
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure access to the forum API.
          </p>
        </div>
        <Link className={buttonVariants({ variant: "outline" })} to="/">
          <ArrowLeft className="size-4" />
          Back to Dashboard
        </Link>
      </header>

      <section className="mt-8 space-y-4 rounded-lg border bg-card p-5">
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
                setApiKeySaved(false)
              }}
            />
          </div>
          <Button variant="secondary" onClick={saveApiKey} disabled={!apiKeyDirty}>
            {apiKeySaved && !apiKeyDirty && <Check />}
            {apiKeySaved && !apiKeyDirty ? "Saved" : "Save"}
          </Button>
        </div>
      </section>

      <section className="mt-6 space-y-4 rounded-lg border bg-card p-5">
        <div className="flex items-center gap-2">
          <Cookie className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-medium">Forum session cookies</h2>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          The crawler needs a logged-in torrentbd.net session. In your browser,
          open a forum page, run{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-[0.625rem]">
            document.cookie
          </code>{" "}
          in DevTools and paste the result here. Cookies are base64-encoded,
          stored only in your browser, and sent to the API on every request.
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="tbd-cookies">TBD session cookie</Label>
          <textarea
            id="tbd-cookies"
            rows={4}
            spellCheck={false}
            placeholder="paste document.cookie output here"
            className="w-full resize-y rounded-md border border-input bg-input/20 px-2.5 py-2 font-mono text-xs leading-relaxed text-foreground transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 dark:bg-input/30"
            value={cookiesDraft}
            onChange={(event) => {
              setCookiesDraft(event.target.value)
              setCookiesSaved(false)
            }}
          />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={saveCookies} disabled={!cookiesDirty}>
            {cookiesSaved && !cookiesDirty && <Check />}
            {cookiesSaved && !cookiesDirty ? "Saved" : "Save"}
          </Button>
          {cookiesDirty && (
            <span className="text-xs text-muted-foreground">
              Unsaved changes
            </span>
          )}
        </div>
      </section>
    </main>
  )
}
