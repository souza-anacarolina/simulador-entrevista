import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Loader2,
  MessageSquare,
  AlertCircle,
} from 'lucide-react';
import type { InterviewQuestionItem } from '../types';

interface QuestionCardProps {
  index: number;
  item: InterviewQuestionItem;
  onAnswerChange: (id: string, value: string) => void;
  onEvaluate: (id: string) => void;
}

export function QuestionCard({
  index,
  item,
  onAnswerChange,
  onEvaluate,
}: QuestionCardProps) {
  const [isTipOpen, setIsTipOpen] = useState(false);
  const [emptyAnswerWarning, setEmptyAnswerWarning] = useState(false);

  const tipRegionId = `tip-region-${item.id}`;
  const answerInputId = `answer-input-${item.id}`;
  const numberLabel = String(index + 1).padStart(2, '0');

  const handleEvaluateClick = () => {
    if (!item.answer.trim()) {
      setEmptyAnswerWarning(true);
      const textarea = document.getElementById(answerInputId);
      textarea?.focus();
      return;
    }
    setEmptyAnswerWarning(false);
    onEvaluate(item.id);
  };

  return (
    <article
      aria-labelledby={`question-title-${item.id}`}
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 transition-colors"
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-blue-50 text-blue-700 font-semibold text-sm tabular-nums shrink-0 mt-0.5"
        >
          {numberLabel}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-500 mb-1.5">
            Pergunta {index + 1} de 5
          </p>
          <h3
            id={`question-title-${item.id}`}
            className="text-lg sm:text-[1.1875rem] font-semibold text-slate-900 leading-snug"
          >
            {item.question}
          </h3>
        </div>
      </div>

      {/* Collapsible answer tip */}
      <div className="mt-5 sm:pl-13">
        <button
          type="button"
          onClick={() => setIsTipOpen((prev) => !prev)}
          aria-expanded={isTipOpen}
          aria-controls={tipRegionId}
          className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium text-blue-700 bg-blue-50/70 hover:bg-blue-100/80 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
        >
          <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {isTipOpen ? 'Ocultar dica de resposta' : 'Ver dica de resposta'}
          </span>
          {isTipOpen ? (
            <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        {isTipOpen && (
          <div
            id={tipRegionId}
            className="mt-3 rounded-lg bg-slate-50 border border-slate-200/90 p-4"
          >
            <p className="text-xs font-semibold text-slate-700 mb-1">
              Dica de resposta
            </p>
            <p className="text-sm sm:text-[0.9375rem] text-slate-700 leading-relaxed">
              {item.tip}
            </p>
          </div>
        )}
      </div>

      {/* Hairline divider before practice area */}
      <hr className="my-6 border-slate-200/80 sm:ml-13" />

      {/* Practice & evaluation block */}
      <div className="sm:pl-13">
        <label
          htmlFor={answerInputId}
          className="block text-sm font-medium text-slate-800 mb-2"
        >
          Como você responderia?
        </label>
        <textarea
          id={answerInputId}
          rows={3}
          value={item.answer}
          onChange={(e) => {
            if (emptyAnswerWarning && e.target.value.trim()) {
              setEmptyAnswerWarning(false);
            }
            onAnswerChange(item.id, e.target.value);
          }}
          placeholder="Escreva um rascunho ou os pontos principais da sua resposta..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm sm:text-[0.9375rem] text-slate-900 placeholder:text-slate-400 leading-relaxed focus:border-blue-600 focus:outline-2 focus:outline-offset-0 focus:outline-blue-600/20 transition-colors"
        />

        {emptyAnswerWarning && (
          <p
            role="alert"
            className="mt-2 flex items-center gap-1.5 text-sm text-amber-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>Escreva sua resposta acima antes de pedir a avaliação.</span>
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleEvaluateClick}
            disabled={item.isEvaluating}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 hover:border-slate-400 disabled:opacity-60 disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
          >
            {item.isEvaluating ? (
              <>
                <Loader2
                  className="w-4 h-4 animate-spin text-blue-600 shrink-0"
                  aria-hidden="true"
                />
                <span>Avaliando resposta...</span>
              </>
            ) : (
              <>
                <MessageSquare
                  className="w-4 h-4 text-blue-600 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {item.feedback
                    ? 'Avaliar resposta novamente'
                    : 'Avaliar minha resposta'}
                </span>
              </>
            )}
          </button>

          {item.answer.length > 0 && (
            <span className="text-xs text-slate-500 tabular-nums">
              {item.answer.trim().length} caracteres
            </span>
          )}
        </div>

        {item.evaluationError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-3.5 text-sm text-red-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <span>{item.evaluationError}</span>
          </div>
        )}

        {item.feedback && (
          <div
            aria-live="polite"
            className="mt-4 rounded-lg bg-blue-50/70 border border-blue-200/80 p-4"
          >
            <p className="text-xs font-semibold text-blue-900 mb-1">
              Avaliação da resposta
            </p>
            <p className="text-sm sm:text-[0.9375rem] text-slate-800 leading-relaxed">
              {item.feedback}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}
