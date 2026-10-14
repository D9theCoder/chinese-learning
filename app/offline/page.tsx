import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
export default function Page() {
  return (
    <Empty className="study-empty">
      <h1>You are offline</h1>
      <p>
        Online source pages need a connection. Your downloaded lessons and local
        practice records are available through the offline study screen.
      </p>
      <Button asChild>
        <a href="/study">Open downloaded study</a>
      </Button>
    </Empty>
  );
}
