import { Suspense } from "react";
import { Shop } from "@/components/Shop";
import { SourcesButton } from "@/components/SourcesButton";

export default function Home() {
  return (
    <>
      <a href="#main" className="sr-only z-20 rounded-full bg-ink px-5 py-3 font-semibold text-on-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to Your List</a>
      <header className="bar sticky top-0 z-10 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-[84rem] items-center justify-between px-4 sm:px-6">
          <p translate="no" className="display text-3xl">GoShop</p>
          <SourcesButton />
        </div>
      </header>
      <main id="main" className="mx-auto max-w-[84rem] px-4 pt-3 pb-32 sm:px-6 lg:pt-6 lg:pb-16">
        <Suspense>
          <Shop />
        </Suspense>
      </main>
    </>
  );
}
