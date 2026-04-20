import axios, { AxiosInstance } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export interface CompanyData {
  name: string;
  industry: string;
  funding_stage: string;
  days_since_signature: number;
  primary_contact_name?: string;
  jurisdiction: string;
  regulatory_context: string;
  timezone: string;
  execution_mode?: 'auto' | 'schedule';
  scheduled_time?: string;
}

interface ActivationResponse {
  session_id: string;
  workflow_id: string;
  result: Record<string, unknown>;
  status: string;
}

interface WorkflowStatusResponse {
  session_id: string;
  workflow_id: string;
  state: Record<string, unknown>;
  agents_completed: string[];
  agents_failed: string[];
  events: Array<Record<string, unknown>>;
  last_updated: string;
}

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async healthCheck(): Promise<Record<string, unknown>> {
    const response = await this.client.get('/health');
    return response.data;
  }

  async activateCompany(companyId: string, companyData: CompanyData): Promise<ActivationResponse> {
    const response = await this.client.post(`/api/activate/${companyId}`, companyData);
    return response.data;
  }

  async getWorkflowStatus(workflowId: string, sessionId: string): Promise<WorkflowStatusResponse> {
    const response = await this.client.get(`/api/workflow/${workflowId}/session/${sessionId}`);
    return response.data;
  }

  setAuthToken(token: string) {
    this.client.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  clearAuthToken() {
    delete this.client.defaults.headers.common['Authorization'];
  }
}

export const apiClient = new ApiClient();
