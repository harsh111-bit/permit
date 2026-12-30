import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="wrap forbidden">
      <p className="code">404</p>
      <h1>Not found</h1>
      <p>That document may have been deleted, or the demo was reset.</p>
      <Link href="/app">Back to documents</Link>
    </div>
  );
}
