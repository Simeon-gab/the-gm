export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="max-w-md">
        <h1 className="text-4xl font-bold mb-2">The GM</h1>
        <p className="text-lg text-gray-600 mb-8">
          An operating brain for your business.
        </p>
        <p className="text-sm text-gray-500">
          MVP under construction. See{' '}
          <code className="bg-gray-100 px-1 py-0.5 rounded">/api/health</code>{' '}
          for status.
        </p>
      </div>
    </main>
  );
}
