import { AnimatedGridBackground } from "@/components/AnimatedGridBackground";
import { Footer } from "@/components/Footer";
import { MainNavigation } from "@/components/MainNavigation";
import { ProjectsShowcase } from "@/components/ProjectsShowcase";
import type { Project } from "@/lib/projects";

export function ProjectsPageContent({ projects }: { projects: Project[] }) {
  return (
    <div className="site-shell relative flex min-h-screen flex-col overflow-x-hidden">
      {/* Decorative only: sits behind the showcase and ignores pointer input. */}
      <AnimatedGridBackground />
      <MainNavigation />
      <ProjectsShowcase projects={projects} />
      {/* Sits after the pinned showcase, so scrolling past the last project
          carries on down to the footer. */}
      <Footer />
    </div>
  );
}
