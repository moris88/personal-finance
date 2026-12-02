import { type ReactNode, useEffect, useId } from 'react';

interface Props {
  titolo: string;
  onChiudi: () => void;
  children: ReactNode;
  larghezza?: 'md' | 'lg';
}

export function Modale({ titolo, onChiudi, children, larghezza = 'md' }: Props) {
  const idTitolo = useId();

  useEffect(() => {
    const gestore = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChiudi();
    };
    window.addEventListener('keydown', gestore);
    return () => window.removeEventListener('keydown', gestore);
  }, [onChiudi]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Chiudi"
        tabIndex={-1}
        className="absolute inset-0 cursor-default bg-slate-900/50"
        onClick={onChiudi}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitolo}
        className={`card relative max-h-[90vh] w-full overflow-y-auto p-6 shadow-xl ${
          larghezza === 'lg' ? 'max-w-2xl' : 'max-w-lg'
        }`}
      >
        <h2 id={idTitolo} className="mb-4 text-lg font-semibold">
          {titolo}
        </h2>
        {children}
      </div>
    </div>
  );
}
