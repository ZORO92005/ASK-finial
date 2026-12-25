import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ASK_PROJECTS, AskProject } from './askStudioData';
import { secureFetch } from '../lib/security';
import { fetchJsonWithStaticFallback } from '../lib/mediaStorage';

const STORAGE_KEY = 'ask_studio_projects_v1';

interface ProjectStoreContextValue {
  projects: AskProject[];
  visibleProjects: AskProject[];
  serverSynced: boolean;
  getProjectByIdOrSlug: (idOrSlug?: string | null) => AskProject | undefined;
  addProject: (project: AskProject) => void;
  updateProject: (id: string, updater: AskProject | ((prev: AskProject) => AskProject)) => void;
  deleteProject: (id: string) => void;
  resetToDefaults: () => void;
  importProjects: (next: AskProject[]) => void;
  syncProjectsToServer: () => Promise<boolean>;
}

const ProjectStoreContext = createContext<ProjectStoreContextValue>({
  projects: ASK_PROJECTS,
  visibleProjects: ASK_PROJECTS,
  serverSynced: false,
  getProjectByIdOrSlug: () => undefined,
  addProject: () => {},
  updateProject: () => {},
  deleteProject: () => {},
  resetToDefaults: () => {},
  importProjects: () => {},
  syncProjectsToServer: async () => false,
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
  const [serverSynced, setServerSynced] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serverAvailableRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetchJsonWithStaticFallback<{ projects?: AskProject[] | null }>('/api/projects', 'projects.json')
      .then(({ data, fromServer }) => {
        serverAvailableRef.current = fromServer;
        if (!cancelled && Array.isArray(data?.projects) && data.projects.length > 0) {
          setProjects(data.projects);
          if (fromServer) setServerSynced(true);
        }
      })
      .catch(() => {
        serverAvailableRef.current = false;
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // Ignore quota errors if localStorage is full
    }
  }, [projects]);

  const scheduleServerSync = useCallback((nextProjects: AskProject[]) => {
    if (!serverAvailableRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      try {
        const res = await secureFetch('/api/projects', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projects: nextProjects }),
        });
        if (res.ok) setServerSynced(true);
      } catch {
        // Offline or unauthenticated
      }
    }, 500);
  }, []);

  const syncProjectsToServer = useCallback(async (): Promise<boolean> => {
    try {
      const res = await secureFetch('/api/projects', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projects }),
      });
      if (res.ok) {
        serverAvailableRef.current = true;
        setServerSynced(true);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [projects]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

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
    setProjects((prev) => {
      const next = [project, ...prev];
      scheduleServerSync(next);
      return next;
    });
  }, [scheduleServerSync]);

  const updateProject = useCallback(
    (id: string, updater: AskProject | ((prev: AskProject) => AskProject)) => {
      setProjects((prev) => {
        const next = prev.map((p) => {
          if (p.id !== id) return p;
          return typeof updater === 'function' ? updater(p) : updater;
        });
        scheduleServerSync(next);
        return next;
      });
    },
    [scheduleServerSync]
  );

  const deleteProject = useCallback((id: string) => {
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      scheduleServerSync(next);
      return next;
    });
  }, [scheduleServerSync]);

  const resetToDefaults = useCallback(() => {
    setProjects(ASK_PROJECTS);
    scheduleServerSync(ASK_PROJECTS);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [scheduleServerSync]);

  const importProjects = useCallback((next: AskProject[]) => {
    if (Array.isArray(next) && next.length > 0) {
      setProjects(next);
      scheduleServerSync(next);
    }
  }, [scheduleServerSync]);

  return (
    <ProjectStoreContext.Provider
      value={{
        projects,
        visibleProjects,
        serverSynced,
        getProjectByIdOrSlug,
        addProject,
        updateProject,
        deleteProject,
        resetToDefaults,
        importProjects,
        syncProjectsToServer,
      }}
    >
      {children}
    </ProjectStoreContext.Provider>
  );
}
