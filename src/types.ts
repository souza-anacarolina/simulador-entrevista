export type ExperienceLevel = 'Geral' | 'Júnior' | 'Pleno' | 'Sênior';

export type InterviewFocus =
  | 'Equilibrado'
  | 'Técnico'
  | 'Comportamental'
  | 'Situacional';

export interface InterviewQuestionItem {
  id: string;
  question: string;
  tip: string;
  answer: string;
  feedback: string | null;
  isEvaluating: boolean;
  evaluationError: string | null;
}

export interface GenerateQuestionsResponse {
  questions: Array<{
    question: string;
    tip: string;
  }>;
}

export interface EvaluateAnswerResponse {
  feedback: string;
}
