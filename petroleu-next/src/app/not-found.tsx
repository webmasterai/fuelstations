import Link from 'next/link'

/**
 * Root App Router 404. Kept as a light server component so Next can build
 * the synthetic `/_not-found` entry (heavy client trees break page-data collection).
 */
export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-20 text-center">
      <p className="text-sm font-medium uppercase tracking-wider text-primary">404</p>
      <h1 className="mt-2 text-3xl font-bold text-foreground sm:text-4xl">Page not found</h1>
      <p className="mt-4 max-w-md text-muted-foreground">
        This URL is not part of the Petroleu website. Return home or explore product and developer
        resources.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Back to home
        </Link>
        <Link
          href="/developers"
          className="inline-flex items-center justify-center rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground"
        >
          Developer resources
        </Link>
      </div>
    </main>
  )
}
