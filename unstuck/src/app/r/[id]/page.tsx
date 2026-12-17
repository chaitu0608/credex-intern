import { Suspense } from "react";
import { Room } from "./room";

async function RoomLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Room id={id} />;
}

export default function Page(props: PageProps<"/r/[id]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <RoomLoader params={props.params} />
    </Suspense>
  );
}
