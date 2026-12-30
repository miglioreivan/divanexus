import { useState } from 'react';
import { Icon } from './Brand';
import { Sheet, Search } from './Sheet';
import { dayKey, dateLabel, filterEntries, undated } from './diary';

function Entries({ entries, onEdit, onDelete, saving }) {
    if (!entries.length) return <p className="empty-note">Nessuna attività trovata.</p>;
    return <ul className="record-list">
        {entries.map(item => <li className="record activity" key={item.date + ':' + item.id}>
            <div className="record-summary">
                <div>
                    <strong>{item.partner || 'Partner non indicato'}</strong>
                    <small>{dateLabel(item.date)}</small>
                </div>
                <button className="square" disabled={saving} aria-label="Modifica attività" onClick={() => onEdit(item)}><Icon name="edit" /></button>
                <button className="square danger" disabled={saving} aria-label="Elimina attività" onClick={() => onDelete(item)}><Icon name="trash" /></button>
            </div>
            <span className="pill"><Icon name="admin" />{item.isProtected ? 'Protetto' : 'Non protetto'}</span>
            {item.notes && <p>{item.notes}</p>}
        </li>)}
    </ul>;
}

function FilteredEntries({ entries, ...actions }) {
    const [query, setQuery] = useState('');
    const [mode, setMode] = useState('all');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const filtered = filterEntries(entries, { query, mode, from, to });
    const invalid = mode === 'dated' && from && to && from > to;
    return <div className="history-content">
        <Search label="Cerca partner o note" value={query} onChange={setQuery} />
        <div className="segments" role="group" aria-label="Filtro data">
            {Object.entries({ all: 'Tutte', dated: 'Con data', undated: 'Senza data' }).map(([value, name]) =>
                <button key={value} aria-pressed={mode === value} onClick={() => setMode(value)}>{name}</button>)}
        </div>
        {mode === 'dated' && <div className="time-fields">
            <label>Dal<input className="input-field" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
            <label>Al<input className="input-field" type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
        </div>}
        {invalid && <p role="alert">La data finale deve essere uguale o successiva a quella iniziale.</p>}
        <div className="list-tools">
            <span aria-live="polite">{filtered.length} di {entries.length} attività</span>
        </div>
        {!invalid && <Entries entries={filtered} {...actions} />}
    </div>;
}

export function History({ onClose, ...props }) {
    return <Sheet title="Storico attività" icon="clock" onClose={onClose}>
        <FilteredEntries {...props} />
    </Sheet>;
}

export function Partners({ partners, onClose, ...actions }) {
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(null);
    const matches = partners.filter(p => p.key.includes(query.trim().toLowerCase()));
    const current = matches.find(p => p.key === selected);
    return <Sheet title="Partner e rapporti" icon="profile" onClose={onClose} wide>
        <div className={'partners' + (current ? ' has-detail' : '')}>
            <div className="partner-list">
                <Search label="Cerca partner" value={query} onChange={setQuery} />
                <p className="counter">{matches.length} partner</p>
                {!matches.length && <p className="empty-note">Nessun partner trovato.</p>}
                {matches.map(p => <button key={p.key} className="person" onClick={() => setSelected(p.key)} aria-pressed={p === current}>
                    <span>{p.name.slice(0, 1).toUpperCase()}</span>
                    <strong>{p.name}</strong><small>{p.entries.length}</small>
                </button>)}
            </div>
            <div className="partner-detail">
                {current ? <>
                    <button className="inline-action return" onClick={() => setSelected(null)}><Icon name="back" />Tutti i partner</button>
                    <h3>{current.name}</h3>
                    <FilteredEntries key={current.key} entries={current.entries} {...actions} />
                </> : <div className="empty-note"><Icon name="lovetracker" />Seleziona un partner per vedere i rapporti.</div>}
            </div>
        </div>
    </Sheet>;
}

export function EntrySheet({ initialDate, editing, entries, onClose, onSave, ...actions }) {
    const [noDate, setNoDate] = useState(initialDate === undated);
    const [date, setDate] = useState(noDate ? dayKey(new Date()) : initialDate);
    const [partner, setPartner] = useState(editing?.partner ?? '');
    const selectedDate = noDate ? undated : date;
    const sameDay = editing ? [] : entries.filter(item => item.date === selectedDate);

    function submit(event) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        onSave(selectedDate, {
            id: editing?.id ?? crypto.randomUUID(),
            partner: partner.trim(), notes: fields.get('notes').trim(), isProtected: fields.get('protection') === 'yes'
        });
    }
    return <Sheet title={editing ? 'Modifica attività' : 'Nuova attività'} icon="lovetracker" onClose={onClose}>
        <form className="sheet-form activity-form" onSubmit={submit}>
            <label>Partner
                <span className="partner-field">
                    <Icon name="profile" />
                    <input className="input-field" autoComplete="off" placeholder="Nome del partner" required
                        value={partner} onChange={e => setPartner(e.target.value)} />
                </span>
            </label>
            <div>
                <div className="date-heading">
                    <label htmlFor="activity-date">Data</label>
                    <label className="date-switch">Senza data
                        <input type="checkbox" role="switch" checked={noDate} onChange={e => setNoDate(e.target.checked)} />
                    </label>
                </div>
                <input id="activity-date" className="input-field" type="date" disabled={noDate}
                    required={!noDate} value={noDate ? '' : date} onChange={e => setDate(e.target.value)} />
            </div>
            <fieldset>
                <legend>Tipo di rapporto</legend>
                <div className="protection-options">
                    <label>
                        <input type="radio" name="protection" value="yes" defaultChecked={!!editing?.isProtected} />
                        <Icon name="admin" />Protetto
                    </label>
                    <label>
                        <input type="radio" name="protection" value="no" defaultChecked={!editing?.isProtected} />
                        <Icon name="shieldOff" />Non protetto
                    </label>
                </div>
            </fieldset>
            <label>Note <span className="optional">Facoltative</span>
                <textarea name="notes" rows="2" className="input-field" defaultValue={editing?.notes} placeholder="Aggiungi una nota…" />
            </label>
            <footer>
                <button type="button" className="btn-secondary" onClick={onClose}>Annulla</button>
                <button className="btn-primary" disabled={actions.saving || !partner.trim()}>Salva attività</button>
            </footer>
        </form>
        {sameDay.length > 0 && <details className="day-records" key={selectedDate}>
            <summary><Icon name="calendar" />{dateLabel(selectedDate)} · {sameDay.length} attività<Icon name="down" /></summary>
            <Entries entries={sameDay} {...actions} />
        </details>}
    </Sheet>;
}
