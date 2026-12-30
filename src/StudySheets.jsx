import { useState } from 'react';
import { Icon } from './Brand';
import { Sheet, Search } from './Sheet';

export function Catalog({ subjects, onClose, onSave, onDelete, saving }) {
    const [query, setQuery] = useState('');
    const [draft, setDraft] = useState(null);
    const list = subjects.filter(s => [s.name, s.prof, s.cfu].some(value =>
        String(value ?? '').toLowerCase().includes(query.trim().toLowerCase())))
        .sort((a, b) => a.name.localeCompare(b.name, 'it'));

    async function submit(event) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const subject = { ...draft, name: fields.get('name').trim(), prof: fields.get('prof').trim(), cfu: Number(fields.get('cfu')) };
        if (await onSave(subject)) {
            setDraft(null);
            setQuery('');
        }
    }

    return <Sheet title="Catalogo materie" icon="book" onClose={onClose}>
        {draft ? <form className="sheet-form" onSubmit={submit}>
            <h3>{draft.id == null ? 'Nuova materia' : 'Modifica materia'}</h3>
            <label>Materia<input name="name" className="input-field" required pattern=".*\\S.*"
                defaultValue={draft.name} placeholder="Es. Programmazione mobile" /></label>
            <div className="course-fields">
                <label>Docente · facoltativo<input name="prof" className="input-field" defaultValue={draft.prof} /></label>
                <label>CFU<input name="cfu" type="number" min="1" max="60" required className="input-field" defaultValue={draft.cfu} /></label>
            </div>
            <footer>
                <button type="button" className="btn-secondary" onClick={() => setDraft(null)}>Annulla</button>
                <button disabled={saving} className="btn-primary">{draft.id == null ? 'Aggiungi' : 'Salva modifiche'}</button>
            </footer>
        </form> : <>
            <Search label="Cerca materia, docente o CFU" value={query} onChange={setQuery} />
            <div className="list-tools">
                <span aria-live="polite">{list.length} {list.length === 1 ? 'materia' : 'materie'}</span>
                <button className="btn-primary" onClick={() => setDraft({})}><Icon name="plus" />Nuova materia</button>
            </div>
            <ul className="record-list">
                {list.map(s => <li key={s.id} className="record course">
                    <div><strong>{s.name}</strong><small>{s.prof || 'Docente non indicato'}</small><span className="pill">{s.cfu} CFU</span></div>
                    <button className="square" aria-label={'Modifica ' + s.name} onClick={() => setDraft(s)}><Icon name="edit" /></button>
                    <button className="square danger" aria-label={'Elimina ' + s.name} disabled={saving} onClick={() => onDelete(s.id)}><Icon name="trash" /></button>
                </li>)}
            </ul>
            {!list.length && <p className="empty-note">{query ? 'Nessuna materia trovata.' : 'Aggiungi la prima materia al catalogo.'}</p>}
        </>}
    </Sheet>;
}

export function Lesson({ subjects, onCatalog, onClose, onSave, saving }) {
    const [day, setDay] = useState(1);
    const [start, setStart] = useState('');
    const [end, setEnd] = useState('');
    const invalid = start && end && end <= start;
    function submit(event) {
        event.preventDefault();
        if (invalid) return;
        const fields = new FormData(event.currentTarget);
        onSave({ day, time: end ? start + ' - ' + end : start, room: fields.get('room').trim(), subjectId: Number(fields.get('subject')) });
    }
    return <Sheet title="Aggiungi lezione" icon="calendar" onClose={onClose}>
        <form className="sheet-form" onSubmit={submit}>
            <div>
                <label>Materia
                    <select className="input-field" name="subject" required defaultValue="">
                        <option value="">{subjects.length ? 'Scegli una materia' : 'Nessuna materia disponibile'}</option>
                        {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                </label>
                <button type="button" className="inline-action" onClick={onCatalog}>Apri catalogo materie</button>
            </div>
            <fieldset>
                <legend>Giorno della settimana</legend>
                <div className="segments">
                    {['Lun', 'Mar', 'Mer', 'Gio', 'Ven'].map((name, i) =>
                        <button key={name} type="button" aria-pressed={day === i + 1} onClick={() => setDay(i + 1)}>{name}</button>)}
                </div>
            </fieldset>
            <div className="time-fields">
                <label>Inizio<input type="time" required className="input-field" value={start} onChange={e => setStart(e.target.value)} /></label>
                <label>Fine · facoltativa<input type="time" className="input-field" value={end} onChange={e => setEnd(e.target.value)} /></label>
            </div>
            {invalid && <p role="alert">La fine deve essere successiva all’inizio.</p>}
            <label>Aula · facoltativa<input className="input-field" name="room" placeholder="Es. 160/5" /></label>
            <footer>
                <button type="button" className="btn-secondary" onClick={onClose}>Annulla</button>
                <button className="btn-primary" disabled={saving || !!invalid || !subjects.length}>Salva lezione</button>
            </footer>
        </form>
    </Sheet>;
}

export function StudyEntry({ type, subjects, onCatalog, onSave, saving, onClose }) {
    const exam = type === 'exams';
    const [selected, setSelected] = useState(exam ? '' : 'custom');
    const [title, setTitle] = useState('');
    const subject = subjects.find(item => String(item.id) === selected);
    const custom = selected === 'custom';
    const valid = custom ? !!title.trim() : !!subject;

    function submit(event) {
        event.preventDefault();
        if (!valid || saving) return;
        const fields = new FormData(event.currentTarget);
        const date = fields.get('date');
        if (!exam) return onSave({ date, title: custom ? title.trim() : subject.name });
        const grade = Number(fields.get('grade'));
        onSave({ date, subjectId: subject.id, cfu: Number(fields.get('cfu')),
            grade: Math.min(grade, 30), laude: grade === 31 });
    }

    return <Sheet icon={exam ? 'book' : 'clock'} title={exam ? 'Aggiungi esame' : 'Aggiungi scadenza'} onClose={onClose}>
        <form className="sheet-form" onSubmit={submit}>
            <div>
                <label>Materia
                    <select className="input-field" required value={subject || custom ? selected : ''} onChange={e => setSelected(e.target.value)}>
                        <option value="">Scegli una materia</option>
                        {!exam && <option value="custom">Altro / Personale</option>}
                        {subjects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                </label>
                <button type="button" className="inline-action" onClick={onCatalog}>Apri catalogo materie</button>
            </div>
            {custom && <label>Titolo<input className="input-field" required placeholder="Es. Pagamento tasse"
                value={title} onChange={e => setTitle(e.target.value)} /></label>}
            <label>{exam ? 'Data esame' : 'Data scadenza'}<input type="date" name="date" required className="input-field" /></label>
            {exam && <div className="time-fields">
                <label>CFU<input key={selected} type="number" name="cfu" defaultValue={subject?.cfu ?? ''}
                    min="1" max="18" required className="input-field" /></label>
                <label>Voto<select name="grade" className="input-field" required defaultValue="">
                    <option value="">Scegli voto</option>
                    {Array.from({ length: 13 }, (_, i) => <option key={i}>{18 + i}</option>)}
                    <option value="31">30 e lode</option>
                </select></label>
            </div>}
            <footer>
                <button type="button" className="btn-secondary" onClick={onClose}>Annulla</button>
                <button className="btn-primary" disabled={saving || !valid}>{exam ? 'Salva esame' : 'Salva scadenza'}</button>
            </footer>
        </form>
    </Sheet>;
}
