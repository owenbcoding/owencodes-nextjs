import { Footer } from "@/components/Footer";
import { MainNavigation } from "@/components/MainNavigation";
import { ProjectsShowcase } from "@/components/ProjectsShowcase";
import type { Project } from "@/lib/projects";

export function ProjectsPageContent({ projects }: { projects: Project[] }) {
  return (
    <div className="site-shell relative flex min-h-screen flex-col overflow-x-hidden">
      <MainNavigation />
      <ProjectsShowcase projects={projects} />
      {/* Sits after the pinned showcase, so scrolling past the last project
          carries on down to the footer. */}
      <Footer />
    </div>
  );
}
