export default function Loading() {
  return (
    <main className="min-h-screen bg-panel px-5 py-8 text-ink sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="h-10 w-72 animate-pulse rounded bg-white" />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-36 animate-pulse rounded-lg bg-white shadow-soft" />
          ))}
        </div>
        <div className="mt-8 h-96 animate-pulse rounded-lg bg-white shadow-soft" />
      </div>
    </main>
  );
}
