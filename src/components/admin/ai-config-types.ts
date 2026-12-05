export type TaskConfigItem = {
  id: string;
  task: string;
  model: string;
  fallbackModel: string | null;
  temperature: number;
  maxOutputTokens: number;
  isActive: boolean;
};

export type ByokModelItem = {
  id: string;
  category: 'module_writing' | 'mentor';
  model: string;
  label: string;
  isActive: boolean;
  sortOrder: number;
};
