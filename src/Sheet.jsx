import { useEffect, useRef } from 'react';
import { Icon } from './Brand';
import { Heading } from './Widgets';
import './sheets.css';

export function Sheet({ icon, title, onClose, wide, children }) {
    const ref = useRef(null);
    useEffect(() => {
        const node = ref.current;
        node.showModal();
        return () => node.close();
    }, []);
    return <dialog aria-label={title} ref={ref} className={wide ? 'sheet wide' : 'sheet'}
        onCancel={event => { event.preventDefault(); onClose(); }}>
        <header>
            <Heading icon={icon}>{title}</Heading>
            <button type="button" className="square" aria-label="Chiudi" onClick={onClose}><Icon name="close" /></button>
        </header>
        <div className="sheet-content">{children}</div>
    </dialog>;
}

export function Search({ label, value, onChange }) {
    return <label className="search-field">
        <Icon name="search" />
        <input type="search" className="input-field" placeholder={label} aria-label={label}
            value={value} autoComplete="off" onChange={event => onChange(event.target.value)} />
    </label>;
}
