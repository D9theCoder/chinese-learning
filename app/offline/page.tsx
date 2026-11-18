import { Button } from "@/components/ui/button";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { T } from "@/components/ui/T";
import { routes } from "@/lib/navigation/routes";
export default function Page() {
  return (
    <StudyEmpty>
      <h1><T>You are offline</T></h1>
      <p>
        <T>This page needs a connection. Previously loaded Search and Express responses may still be available in an open app. Your progress, attempts, and review records stay on this device.</T>
      </p>
      <Button asChild>
        <a href={routes.review}><T>Open review</T></a>
      </Button>
    </StudyEmpty>
  );
}
