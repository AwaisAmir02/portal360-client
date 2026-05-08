import { AppDetailPage } from "@/components/marketplace/hub/AppDetailPage";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AppDetailRoute({ params }: Props) {
  const { id } = await params;
  return <AppDetailPage id={id} />;
}
