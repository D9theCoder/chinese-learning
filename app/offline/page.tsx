import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
export default function Page() {
  return (
    <Empty className="study-empty">
      <h1>You are offline</h1>
      <p>
        Reading the textbook and searching need a connection. Your progress,
        attempts, and review records stay on this device.
      </p>
      <Button asChild>
        <a href="/">Try the home page</a>
      </Button>
    </Empty>
  );
}
