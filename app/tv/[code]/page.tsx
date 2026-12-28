import { TvApp } from '@/app/party-app';

export default async function Tv({ params }: { params: Promise<{ code: string }> }) {
  return <TvApp code={(await params).code.toUpperCase()} />;
}
