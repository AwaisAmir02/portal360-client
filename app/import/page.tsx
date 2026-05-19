import { redirect } from "next/navigation";

export const metadata = { title: "Data Import" };

/** Legacy route — Data Import lives under Marketplace. */
export default function ImportPage() {
  redirect("/marketplace/import");
}
