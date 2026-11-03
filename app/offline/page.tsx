import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { studyEmptyClass } from "@/components/ui/class-names";
export default function Page() {
  return (
    <Empty className={studyEmptyClass}>
      <h1>You are offline</h1>
      <p>
        This page needs a connection. Previously loaded Search and Express responses may still be available in
        an open app. Your progress, attempts, and review records stay on this device.
      </p>
      <Button asChild>
        <a href="/">Try the home page</a>
      </Button>
    </Empty>
  );
}
