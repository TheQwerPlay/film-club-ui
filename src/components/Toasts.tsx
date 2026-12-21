import type { ClubController } from '../hooks/useClub';
import { CloseIcon } from './icons';

export function Toasts({ club }: { club: ClubController }) {
  if (club.toasts.length === 0) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {club.toasts.map((toast) => (
        <article key={toast.id} className={`toast toast--${toast.tone}`} data-testid="toast">
          <span className="toast__beam" />
          <div className="toast__body">
            <p className="toast__title">{toast.title}</p>
            {toast.hint ? <p className="toast__hint">{toast.hint}</p> : null}
            {toast.action ? (
              <button
                type="button"
                className="btn btn--tiny btn--ghost"
                onClick={() => {
                  toast.action?.run();
                  club.dismissToast(toast.id);
                }}
              >
                {toast.action.label}
              </button>
            ) : null}
          </div>
          <button
            type="button"
            className="toast__close"
            aria-label="Закрыть уведомление"
            onClick={() => club.dismissToast(toast.id)}
          >
            <CloseIcon />
          </button>
        </article>
      ))}
    </div>
  );
}