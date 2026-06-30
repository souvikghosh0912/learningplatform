export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  type?: 'text' | 'mcq' | 'visualization' | 'code' | 'search-result';
  metadata?: {
    options?: string[];
    correctAnswer?: number;
    visualizationData?: any;
    codeLanguage?: string;
    searchQuery?: string;
    sources?: string[];
  };
  timestamp: number;
}

export interface ChatResponse {
  message: string;
  type: 'text' | 'mcq' | 'visualization' | 'code' | 'search-result';
  metadata?: any;
}

export interface VisualizationBlock {
  type: 'chart' | 'diagram' | 'timeline' | 'mindmap' | 'table' | 'card' | 'flow';
  title?: string;
  data: any;
  config?: any;
}

export type MessageKind = "text" | "mcq" | "visualization" | "code";

export interface Source {
  title: string;
  url: string;
}

/** The shape the chat UI works with on the client. */
export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  /** Markdown prose (with any viz/code block already extracted out). */
  content: string;
  kind: MessageKind;
  viz?: VisualizationBlock;
  code?: { language: string; code: string };
  mcq?: { question: string; options: string[] };
  sources?: Source[];
  attachment?: { name: string; type: string };
  pending?: boolean;
}

export interface SummarizationResult {
  title: string;
  summary: string;
  keyPoints: string[];
  sections: {
    heading: string;
    content: string;
  }[];
  metadata?: {
    wordCount: number;
    readingTime: number;
  };
}
