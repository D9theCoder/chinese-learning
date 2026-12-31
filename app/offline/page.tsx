import { Button } from "@/components/ui/button";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { T } from "@/components/ui/T";
import { routes } from "@/lib/navigation/routes";
export default function Page() {
  return (
    <StudyEmpty>
      <h1><T>You are offline</T></h1>
      <p>
        <T>This page needs a connection. Search results and Express pages you already loaded may still open. Your progress and review cards stay on this device.</T>
      </p>
      <Button asChild>
        <a href={routes.review}><T>Open review</T></a>
      </Button>
    </StudyEmpty>
  );
}
