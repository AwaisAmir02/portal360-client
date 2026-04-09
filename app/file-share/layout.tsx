import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shared file · Portal360",
  description: "Open a file someone shared with you.",
};

export default function FileShareLayout({ children }: { children: React.ReactNode }) {
  return children;
}
