/** Works without scripts: the form asks for "/?code=…", which the proxy checks. */
export function CodeForm({ wrong = false }: { wrong?: boolean }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center px-4 py-10">
      <div className="rounded-panel bg-panel p-5 shadow-panel sm:p-6">
        <p translate="no" className="display text-3xl">GoShop</p>
        <h1 className="mt-4 text-lg font-semibold">Enter Your Family Code</h1>
        <p className="text-ink-soft">You only need it once on each device.</p>
        <form action="/" className="mt-4">
          <label htmlFor="code" className="font-semibold">Code</label>
          <div className="mt-1.5 flex items-center gap-1 rounded-[26px] border border-control bg-panel p-1 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
            <input
              id="code" name="code" required autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go"
              aria-invalid={wrong} aria-describedby={wrong ? "code-error" : undefined} className="h-11 min-w-0 flex-1 bg-transparent px-4 outline-none"
            />
            <button type="submit" className="press min-h-11 rounded-full bg-ink px-5 font-semibold text-on-ink hover:bg-ink/88">Open</button>
          </div>
          {wrong && <p id="code-error" role="alert" className="mt-1 text-sm font-semibold text-alert">That code isn’t right. Check it and try again.</p>}
        </form>
      </div>
    </main>
  );
}
