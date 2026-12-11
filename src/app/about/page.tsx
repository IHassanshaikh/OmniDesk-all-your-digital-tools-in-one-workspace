import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "About" };

export default function About() {
  return (
    <article className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">About OmniDesk</h1>
      <p>OmniDesk brings everyday digital tasks into one place: converting files, working with PDFs and spreadsheets, reading invoices and drafting text.</p>
      <p>File tools run in your browser using open-source software. AI features use Google Gemini to understand documents, write drafts and plan multi-step tasks. Arithmetic and file conversion are always done by ordinary code, never by the AI.</p>
      <p>It started as a hackathon prototype. Office-to-PDF conversion, PDF editing and accounts are not part of it yet.</p>
      <p><Link href="/tools" className="text-primary underline">See everything it can do</Link></p>
    </article>
  );
}
