/**
 * API Service
 * Centralized API communication layer for frontend-backend integration
 */

import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';

// API Configuration
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const AI_SERVICE_URL = process.env.REACT_APP_AI_SERVICE_URL || 'http://localhost:8000';

// Request timeout (30 seconds)
const REQUEST_TIMEOUT = 30000;

// Create axios instances
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

const aiServiceClient: AxiosInstance = axios.create({
  baseURL: AI_SERVICE_URL,
  timeout: REQUEST_TIMEOUT * 2, // AI operations may take longer
  headers: {
    'Content-Type': 'application/json',
  },
});

// Types
export interface User {
  _id: string;
  email: string;
  role: 'super_admin' | 'admin' | 'faculty';
  profile: {
    firstName: string;
    lastName: string;
    department?: string;
    university?: string;
    avatar?: string;
    fullName?: string;
  };
  permissions: string[];
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  token: string;
  refreshToken: string;
  user: User;
  expiresIn: number;
}

export interface Question {
  id: string;
  questionText: string;
  questionType: 'mcq' | 'short_answer' | 'long_answer' | 'numerical';
  options?: string[];
  correctAnswer?: string;
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  order: number;
  section?: string;
  bloomLevel?: string;
  estimatedTime?: number;
}

export interface QuestionPaper {
  _id: string;
  title: string;
  subject: string;
  semester: string;
  duration: number;
  totalMarks: number;
  instructions: string[];
  questions: Question[];
  status: 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected';
  createdBy: User;
  createdAt: string;
  updatedAt: string;
}

export interface AIGenerationRequest {
  prompt: string;
  topics?: string[];
  difficulty_distribution?: {
    easy: number;
    medium: number;
    hard: number;
  };
  question_types?: string[];
  count: number;
  subject: string;
  context?: string;
}

export interface APIError {
  message: string;
  statusCode: number;
  errors?: Array<{
    field: string;
    message: string;
  }>;
}

// Token management
let authToken: string | null = localStorage.getItem('authToken');
let refreshToken: string | null = localStorage.getItem('refreshToken');

export const setAuthTokens = (token: string, refresh: string) => {
  authToken = token;
  refreshToken = refresh;
  localStorage.setItem('authToken', token);
  localStorage.setItem('refreshToken', refresh);
};

export const clearAuthTokens = () => {
  authToken = null;
  refreshToken = null;
  localStorage.removeItem('authToken');
  localStorage.removeItem('refreshToken');
};

export const getAuthToken = () => authToken;

// Request interceptors
apiClient.interceptors.request.use(
  (config) => {
    if (authToken) {
      config.headers.Authorization = `Bearer ${authToken}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

aiServiceClient.interceptors.request.use(
  (config) => {
    if (authToken) {
      config.headers.Authorization = `Bearer ${authToken}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptors for token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        if (refreshToken) {
          const response = await axios.post(`${API_BASE_URL}/api/auth/refresh`, {
            refreshToken,
          });

          const { token: newToken } = response.data;
          setAuthTokens(newToken, refreshToken);
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          
          return apiClient(originalRequest);
        }
      } catch (refreshError) {
        clearAuthTokens();
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

// API Service Class
class APIService {
  // Authentication
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    try {
      const response = await apiClient.post('/api/auth/login', credentials);
      const { token, refreshToken: refresh, user } = response.data;
      
      setAuthTokens(token, refresh);
      
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async logout(): Promise<void> {
    try {
      await apiClient.post('/api/auth/logout');
    } catch (error) {
      // Continue with logout even if server request fails
    } finally {
      clearAuthTokens();
    }
  }

  async getCurrentUser(): Promise<User> {
    try {
      const response = await apiClient.get('/api/auth/profile');
      return response.data.user;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async register(userData: any): Promise<User> {
    try {
      const response = await apiClient.post('/api/auth/register', userData);
      return response.data.user;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  // Question Papers
  async getQuestionPapers(filters?: any): Promise<QuestionPaper[]> {
    try {
      const response = await apiClient.get('/api/question-papers', { params: filters });
      return response.data.questionPapers;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async getQuestionPaper(id: string): Promise<QuestionPaper> {
    try {
      const response = await apiClient.get(`/api/question-papers/${id}`);
      return response.data.questionPaper;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async createQuestionPaper(paperData: Partial<QuestionPaper>): Promise<QuestionPaper> {
    try {
      const response = await apiClient.post('/api/question-papers', paperData);
      return response.data.questionPaper;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async updateQuestionPaper(id: string, paperData: Partial<QuestionPaper>): Promise<QuestionPaper> {
    try {
      const response = await apiClient.put(`/api/question-papers/${id}`, paperData);
      return response.data.questionPaper;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async deleteQuestionPaper(id: string): Promise<void> {
    try {
      await apiClient.delete(`/api/question-papers/${id}`);
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async submitQuestionPaper(id: string): Promise<QuestionPaper> {
    try {
      const response = await apiClient.post(`/api/question-papers/${id}/submit`);
      return response.data.questionPaper;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  // Admin operations
  async approveQuestionPaper(id: string, comments?: string): Promise<QuestionPaper> {
    try {
      const response = await apiClient.post(`/api/admin/papers/${id}/approve`, { comments });
      return response.data.questionPaper;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async rejectQuestionPaper(id: string, comments: string): Promise<QuestionPaper> {
    try {
      const response = await apiClient.post(`/api/admin/papers/${id}/reject`, { comments });
      return response.data.questionPaper;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async getPendingPapers(): Promise<QuestionPaper[]> {
    try {
      const response = await apiClient.get('/api/admin/pending-papers');
      return response.data.questionPapers;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  // AI Services
  async generateQuestions(request: AIGenerationRequest): Promise<{
    questions: Question[];
    request_id: string;
    generation_time: number;
    tokens_used: number;
    confidence_scores: number[];
  }> {
    try {
      const response = await aiServiceClient.post('/api/questions/generate', request);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async generateQuestionsFromCurriculum(formData: FormData): Promise<{
    questions: Question[];
    request_id: string;
    generation_time: number;
  }> {
    try {
      const response = await aiServiceClient.post('/api/questions/generate-from-curriculum', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async extractTextFromDocument(file: File): Promise<{
    text: string;
    confidence: number;
    processing_time: number;
  }> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await aiServiceClient.post('/api/ocr/extract-text', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async analyzeCurriculum(text: string, subject: string): Promise<{
    topics: string[];
    learning_objectives: string[];
    difficulty_distribution: { [key: string]: number };
    key_concepts: string[];
  }> {
    try {
      const response = await aiServiceClient.post('/api/nlp/analyze-curriculum', {
        text,
        subject,
        level: 'undergraduate'
      });
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async exportQuestionPaper(
    paperId: string, 
    format: 'pdf' | 'docx' = 'pdf',
    includeAnswerKey: boolean = false
  ): Promise<{ 
    file_url: string; 
    filename: string; 
    download_url: string 
  }> {
    try {
      const response = await apiClient.post(`/api/question-papers/${paperId}/export`, {
        format,
        include_answer_key: includeAnswerKey
      });
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  // File upload
  async uploadFile(file: File, purpose: string): Promise<{ url: string; filename: string }> {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('purpose', purpose);

      const response = await apiClient.post('/api/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  // Analytics
  async getAnalytics(timeRange: string = '30d'): Promise<any> {
    try {
      const response = await apiClient.get('/api/analytics', {
        params: { timeRange }
      });
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async getSystemHealth(): Promise<{
    status: string;
    services: { [key: string]: boolean };
  }> {
    try {
      const [backendHealth, aiHealth] = await Promise.all([
        apiClient.get('/health'),
        aiServiceClient.get('/health')
      ]);

      return {
        status: 'healthy',
        services: {
          backend: backendHealth.data.status === 'OK',
          aiService: aiHealth.data.status === 'healthy',
        }
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        services: {
          backend: false,
          aiService: false,
        }
      };
    }
  }

  // Error handling
  private handleError(error: any): APIError {
    if (error.response) {
      // Server responded with error status
      const { status, data } = error.response;
      return {
        message: data.message || data.detail || 'An error occurred',
        statusCode: status,
        errors: data.errors || []
      };
    } else if (error.request) {
      // Request was made but no response received
      return {
        message: 'Network error - please check your connection',
        statusCode: 0,
      };
    } else {
      // Something else happened
      return {
        message: error.message || 'An unexpected error occurred',
        statusCode: 500,
      };
    }
  }
}

// Create singleton instance
export const apiService = new APIService();

// Export types and utilities
export type { APIError };
export default apiService;