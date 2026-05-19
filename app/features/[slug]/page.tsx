import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketingDetailLayout } from "@/components/marketing/marketing-detail-layout";
import { getAllFeatureSlugs, getFeaturePage } from "@/lib/marketing-site-content";
import { marketingRoutes } from "@/lib/marketing-routes";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return getAllFeatureSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = getFeaturePage(slug);
  if (!page) return { title: "Feature not found" };
  return { title: page.metaTitle, description: page.metaDescription };
}

export default async function FeatureDetailPage({ params }: Props) {
  const { slug } = await params;
  const page = getFeaturePage(slug);
  if (!page) notFound();
  return <MarketingDetailLayout page={page} backHref={marketingRoutes.features.hub} backLabel="All features" />;
}
