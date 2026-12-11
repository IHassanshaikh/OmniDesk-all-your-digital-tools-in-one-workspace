import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-muted">That tool or page does not exist.</p>
      <Link href="/tools" className="btn-primary mt-5">See all tools</Link>
    </div>
  );
}
