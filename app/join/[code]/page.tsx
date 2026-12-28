import { PartyApp } from '@/app/party-app';

/** Invite link. Also the address of the lobby itself, so a reload brings you back. */
export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  return <PartyApp code={(await params).code.toUpperCase()} />;
}
