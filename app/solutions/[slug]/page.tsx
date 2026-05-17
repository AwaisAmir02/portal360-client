import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketingDetailLayout } from "@/components/marketing/marketing-detail-layout";
import { getAllSolutionSlugs, getSolutionPage } from "@/lib/marketing-site-content";
import { marketingRoutes } from "@/lib/marketing-routes";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return getAllSolutionSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = getSolutionPage(slug);
  if (!page) return { title: "Solution not found" };
  return { title: page.metaTitle, description: page.metaDescription };
}

export default async function SolutionDetailPage({ params }: Props) {
  const { slug } = await params;
  const page = getSolutionPage(slug);
  if (!page) notFound();
  return <MarketingDetailLayout page={page} backHref={marketingRoutes.solutions.hub} backLabel="All solutions" />;
}
