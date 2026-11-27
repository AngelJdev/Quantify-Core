import { useEffect, useRef } from "react";
import { Wordmark } from "@/shared/ui/Prototype";

export function SessionTransition({ google, ready, message, providerMark }: {
  google: boolean; ready: boolean; message: string; providerMark: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className={`session-transition ${google ? "with-google" : ""} ${ready ? "is-ready" : ""}`}
    aria-labelledby="session-transition-title" onCancel={event => event.preventDefault()}>
    <div className="session-orbit" aria-hidden="true">
      <div className="session-orbit-ring" />
      {google && <div className="session-provider-mark">{providerMark}</div>}
      <div className="session-quantify-mark"><Wordmark /></div>
    </div>
    <div role="status" aria-live="polite">
      <p className="eyebrow">QUANTIFY CORE</p>
      <h2 id="session-transition-title">{ready ? "Tu espacio está listo" : message}</h2>
      <p>{ready ? "Vamos a tu rutina." : "Un momento, estamos conectando tu cuenta."}</p>
    </div>
    <div className="session-loading-track" aria-hidden="true"><span /></div>
  </dialog>;
}
