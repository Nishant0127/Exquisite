import { BookingFlow } from "@/components/BookingFlow";

export default async function BookPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <BookingFlow token={token} />;
}
