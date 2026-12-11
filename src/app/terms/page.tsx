import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms" };

const terms = [
  "OmniDesk is a prototype, provided as it is, without any warranty.",
  "Check every output before you rely on it, especially converted documents, recognised text and AI results.",
  "Only process files you have the right to use.",
  "Do not use the service to break the law or to try to overload or get around its limits.",
  "AI features have a limited free quota and may be unavailable at times.",
  "Keep your own copies of important files. OmniDesk does not store them.",
];

export default function Terms() {
  return (
    <article className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Terms of use</h1>
      <ul className="list-disc space-y-2 pl-5 text-muted">
        {terms.map((term) => (
          <li key={term}>{term}</li>
        ))}
      </ul>
    </article>
  );
}
