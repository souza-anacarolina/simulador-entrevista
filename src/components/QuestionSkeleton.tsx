export function QuestionSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Gerando cinco perguntas personalizadas"
      className="space-y-4"
    >
      {Array.from({ length: 5 }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7"
        >
          <div className="flex items-start gap-4">
            <div className="w-9 h-9 rounded-lg bg-slate-100 shrink-0" />
            <div className="flex-1 space-y-2.5">
              <div className="h-3.5 w-24 rounded bg-slate-100" />
              <div className="h-5 w-11/12 rounded bg-slate-200/80" />
              <div className="h-5 w-3/4 rounded bg-slate-200/80" />
            </div>
          </div>
          <div className="mt-5 sm:pl-13">
            <div className="h-10 w-44 rounded-lg bg-slate-100" />
          </div>
          <hr className="my-6 border-slate-200/70 sm:ml-13" />
          <div className="sm:pl-13 space-y-3">
            <div className="h-4 w-36 rounded bg-slate-100" />
            <div className="h-20 w-full rounded-lg bg-slate-100" />
            <div className="h-10 w-48 rounded-lg bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
