import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

const sections = [
  {
    title: "File tools",
    body: "Image, PDF, spreadsheet, OCR, invoice generator and utility tools run in your browser. Your files and text are not sent to our server.",
  },
  {
    title: "Text recognition",
    body: "The first time you use it, your browser downloads the recognition engine and English language data from the jsDelivr content network. Your images are not sent there.",
  },
  {
    title: "AI features",
    body: "The invoice reader, writing tools and AI Workspace send content to Google's Gemini API through our server, after you agree. We do not store it. Google's terms for the free tier allow Google to use submitted content to improve its products, so do not submit confidential or personal information. Planning a workflow sends your request and the file names, types and sizes, not the file contents.",
  },
  {
    title: "What is stored",
    body: "There are no accounts and no database. If you save invoice details, they are kept in your own browser's storage until you reset them. To limit abuse, the server briefly keeps a count of AI requests per network address in memory.",
  },
];

export default function Privacy() {
  return (
    <article className="max-w-2xl space-y-5">
      <h1 className="text-2xl font-semibold">Privacy</h1>
      {sections.map((section) => (
        <section key={section.title}>
          <h2 className="font-semibold">{section.title}</h2>
          <p className="mt-1 text-muted">{section.body}</p>
        </section>
      ))}
    </article>
  );
}
