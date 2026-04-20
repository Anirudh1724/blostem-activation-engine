import { create } from 'zustand';

export interface WorkflowState {
  workflow_id: string;
  session_id: string;
  company_id: string;
  status: 'idle' | 'running' | 'completed' | 'failed';
  blocker_analysis: Record<string, unknown> | null;
  outreach_message: Record<string, unknown> | null;
  compliance_result: Record<string, unknown> | null;
  timing_recommendation: Record<string, unknown> | null;
  agents_completed: string[];
  agents_failed: string[];
  events: Array<Record<string, unknown>>;
  errors: string[];
}

interface StoreState {
  workflows: Record<string, WorkflowState>;
  activeWorkflowId: string | null;
  
  // Actions
  createWorkflow: (workflowId: string, sessionId: string, companyId: string) => void;
  setWorkflowStatus: (workflowId: string, status: WorkflowState['status']) => void;
  updateWorkflowState: (workflowId: string, updates: Partial<WorkflowState>) => void;
  addEvent: (workflowId: string, event: Record<string, unknown>) => void;
  setActiveWorkflow: (workflowId: string) => void;
  getActiveWorkflow: () => WorkflowState | null;
}

export const useWorkflowStore = create<StoreState>((set, get) => ({
  workflows: {},
  activeWorkflowId: null,
  
  createWorkflow: (workflowId: string, sessionId: string, companyId: string) => {
    set((state) => ({
      workflows: {
        ...state.workflows,
        [workflowId]: {
          workflow_id: workflowId,
          session_id: sessionId,
          company_id: companyId,
          status: 'idle',
          blocker_analysis: null,
          outreach_message: null,
          compliance_result: null,
          timing_recommendation: null,
          agents_completed: [],
          agents_failed: [],
          events: [],
          errors: [],
        },
      },
      activeWorkflowId: workflowId,
    }));
  },
  
  setWorkflowStatus: (workflowId: string, status: WorkflowState['status']) => {
    set((state) => ({
      workflows: {
        ...state.workflows,
        [workflowId]: {
          ...state.workflows[workflowId],
          status,
        },
      },
    }));
  },
  
  updateWorkflowState: (workflowId: string, updates: Partial<WorkflowState>) => {
    set((state) => ({
      workflows: {
        ...state.workflows,
        [workflowId]: {
          ...state.workflows[workflowId],
          ...updates,
        },
      },
    }));
  },
  
  addEvent: (workflowId: string, event: Record<string, unknown>) => {
    set((state) => ({
      workflows: {
        ...state.workflows,
        [workflowId]: {
          ...state.workflows[workflowId],
          events: [...state.workflows[workflowId].events, event],
        },
      },
    }));
  },
  
  setActiveWorkflow: (workflowId: string) => {
    set({ activeWorkflowId: workflowId });
  },
  
  getActiveWorkflow: () => {
    const state = get();
    return state.activeWorkflowId ? state.workflows[state.activeWorkflowId] : null;
  },
}));
