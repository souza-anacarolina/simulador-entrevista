import { useRef, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Check,
  Copy,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { QuestionCard } from './components/QuestionCard';
import { QuestionSkeleton } from './components/QuestionSkeleton';
import type {
  EvaluateAnswerResponse,
  ExperienceLevel,
  GenerateQuestionsResponse,
  InterviewFocus,
  InterviewQuestionItem,
} from './types';

const ROLE_SUGGESTIONS = [
  'Analista de Dados',
  'Suporte Técnico / ERP',
  'Desenvolvimento de Software',
  'Atendimento ao Cliente',
  'Analista Financeiro',
];

const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  'Geral',
  'Júnior',
  'Pleno',
  'Sênior',
];

const INTERVIEW_FOCUSES: InterviewFocus[] = [
  'Equilibrado',
  'Técnico',
  'Comportamental',
  'Situacional',
];

export default function App() {
  const [role, setRole] = useState('');
  const [level, setLevel] = useState<ExperienceLevel>('Geral');
  const [focus, setFocus] = useState<InterviewFocus>('Equilibrado');

  const [questions, setQuestions] = useState<InterviewQuestionItem[]>([]);
  const [activeContext, setActiveContext] = useState<{
    role: string;
    level: ExperienceLevel;
    focus: InterviewFocus;
  } | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const roleInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLElement>(null);

  const fetchQuestions = async (excludePrevious: boolean) => {
    const trimmedRole = role.trim();
    if (!trimmedRole) {
      setValidationError(
        'Informe a vaga desejada ou clique em uma das sugestões acima para gerar as perguntas.'
      );
      roleInputRef.current?.focus();
      return;
    }

    setValidationError(null);
    setRequestError(null);
    setIsGenerating(true);

    try {
      const previousQuestions = excludePrevious
        ? questions.map((q) => q.question)
        : [];

      const response = await fetch('/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: trimmedRole,
          level,
          focus,
          previousQuestions,
        }),
      });

      const data = (await response.json()) as
        | GenerateQuestionsResponse
        | { error?: string };

      if (!response.ok || !('questions' in data)) {
        const message =
          'error' in data && data.error
            ? data.error
            : 'Não foi possível gerar as perguntas agora. Tente novamente.';
        setRequestError(message);
        return;
      }

      const timestamp = Date.now();
      const mapped: InterviewQuestionItem[] = data.questions.map(
        (item, index) => ({
          id: `${timestamp}-${index}`,
          question: item.question,
          tip: item.tip,
          answer: '',
          feedback: null,
          isEvaluating: false,
          evaluationError: null,
        })
      );

      setQuestions(mapped);
      setActiveContext({
        role: trimmedRole,
        level,
        focus,
      });
      setCopiedSummary(false);

      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    } catch {
      setRequestError(
        'Ocorreu uma falha de conexão ao gerar as perguntas. Verifique sua rede e tente novamente.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchQuestions(false);
  };

  const handleSelectSuggestion = (suggestion: string) => {
    setRole(suggestion);
    setValidationError(null);
    roleInputRef.current?.focus();
  };

  const handleAnswerChange = (id: string, value: string) => {
    setQuestions((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, answer: value, evaluationError: null }
          : item
      )
    );
  };

  const handleEvaluateAnswer = async (id: string) => {
    const target = questions.find((item) => item.id === id);
    if (!target || !target.answer.trim()) return;

    setQuestions((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, isEvaluating: true, evaluationError: null }
          : item
      )
    );

    try {
      const response = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: activeContext?.role ?? role.trim(),
          level: activeContext?.level ?? level,
          focus: activeContext?.focus ?? focus,
          question: target.question,
          tip: target.tip,
          answer: target.answer.trim(),
        }),
      });

      const data = (await response.json()) as
        | EvaluateAnswerResponse
        | { error?: string };

      if (!response.ok || !('feedback' in data)) {
        const message =
          'error' in data && data.error
            ? data.error
            : 'Não foi possível avaliar sua resposta agora. Tente novamente.';
        setQuestions((prev) =>
          prev.map((item) =>
            item.id === id
              ? { ...item, isEvaluating: false, evaluationError: message }
              : item
          )
        );
        return;
      }

      setQuestions((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                isEvaluating: false,
                feedback: data.feedback,
                evaluationError: null,
              }
            : item
        )
      );
    } catch {
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                isEvaluating: false,
                evaluationError:
                  'Falha de conexão ao avaliar sua resposta. Tente novamente.',
              }
            : item
        )
      );
    }
  };

  const handleCopySummary = async () => {
    if (questions.length === 0 || !activeContext) return;

    const lines = [
      'Treino de Entrevista',
      `Vaga: ${activeContext.role} | Nível: ${activeContext.level} | Foco: ${activeContext.focus}`,
      '',
      ...questions.flatMap((item, index) => [
        `${index + 1}. ${item.question}`,
        `Dica de resposta: ${item.tip}`,
        '',
      ]),
    ];

    const summaryText = lines.join('\n').trim();

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
      } else {
        throw new Error('Clipboard API indisponível');
      }
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = summaryText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedSummary(true);
        window.setTimeout(() => setCopiedSummary(false), 2500);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Minimal single-row top bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="/"
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded"
          >
            Treino de Entrevista
          </a>

          <nav
            aria-label="Navegação principal"
            className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#configurar-treino"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Configurar vaga
            </a>
            <a
              href="#perguntas-geradas"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Perguntas
            </a>
          </nav>

          <div className="shrink-0">
            {questions.length > 0 ? (
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
              >
                {copiedSummary ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Resumo copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Copiar resumo</span>
                  </>
                )}
              </button>
            ) : (
              <a
                href="#configurar-treino"
                className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                Começar treino
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Hero & Setup Section */}
        <section
          id="configurar-treino"
          aria-labelledby="app-title"
          className="mb-10"
        >
          <div className="max-w-2xl mb-7">
            <h1
              id="app-title"
              className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]"
            >
              Treino de Entrevista
            </h1>
            <p className="mt-2.5 text-base sm:text-[1.0625rem] text-slate-600 leading-relaxed">
              Prepare-se para entrevistas com perguntas direcionadas à vaga,
              dicas objetivas e avaliação construtiva das suas respostas.
            </p>
          </div>

          <form
            onSubmit={handleFormSubmit}
            noValidate
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
          >
            {/* Quick role suggestion chips */}
            <div>
              <p className="text-sm font-medium text-slate-700 mb-2.5">
                Sugestões rápidas de vaga
              </p>
              <div
                role="group"
                aria-label="Sugestões rápidas de vaga"
                className="flex flex-wrap gap-2"
              >
                {ROLE_SUGGESTIONS.map((suggestion) => {
                  const isSelected =
                    role.trim().toLowerCase() === suggestion.toLowerCase();
                  return (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handleSelectSuggestion(suggestion)}
                      aria-pressed={isSelected}
                      className={`inline-flex items-center min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50 border-blue-600 text-blue-800'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                      }`}
                    >
                      {suggestion}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Role input */}
            <div>
              <label
                htmlFor="role-input"
                className="block text-sm font-semibold text-slate-900 mb-2"
              >
                Qual é a vaga?
              </label>
              <div className="relative">
                <Briefcase
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={roleInputRef}
                  id="role-input"
                  type="text"
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                    if (validationError && e.target.value.trim()) {
                      setValidationError(null);
                    }
                  }}
                  placeholder="Ex.: Analista de Dados, Suporte Técnico / ERP, Desenvolvimento Front-end..."
                  aria-invalid={Boolean(validationError)}
                  aria-describedby={
                    validationError ? 'role-validation-error' : undefined
                  }
                  className={`w-full min-h-[46px] rounded-lg border bg-white pl-10 pr-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-2 focus:outline-offset-0 ${
                    validationError
                      ? 'border-amber-500 focus:border-amber-600 focus:outline-amber-500/25'
                      : 'border-slate-300 focus:border-blue-600 focus:outline-blue-600/20'
                  }`}
                />
              </div>

              {validationError && (
                <p
                  id="role-validation-error"
                  role="alert"
                  className="mt-2 flex items-center gap-1.5 text-sm text-amber-800"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <span>{validationError}</span>
                </p>
              )}
            </div>

            {/* Optional Level & Focus selectors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <span
                  id="level-group-label"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Nível{' '}
                  <span className="font-normal text-slate-500">(opcional)</span>
                </span>
                <div
                  role="group"
                  aria-labelledby="level-group-label"
                  className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
                >
                  {EXPERIENCE_LEVELS.map((option) => {
                    const active = level === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setLevel(option)}
                        aria-pressed={active}
                        className={`min-h-[40px] px-2.5 py-2 rounded-md text-sm font-medium transition-colors duration-150 whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer ${
                          active
                            ? 'bg-white text-blue-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span
                  id="focus-group-label"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Foco{' '}
                  <span className="font-normal text-slate-500">(opcional)</span>
                </span>
                <div
                  role="group"
                  aria-labelledby="focus-group-label"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
                >
                  {INTERVIEW_FOCUSES.map((option) => {
                    const active = focus === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setFocus(option)}
                        aria-pressed={active}
                        className={`min-h-[40px] px-2 py-2 rounded-md text-sm font-medium transition-colors duration-150 whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer ${
                          active
                            ? 'bg-white text-blue-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Primary action row */}
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-lg text-sm sm:text-base font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-65 disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <Loader2
                      className="w-4 h-4 animate-spin shrink-0"
                      aria-hidden="true"
                    />
                    <span>Gerando perguntas...</span>
                  </>
                ) : (
                  <span>Gerar perguntas</span>
                )}
              </button>

              {questions.length > 0 && !isGenerating && (
                <button
                  type="button"
                  onClick={() => fetchQuestions(true)}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Gerar novas perguntas</span>
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Results Section */}
        <section
          id="perguntas-geradas"
          ref={resultsRef}
          aria-labelledby="results-heading"
          className="scroll-mt-8"
        >
          {requestError && (
            <div
              role="alert"
              className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-red-50 border border-red-200 p-5 text-red-900"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="w-5 h-5 shrink-0 mt-0.5 text-red-600"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-sm">
                    Não foi possível gerar as perguntas
                  </p>
                  <p className="text-sm text-red-800 mt-0.5">{requestError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => fetchQuestions(false)}
                className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium text-red-800 bg-white border border-red-300 hover:bg-red-100/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {isGenerating ? (
            <QuestionSkeleton />
          ) : questions.length > 0 && activeContext ? (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-200">
                <div>
                  <h2
                    id="results-heading"
                    className="text-xl sm:text-2xl font-bold text-slate-900"
                  >
                    Perguntas para prática
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                    <span className="font-medium text-slate-800">
                      {activeContext.role}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Nível {activeContext.level}</span>
                    <span aria-hidden="true">·</span>
                    <span>Foco {activeContext.focus}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {questions.length} perguntas
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
                  >
                    {copiedSummary ? (
                      <>
                        <Check
                          className="w-4 h-4 text-emerald-600 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Resumo copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy
                          className="w-4 h-4 text-slate-600 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Copiar resumo</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => fetchQuestions(true)}
                    className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Gerar novas perguntas</span>
                  </button>
                </div>
              </div>

              <div aria-live="polite" className="sr-only">
                {copiedSummary
                  ? 'Resumo de perguntas e dicas copiado para a área de transferência.'
                  : ''}
              </div>

              <div className="space-y-5">
                {questions.map((item, index) => (
                  <QuestionCard
                    key={item.id}
                    index={index}
                    item={item}
                    onAnswerChange={handleAnswerChange}
                    onEvaluate={handleEvaluateAnswer}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="border-t border-slate-200 pt-8">
              <h2 id="results-heading" className="sr-only">
                Como funciona o treino
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <p className="text-sm font-semibold text-blue-700 tabular-nums mb-1">
                    01. Direcionamento
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Escolha uma sugestão ou digite a vaga desejada para receber
                    cinco perguntas prováveis e alinhadas ao seu momento.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-blue-700 tabular-nums mb-1">
                    02. Prática ativa
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Formule sua resposta antes de abrir a dica de duas frases,
                    treinando clareza e objetividade como na entrevista real.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-blue-700 tabular-nums mb-1">
                    03. Devolutiva direta
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Solicite uma avaliação para descobrir o que funcionou bem na
                    sua explicação e o que pode ficar ainda mais forte.
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>Treino de Entrevista</span>
          <span>
            Pratique respostas com calma, clareza e foco nos exemplos reais da
            sua trajetória.
          </span>
        </div>
      </footer>
    </div>
  );
}
