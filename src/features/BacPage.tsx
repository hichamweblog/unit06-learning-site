import { useEffect, useState } from 'react';
import { useUnit } from '../context/useUnit';
import { PageHeading } from '../components/PageHeading';
import { useProgress } from '../context/useProgress';

type EvaluationState = 'mastered' | 'partial' | 'review';

function getSavedEvaluations(slug: string): Record<string, EvaluationState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`${slug}_bac_evaluations`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getSavedAttempts(slug: string): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`${slug}_bac_attempts`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function BacPage({ embedded }: { embedded?: boolean } = {}) {
  const unit = useUnit();
  const practice = unit.practice;
  const { markSectionComplete } = useProgress();
  const [evaluations, setEvaluations] = useState<Record<string, EvaluationState>>(() => getSavedEvaluations(unit.slug));
  const [attempts, setAttempts] = useState<Record<string, string>>(() => getSavedAttempts(unit.slug));
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<'all' | 'mastered' | 'review' | 'pending'>('all');

  const totalQuestions = practice.length;
  const currentEvaluations = practice.map(({ id }) => evaluations[id]).filter(Boolean);
  const evaluatedCount = currentEvaluations.length;
  const masteredCount = currentEvaluations.filter((s) => s === 'mastered').length;
  const partialCount = currentEvaluations.filter((s) => s === 'partial').length;
  const reviewCount = currentEvaluations.filter((s) => s === 'review').length;

  useEffect(() => {
    try {
      localStorage.setItem(`${unit.slug}_bac_evaluations`, JSON.stringify(evaluations));
    } catch {
      // storage unavailable
    }
    if (evaluatedCount >= 3) {
      markSectionComplete(`${unit.slug}:activity:bac-practice`);
    }
  }, [evaluations, evaluatedCount, markSectionComplete, unit.slug]);

  useEffect(() => {
    try {
      localStorage.setItem(`${unit.slug}_bac_attempts`, JSON.stringify(attempts));
    } catch {
      // storage unavailable
    }
  }, [attempts, unit.slug]);

  function handleEvaluate(id: string, state: EvaluationState) {
    setEvaluations((prev) => ({ ...prev, [id]: state }));
  }

  function handleAttemptChange(id: string, text: string) {
    setAttempts((prev) => ({ ...prev, [id]: text }));
  }

  function toggleReveal(id: string) {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function resetEvaluations() {
    if (window.confirm('هل تريد إعادة تعيين تقييماتك لتدريبات البكالوريا؟')) {
      setEvaluations({});
      try {
        localStorage.removeItem(`${unit.slug}_bac_evaluations`);
      } catch {
        // ignore
      }
    }
  }

  const filteredQuestions = practice.filter((q) => {
    if (filter === 'mastered') return evaluations[q.id] === 'mastered';
    if (filter === 'review') return evaluations[q.id] === 'review' || evaluations[q.id] === 'partial';
    if (filter === 'pending') return !evaluations[q.id];
    return true;
  });

  return (
    <div className={`bac-page${embedded ? ' bac-page--embedded' : ' page-wrap inner-page'}`}>
      {!embedded && (
        <PageHeading
          eyebrow="التحضير للبكالوريا"
          title="تدريبات وتطبيقات البكالوريا"
          description="تدرّب على أسئلة الامتحان: دوّن محاولتك أولاً، ثم قارنها مع الإجابة النموذجية وقَيّم مستواك."
          action={
            <button className="button button--outline print-button" type="button" onClick={() => window.print()}>
              طباعة الصفحة <span aria-hidden="true">⎙</span>
            </button>
          }
        />
      )}

      {/* Interactive Progress Dashboard */}
      <section className="bac-dashboard" aria-label="ملخص إنجاز تدريبات البكالوريا">
        <div className="bac-dashboard__stats">
          <div className="bac-stat">
            <span className="bac-stat__num"><bdi>{evaluatedCount}</bdi> / <bdi>{totalQuestions}</bdi></span>
            <span className="bac-stat__label">تم تقييمها</span>
          </div>
          <div className="bac-stat bac-stat--mastered">
            <span className="bac-stat__num"><bdi>{masteredCount}</bdi></span>
            <span className="bac-stat__label">إجابة تامة</span>
          </div>
          <div className="bac-stat bac-stat--partial">
            <span className="bac-stat__num"><bdi>{partialCount}</bdi></span>
            <span className="bac-stat__label">إجابة جزئية</span>
          </div>
          <div className="bac-stat bac-stat--review">
            <span className="bac-stat__num"><bdi>{reviewCount}</bdi></span>
            <span className="bac-stat__label">تحتاج مراجعة</span>
          </div>
        </div>

        <div className="bac-dashboard__filters" role="group" aria-label="تصفية التدريبات">
          <button
            type="button"
            className={`bac-filter-btn ${filter === 'all' ? 'bac-filter-btn--active' : ''}`}
            onClick={() => setFilter('all')}
          >
            الكل ({totalQuestions})
          </button>
          <button
            type="button"
            className={`bac-filter-btn ${filter === 'mastered' ? 'bac-filter-btn--active' : ''}`}
            onClick={() => setFilter('mastered')}
          >
            المتقنة ({masteredCount})
          </button>
          <button
            type="button"
            className={`bac-filter-btn ${filter === 'review' ? 'bac-filter-btn--active' : ''}`}
            onClick={() => setFilter('review')}
          >
            للمراجعة ({partialCount + reviewCount})
          </button>
          <button
            type="button"
            className={`bac-filter-btn ${filter === 'pending' ? 'bac-filter-btn--active' : ''}`}
            onClick={() => setFilter('pending')}
          >
            غير المقيّمة ({totalQuestions - evaluatedCount})
          </button>
          {evaluatedCount > 0 && (
            <button
              type="button"
              className="bac-filter-btn bac-filter-btn--reset"
              onClick={resetEvaluations}
              title="إعادة تعيين تقييماتي"
            >
              إعادة البدء
            </button>
          )}
        </div>
      </section>

      {/* Practice Cards List */}
      <section className="practice-list" aria-label="أسئلة وتطبيقات الوحدة">
        {filteredQuestions.length === 0 ? (
          <div className="practice-empty-state">
            <p>لا توجد تدريبات تطابق هذا التصنيف حالياً.</p>
            <button className="button button--small button--outline" type="button" onClick={() => setFilter('all')}>
              عرض كل التدريبات
            </button>
          </div>
        ) : (
          filteredQuestions.map((question) => {
            const originalIndex = practice.findIndex((q) => q.id === question.id);
            const evaluation = evaluations[question.id];
            const isRevealed = Boolean(revealedIds[question.id]);
            const currentAttempt = attempts[question.id] || '';

            return (
              <article
                className={`practice-card ${evaluation ? `practice-card--${evaluation}` : ''}`}
                key={question.id}
                id={`practice-${question.id}`}
              >
                <header className="practice-card__header">
                  <div className="practice-card__meta">
                    <span className="practice-card__number"><bdi>{String(originalIndex + 1).padStart(2, '0')}</bdi></span>
                    <h3 className="practice-card__title">تطبيق {originalIndex + 1}</h3>
                  </div>
                  {evaluation && (
                    <span className={`practice-status-badge practice-status-badge--${evaluation}`}>
                      {evaluation === 'mastered' ? '✓ أتقنت الإجابة' : evaluation === 'partial' ? '◐ إجابة جزئية' : '↺ للمراجعة'}
                    </span>
                  )}
                </header>

                <div className="practice-card__body">
                  {question.passage && (
                    <blockquote className="practice-passage">
                      <span className="practice-passage__tag">النص الشرعي</span>
                      <p className="source-text">{question.passage}</p>
                    </blockquote>
                  )}

                  <p className="eyebrow">{question.topic}</p>
                  <p className="practice-prompt source-text">{question.prompt}</p>

                  {/* Student Scratchpad / Draft Area */}
                  <div className="practice-scratchpad">
                    <label htmlFor={`draft-${question.id}`} className="practice-scratchpad__label">
                      <span>مسودة المحاولة الشخصية</span>
                      <small>(اكتب أفكارك أو كلماتك المفتاحية قبل كشف الحل)</small>
                    </label>
                    <textarea
                      id={`draft-${question.id}`}
                      className="practice-scratchpad__input"
                      placeholder="اكتب عناصر إجابتك هنا..."
                      rows={2}
                      value={currentAttempt}
                      onChange={(e) => handleAttemptChange(question.id, e.target.value)}
                    />
                  </div>

                  {/* Interactive Action Controls */}
                  <div className="practice-actions">
                    <button
                      type="button"
                      className="button button--small button--navy"
                      onClick={() => toggleReveal(question.id)}
                      aria-expanded={isRevealed}
                    >
                      {isRevealed ? 'إخفاء الإجابة' : 'عرض الإجابة النموذجية ←'}
                    </button>
                  </div>

                  {/* Model Answer & Self-Grading */}
                  {isRevealed && (
                    <div className="practice-model-answer">
                      <h4 className="practice-model-answer__title">عناصر الإجابة النموذجية:</h4>
                      <ol className="practice-model-answer__list">
                        {question.modelAnswer.map((point) => (
                          <li className="source-text" key={point}>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ol>

                      <div className="practice-self-evaluation">
                        <p className="practice-self-evaluation__title">قيّم إجابتك بناءً على المقارنة أعلاه:</p>
                        <div className="practice-self-evaluation__btns">
                          <button
                            type="button"
                            className={`eval-btn eval-btn--mastered ${evaluation === 'mastered' ? 'eval-btn--active' : ''}`}
                            onClick={() => handleEvaluate(question.id, 'mastered')}
                          >
                            ✓ أصبت الإجابة كاملة
                          </button>
                          <button
                            type="button"
                            className={`eval-btn eval-btn--partial ${evaluation === 'partial' ? 'eval-btn--active' : ''}`}
                            onClick={() => handleEvaluate(question.id, 'partial')}
                          >
                            ◐ أصبت جزئياً
                          </button>
                          <button
                            type="button"
                            className={`eval-btn eval-btn--review ${evaluation === 'review' ? 'eval-btn--active' : ''}`}
                            onClick={() => handleEvaluate(question.id, 'review')}
                          >
                            ↺ أحتاج للمراجعة
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
