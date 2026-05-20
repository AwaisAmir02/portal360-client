import { EntityManagerV2Detail } from "@/components/crm/EntityManagerV2Detail";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EntityDetailPage({ params }: Props) {
  const { id } = await params;
  return <EntityManagerV2Detail entityId={id} />;
}
