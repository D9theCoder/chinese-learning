import { Button } from "@/components/ui/button";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
export default function Page() {
  return (
    <StudyEmpty>
      <h1>You are offline</h1>
      <p>
        This page needs a connection. Previously loaded Search and Express responses may still be available in
        an open app. Your progress, attempts, and review records stay on this device.
      </p>
      <Button asChild>
        <a href="/">Try the home page</a>
      </Button>
    </StudyEmpty>
  );
}
