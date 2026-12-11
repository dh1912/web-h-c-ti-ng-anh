import {X} from 'lucide-react';
import {useDialogFocus} from '../../hooks/useDialogFocus.js';
export default function Modal({ title, children, onClose, wide = false }) {
  const ref=useDialogFocus(onClose);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section ref={ref} tabIndex={-1} className={`modal-card ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><h2>{title}</h2><button aria-label="Đóng" className="icon-button" onClick={onClose}><X size={19} /></button></header><div className="modal-body">{children}</div></section></div>;
}
