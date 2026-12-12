// Only errors are shown; loading is silent
export function DataStatus({ error }: { loading: boolean; error: string | null }) {
  if (error) {
    return (
      <div role="alert" className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
        Could not load data: {error}
      </div>
    )
  }
  return null
}
