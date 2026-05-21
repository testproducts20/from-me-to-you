export interface Example {
  id: string;
  filename: string;
  content: string;
  created_at: string;
}

export interface Generation {
  id: string;
  child_name: string;
  gender: 'בן' | 'בת';
  input_data: GenerationInput;
  generated_text: string;
  created_at: string;
}

export interface GenerationInput {
  childName: string;
  gender: string;
  strengths?: string;
  improvements?: string;
  personality?: string;
  notes?: string;
  lengthPreference?: 'short' | 'medium' | 'long';
}
