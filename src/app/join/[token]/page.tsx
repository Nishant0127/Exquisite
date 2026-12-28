import { JoinFlow } from "@/components/JoinFlow";

export default async function JoinPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <JoinFlow token={token} />;
}
