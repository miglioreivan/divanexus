import { useState } from 'react';
import { palette, tint, colorIndex, minutes, clock } from './timetable.js';
import { Icon } from './Brand';
import { Sheet, Search } from './Sheet';

export function Catalog({ subjects, exams, onClose, onSave, onDelete, saving }) {
    const [query, setQuery] = useState('');
    const [draft, setDraft] = useState(null);
    const [status, setStatus] = useState('Tutte');
    const [open, setOpen] = useState(null);
    const passed = new Set(exams.map(exam => exam.subjectId));
    const state = s => passed.has(s.id) ? 'Superata' : 'Da sostenere';
    const list = subjects.filter(s => status === 'Tutte' || state(s) === status).filter(s => [s.name, s.prof, s.cfu].some(value =>
        String(value ?? '').toLowerCase().includes(query.trim().toLowerCase())))
        .sort((a, b) => a.name.localeCompare(b.name, 'it'));

    async function submit(event) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const subject = { ...draft, name: fields.get('name').trim(), prof: fields.get('prof').trim(), cfu: Number(fields.get('cfu')) };
        if (fields.get('average') === 'auto') delete subject.includeInAverage;
        else subject.includeInAverage = fields.get('average') === 'yes';
        if (await onSave(subject)) {
            setDraft(null);
            setQuery('');
            setStatus('Tutte');
        }
    }

    return <Sheet title="Catalogo materie" icon="book" wide={!draft} onClose={onClose}>
        {draft ? <form className="sheet-form" onSubmit={submit}>
            <h3>{draft.id == null ? 'Nuova materia' : 'Modifica materia'}</h3>
            <label>Materia<input name="name" className="input-field" required pattern=".*\\S.*"
                defaultValue={draft.name} placeholder="Es. Programmazione mobile" /></label>
            <div className="course-fields">
                <label>Docente · facoltativo<input name="prof" className="input-field" defaultValue={draft.prof} /></label>
                <label>CFU<input name="cfu" type="number" min="1" max="60" required className="input-field" defaultValue={draft.cfu} /></label>
            </div>
            <label>Calcolo della media
                <select className="input-field" name="average" defaultValue={draft.includeInAverage == null ? 'auto' : draft.includeInAverage ? 'yes' : 'no'}>
                    <option value="auto">Automatico (esclude solo Inglese)</option>
                    <option value="yes">Includi nella media</option>
                    <option value="no">Escludi dalla media</option>
                </select>
            </label>
            <fieldset>
                <legend>Colore della materia</legend>
                <div className="swatches">
                    {palette.map(([name], color) => <button key={name} type="button" aria-label={name} title={name}
                        style={tint({ color })} aria-pressed={colorIndex(draft) === color}
                        onClick={() => setDraft({ ...draft, color })} />)}
                </div>
            </fieldset>
            <footer>
                <button type="button" className="btn-secondary" onClick={() => setDraft(null)}>Annulla</button>
                <button disabled={saving} className="btn-primary">{draft.id == null ? 'Aggiungi' : 'Salva modifiche'}</button>
            </footer>
        </form> : <>
            <Search label="Cerca materia, docente o CFU" value={query} onChange={setQuery} />
            <div className="segments catalog-tabs">
                {['Tutte', 'Da sostenere', 'Superata'].map(tab =>
                    <button key={tab} aria-pressed={status === tab} onClick={() => setStatus(tab)}>
                        {tab === 'Superata' ? 'Superate' : tab}
                    </button>)}
            </div>
            <div className="list-tools">
                <span aria-live="polite">{list.length} {list.length === 1 ? 'materia' : 'materie'}</span>
                <button className="btn-primary" onClick={() => setDraft({ color: subjects.length % palette.length })}><Icon name="plus" />Nuova materia</button>
            </div>
            <ul className="catalog-grid">
                {list.map(s => <li key={s.id} className="subject-card colored" style={tint(s)}>
                    <div className="subject-tools" onBlur={e => {
                        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(null);
                    }}>
                        <button className="square" aria-expanded={open === s.id} aria-label={'Opzioni ' + s.name}
                            onClick={e => { e.currentTarget.focus(); setOpen(open === s.id ? null : s.id); }}>•••</button>
                        {open === s.id && <div className="subject-menu" onMouseDown={e => e.preventDefault()}>
                            <button onClick={() => { setOpen(null); setDraft(s); }}><Icon name="edit" />Modifica</button>
                            <button disabled={saving} onClick={() => { setOpen(null); onDelete(s.id); }}><Icon name="trash" />Elimina</button>
                        </div>}
                    </div>
                    <span className="credits">{s.cfu} CFU</span>
                    <strong>{s.name}</strong><small>{s.prof || 'Docente non indicato'}</small>
                    <span className="subject-status">{passed.has(s.id) && '✓ '}{state(s)}</span>
                </li>)}
            </ul>
            {!list.length && <p className="empty-note">{subjects.length ? 'Nessuna materia trovata.' : 'Aggiungi la prima materia al catalogo.'}</p>}
        </>}
    </Sheet>;
}

export function Lesson({ lesson, onDelete, subjects, onCatalog, onClose, onSave, saving }) {
    const times = minutes(lesson.time ?? '');
    const [day, setDay] = useState(lesson.day);
    const [start, setStart] = useState(times.start == null ? '' : clock(times.start));
    const [end, setEnd] = useState(times.end == null ? '' : clock(times.end));
    const invalid = start && end && end <= start;
    function submit(event) {
        event.preventDefault();
        if (invalid) return;
        const fields = new FormData(event.currentTarget);
        onSave({ day, time: end ? start + ' - ' + end : start, room: fields.get('room').trim(), subjectId: Number(fields.get('subject')) });
    }
    return <Sheet title={lesson.id == null ? "Aggiungi lezione" : "Modifica lezione"} icon="calendar" onClose={onClose}>
        <form className="sheet-form" onSubmit={submit}>
            <div>
                <label>Materia
                    <select className="input-field" name="subject" required defaultValue={lesson.subjectId ?? ""}>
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
            <label>Aula · facoltativa<input className="input-field" name="room" defaultValue={lesson.room} placeholder="Es. 160/5" /></label>
            {lesson.id != null && <button type="button" className="inline-action" onClick={() => onDelete(lesson.id)}>
                <Icon name="trash" />Elimina lezione
            </button>}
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
        if (!exam) return onSave({ date, subjectId: custom ? null : subject.id, title: custom ? title.trim() : subject.name });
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
