import React, { useState, useEffect, useCallback } from 'react';
import {
  apiRequest,
  getOrCreateSocket,
  setAuthToken,
  type ApiLogItem,
  type DatasetItem,
  type DeploymentItem,
  type ProjectItem,
  type TrainingRunItem,
  type UserProfile,
} from './lib/api';
import type { GraphData, HyperParametersConfig } from '../shared/graphTypes';
import type { TrainingMetricPoint } from '../server/db/schema';
import { AuthScreen } from './components/AuthScreen';
import { TopBar } from './components/TopBar';
import { Sidebar, type NavSection } from './components/Sidebar';
import { DataTab } from './components/DataTab';
import { ModelTab } from './components/ModelTab';
import { HyperParametersTab } from './components/HyperParametersTab';
import { TrainingTab } from './components/TrainingTab';
import { ResultsTab } from './components/ResultsTab';
import { InferenceDeployTab } from './components/InferenceDeployTab';
import {
  ProjectsView,
  DeploymentsView,
  DatasetsView,
  ApiKeysView,
  AnalyticsLogsView,
  EnvironmentsView,
  FileBrowserView,
} from './components/GlobalViews';

type WorkspaceTab = 'data' | 'model' | 'hyperparameters' | 'training' | 'results' | 'inference';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('projects');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('model');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [datasets, setDatasets] = useState<DatasetItem[]>([]);
  const [deployments, setDeployments] = useState<DeploymentItem[]>([]);
  const [liveLogs, setLiveLogs] = useState<ApiLogItem[]>([]);

  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [runs, setRuns] = useState<TrainingRunItem[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [liveMetrics, setLiveMetrics] = useState<{
    runId: string;
    etaSeconds: number;
    currentEpoch: number;
    totalEpochs: number;
    bestEpoch: number;
    elapsedSeconds: number;
    fold: number;
    kFolds: number;
    points: TrainingMetricPoint[];
  } | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    const [projRes, dsRes, depRes, logRes] = await Promise.all([
      apiRequest<{ projects: ProjectItem[] }>('/api/projects'),
      apiRequest<{ datasets: DatasetItem[] }>('/api/datasets'),
      apiRequest<{ deployments: DeploymentItem[] }>('/api/deployments'),
      apiRequest<{ logs: ApiLogItem[] }>('/api/analytics/logs'),
    ]);
    setProjects(projRes.projects);
    setDatasets(dsRes.datasets);
    setDeployments(depRes.deployments);
    setLiveLogs(logRes.logs);
  }, []);

  const loadProjectRuns = useCallback(async (projectId: string) => {
    const res = await apiRequest<{ runs: TrainingRunItem[] }>(
      `/api/projects/${projectId}/training-runs`
    );
    setRuns(res.runs);
    if (res.runs.length > 0) {
      setActiveRunId(res.runs[0].id);
    } else {
      setActiveRunId(null);
    }
  }, []);

  // Initialize data & Socket.IO real-time listeners once authenticated
  useEffect(() => {
    if (!user) return;
    loadWorkspaceData().catch(() => {});

    const socket = getOrCreateSocket();
    if (!socket) return;

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);

    const onDatasetCreated = ({ dataset }: { dataset: DatasetItem }) => {
      setDatasets((prev) => {
        if (prev.some((d) => d.id === dataset.id)) return prev;
        return [{ ...dataset, recordCount: 0 }, ...prev];
      });
    };

    const onRecordsIngested = ({
      datasetId,
      totalCount,
      classes,
    }: {
      datasetId: string;
      totalCount: number;
      classes: string[];
    }) => {
      setDatasets((prev) =>
        prev.map((d) =>
          d.id === datasetId ? { ...d, recordCount: totalCount, classes } : d
        )
      );
    };

    const onApiLog = ({ log }: { log: ApiLogItem }) => {
      setLiveLogs((prev) => [log, ...prev.slice(0, 119)]);
    };

    const onTrainingProgress = (payload: any) => {
      setLiveMetrics({
        runId: payload.runId,
        etaSeconds: payload.etaSeconds,
        currentEpoch: payload.currentEpoch,
        totalEpochs: payload.totalEpochs,
        bestEpoch: payload.bestEpoch,
        elapsedSeconds: payload.elapsedSeconds,
        fold: payload.fold,
        kFolds: payload.kFolds,
        points: payload.metricsHistory,
      });
      setRuns((prev) =>
        prev.map((r) =>
          r.id === payload.runId
            ? {
                ...r,
                status: 'running',
                currentEpoch: payload.currentEpoch,
                bestEpoch: payload.bestEpoch,
                elapsedSeconds: payload.elapsedSeconds,
                metricsHistory: payload.metricsHistory,
              }
            : r
        )
      );
    };

    const onTrainingCompleted = (payload: any) => {
      setRuns((prev) =>
        prev.map((r) =>
          r.id === payload.runId
            ? {
                ...r,
                status: payload.status,
                bestEpoch: payload.bestEpoch,
                bestValAccuracy: payload.bestValAccuracy,
                bestValLoss: payload.bestValLoss,
                elapsedSeconds: payload.elapsedSeconds,
                cvReport: payload.cvReport,
                hasWeights: true,
              }
            : r
        )
      );
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('dataset:created', onDatasetCreated);
    socket.on('dataset:records_ingested', onRecordsIngested);
    socket.on('api:log', onApiLog);
    socket.on('training:progress', onTrainingProgress);
    socket.on('training:completed', onTrainingCompleted);

    if (socket.connected) setSocketConnected(true);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('dataset:created', onDatasetCreated);
      socket.off('dataset:records_ingested', onRecordsIngested);
      socket.off('api:log', onApiLog);
      socket.off('training:progress', onTrainingProgress);
      socket.off('training:completed', onTrainingCompleted);
    };
  }, [user, loadWorkspaceData]);

  // Join project Socket.IO room when activeProject changes
  useEffect(() => {
    const socket = getOrCreateSocket();
    if (!socket || !activeProject) return;
    socket.emit('project:join', activeProject.id);
    return () => {
      socket.emit('project:leave', activeProject.id);
    };
  }, [activeProject?.id]);

  if (!user) {
    return <AuthScreen onAuthenticated={(u) => setUser(u)} />;
  }

  function handleOpenProject(proj: ProjectItem) {
    setActiveProject(proj);
    setActiveSection('workspace');
    setWorkspaceTab('model');
    loadProjectRuns(proj.id).catch(() => {});
  }

  async function handleSaveGraph(nextGraph: GraphData) {
    if (!activeProject) return;
    const res = await apiRequest<{ project: ProjectItem }>(`/api/projects/${activeProject.id}`, {
      method: 'PUT',
      body: JSON.stringify({ graphJson: nextGraph }),
    });
    setActiveProject(res.project);
    setProjects((prev) => prev.map((p) => (p.id === res.project.id ? res.project : p)));
  }

  async function handleSaveHyperparams(hp: HyperParametersConfig) {
    if (!activeProject) return;
    const res = await apiRequest<{ project: ProjectItem }>(`/api/projects/${activeProject.id}`, {
      method: 'PUT',
      body: JSON.stringify({ hyperparams: hp }),
    });
    setActiveProject(res.project);
    setProjects((prev) => prev.map((p) => (p.id === res.project.id ? res.project : p)));
  }

  const isSidebarCollapsed = activeSection === 'workspace';
  const activeDataset =
    activeProject && activeProject.datasetId
      ? datasets.find((d) => d.id === activeProject.datasetId) || null
      : null;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-white text-slate-800">
      <TopBar
        user={user}
        activeProjectName={activeSection === 'workspace' ? activeProject?.name : null}
        socketConnected={socketConnected}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        onNavigateSection={(sec) => setActiveSection(sec as NavSection)}
        onLogout={() => {
          setAuthToken(null);
          setUser(null);
          setActiveProject(null);
        }}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          activeSection={activeSection}
          collapsed={isSidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          hasActiveProject={Boolean(activeProject)}
          onSelectSection={(sec) => setActiveSection(sec)}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {activeSection === 'workspace' && activeProject ? (
            <>
              {/* 6 Project Workspace Tabs matching Screenshots 1, 3, 4, 6, 8 */}
              <div className="h-11 bg-white border-b border-slate-200 grid grid-cols-6 shrink-0 overflow-x-auto">
                {(
                  [
                    { id: 'data', label: 'Data' },
                    { id: 'model', label: 'Model' },
                    { id: 'hyperparameters', label: 'HyperParameters' },
                    { id: 'training', label: 'Training' },
                    { id: 'results', label: 'Results' },
                    { id: 'inference', label: 'Inference/Deploy' },
                  ] as const
                ).map((t) => {
                  const isActive = workspaceTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setWorkspaceTab(t.id)}
                      className={`h-full px-2 text-xs sm:text-[13px] font-medium border-b-2 transition-colors whitespace-nowrap truncate cursor-pointer ${
                        isActive
                          ? 'bg-[#E6F4F1]/75 border-[#139B8F] text-slate-900'
                          : 'bg-white border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {workspaceTab === 'data' && (
                <DataTab
                  project={activeProject}
                  datasets={datasets}
                  onProjectUpdated={(updated) => {
                    setActiveProject(updated);
                    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                  }}
                  onDatasetUpdated={(updatedDs) =>
                    setDatasets((prev) => prev.map((d) => (d.id === updatedDs.id ? updatedDs : d)))
                  }
                  onNavigateApiKeys={() => setActiveSection('api-keys')}
                />
              )}

              {workspaceTab === 'model' && (
                <ModelTab
                  project={activeProject}
                  activeDataset={activeDataset}
                  onSaveGraph={handleSaveGraph}
                />
              )}

              {workspaceTab === 'hyperparameters' && (
                <HyperParametersTab
                  project={activeProject}
                  onSaveHyperparams={handleSaveHyperparams}
                />
              )}

              {workspaceTab === 'training' && (
                <TrainingTab
                  project={activeProject}
                  runs={runs}
                  activeRunId={activeRunId}
                  liveMetrics={liveMetrics}
                  onRunStarted={(newRun) => {
                    setRuns((prev) => [newRun, ...prev]);
                    setActiveRunId(newRun.id);
                  }}
                  onSelectRun={(id) => setActiveRunId(id)}
                />
              )}

              {workspaceTab === 'results' && (
                <ResultsTab project={activeProject} runs={runs} />
              )}

              {workspaceTab === 'inference' && (
                <InferenceDeployTab
                  project={activeProject}
                  datasets={datasets}
                  runs={runs}
                  deployments={deployments}
                  onDeployed={(dep) =>
                    setDeployments((prev) => {
                      const exists = prev.some((d) => d.id === dep.id);
                      return exists
                        ? prev.map((d) => (d.id === dep.id ? dep : d))
                        : [dep, ...prev];
                    })
                  }
                />
              )}
            </>
          ) : activeSection === 'projects' ? (
            <ProjectsView
              projects={projects}
              onOpenProject={handleOpenProject}
              onProjectCreated={(p) => setProjects((prev) => [p, ...prev])}
              onProjectDeleted={(id) => {
                setProjects((prev) => prev.filter((p) => p.id !== id));
                if (activeProject?.id === id) setActiveProject(null);
              }}
            />
          ) : activeSection === 'datasets' ? (
            <DatasetsView
              datasets={datasets}
              onDatasetCreated={(ds) => setDatasets((prev) => [ds, ...prev])}
              onDatasetUpdated={(updatedDs) =>
                setDatasets((prev) => prev.map((d) => (d.id === updatedDs.id ? updatedDs : d)))
              }
              onNavigateApiKeys={() => setActiveSection('api-keys')}
            />
          ) : activeSection === 'deployments' ? (
            <DeploymentsView
              deployments={deployments}
              onToggleDeployment={async (id) => {
                const res = await apiRequest<{ deployment: DeploymentItem }>(
                  `/api/deployments/${id}/toggle`,
                  { method: 'PATCH' }
                );
                setDeployments((prev) =>
                  prev.map((d) => (d.id === id ? res.deployment : d))
                );
              }}
              onDeleteDeployments={async (ids) => {
                await apiRequest('/api/deployments', {
                  method: 'DELETE',
                  body: JSON.stringify({ ids }),
                });
                setDeployments((prev) => prev.filter((d) => !ids.includes(d.id)));
              }}
            />
          ) : activeSection === 'api-keys' ? (
            <ApiKeysView />
          ) : activeSection === 'analytics' ? (
            <AnalyticsLogsView liveLogs={liveLogs} />
          ) : activeSection === 'environments' ? (
            <EnvironmentsView />
          ) : (
            <FileBrowserView projects={projects} datasets={datasets} />
          )}
        </main>
      </div>
    </div>
  );
}
