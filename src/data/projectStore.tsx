import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ASK_PROJECTS, AskProject } from './askStudioData';

const STORAGE_KEY = 'ask_studio_projects_v1';

interface ProjectStoreContextValue {
  projects: AskProject[];
  visibleProjects: AskProject[];
  getProjectByIdOrSlug: (idOrSlug?: string | null) => AskProject | undefined;
  addProject: (project: AskProject) => void;
  updateProject: (id: string, updater: AskProject | ((prev: AskProject) => AskProject)) => void;
  deleteProject: (id: string) => void;
  resetToDefaults: () => void;
  importProjects: (next: AskProject[]) => void;
}

const ProjectStoreContext = createContext<ProjectStoreContextValue>({
  projects: ASK_PROJECTS,
  visibleProjects: ASK_PROJECTS,
  getProjectByIdOrSlug: () => undefined,
  addProject: () => {},
  updateProject: () => {},
  deleteProject: () => {},
  resetToDefaults: () => {},
  importProjects: () => {},
});

export function useProjectStore() {
  return useContext(ProjectStoreContext);
}

function loadInitialProjects(): AskProject[] {
  if (typeof window === 'undefined') return ASK_PROJECTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return ASK_PROJECTS;
    const parsed = JSON.parse(raw) as AskProject[];
    if (!Array.isArray(parsed) || parsed.length === 0) return ASK_PROJECTS;
    return parsed;
  } catch {
    return ASK_PROJECTS;
  }
}

export function ProjectStoreProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<AskProject[]>(loadInitialProjects);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // Ignore quota errors if localStorage is full
    }
  }, [projects]);

  const visibleProjects = useMemo(
    () =>
      projects.filter(
        (p) => p.visibility === 'visible' && p.publicationStatus === 'Published'
      ),
    [projects]
  );

  const getProjectByIdOrSlug = useCallback(
    (idOrSlug?: string | null) => {
      if (!idOrSlug) return undefined;
      const needle = idOrSlug.toLowerCase();
      return projects.find(
        (p) => p.id.toLowerCase() === needle || p.slug.toLowerCase() === needle
      );
    },
    [projects]
  );

  const addProject = useCallback((project: AskProject) => {
    setProjects((prev) => [project, ...prev]);
  }, []);

  const updateProject = useCallback(
    (id: string, updater: AskProject | ((prev: AskProject) => AskProject)) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          return typeof updater === 'function' ? updater(p) : updater;
        })
      );
    },
    []
  );

  const deleteProject = useCallback((id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const resetToDefaults = useCallback(() => {
    setProjects(ASK_PROJECTS);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const importProjects = useCallback((next: AskProject[]) => {
    if (Array.isArray(next) && next.length > 0) {
      setProjects(next);
    }
  }, []);

  return (
    <ProjectStoreContext.Provider
      value={{
        projects,
        visibleProjects,
        getProjectByIdOrSlug,
        addProject,
        updateProject,
        deleteProject,
        resetToDefaults,
        importProjects,
      }}
    >
      {children}
    </ProjectStoreContext.Provider>
  );
}
