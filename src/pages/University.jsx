import { Catalog, Lesson, StudyEntry } from '../StudySheets';
import { notify, ask } from '../feedback';
import { Heading, CareerSummary } from '../Widgets';
import Timetable from '../Timetable.jsx';
import { tint, deadlineSubject, minutes } from '../timetable.js';
import { Icon, Topbar } from '../Brand';
import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';

import { doc, getDocFromServer, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { saveCareer } from '../saveCareer';
import './University.css';

import { getStats, subjectInUse } from '../career';

function nextId() {
    return crypto.getRandomValues(new Uint32Array(1))[0];
}

export default function University({ user, allowedApps }) {

    const [uniData, setUniData] = useState({ exams: [], deadlines: [], schedule: [], subjects: [] });
    const [token, setToken] = useState('');
    const [revision, setRevision] = useState(null);
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [sharedBy, setSharedBy] = useState('');
    const isPublic = Boolean(token);

    // Modal States
    const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
    const [lesson, setLesson] = useState(null);
    const [entryType, setEntryType] = useState(null);
    const [activeMenuId, setActiveMenuId] = useState(null); // Track active kebab menu

    useEffect(() => {
        // Click outside listener to close menus
        const handleClickOutside = (event) => {
            if (activeMenuId && !event.target.closest('.kebab-menu-container')) {
                setActiveMenuId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [activeMenuId]);

    useEffect(() => {
        const ref = doc(db, 'users', user.uid, 'university', 'main');
        return onSnapshot(ref, { includeMetadataChanges: true }, snap => {
            if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
            const data = snap.data();
            setUniData(data?.uniData ?? { exams: [], deadlines: [], schedule: [], subjects: [] });
            setSharedBy(data?.sharedBy ?? '');
            setToken(data?.shareToken ?? '');
            setRevision(data?.revision ?? 0);
        }, () => setFailed(true));
    }, [user.uid]);

    const saveToCloud = async (newData, nextToken = token, confirmedName) => {
        if (saving || revision === null) return false;
        setSaving(true);
        try {
            await saveCareer(db, user.uid, newData, revision, nextToken, confirmedName);
            return true;
        } catch {
            notify('Modifica non salvata. Controlla la connessione e ricarica i dati prima di riprovare.');
            return false;
        } finally {
            setSaving(false);
        }
    };

    const copyShareLink = async (id = token) => {
        const link = window.location.origin + import.meta.env.BASE_URL + 'university/#share=' + id;
        try {
            await navigator.clipboard.writeText(link);
            notify('Link copiato.');
        } catch {
            await ask('Copia il link di condivisione', link, true);
        }
    };

    const publishCareer = async () => {
        let name;
        try {
            const profile = allowedApps.includes('profile')
                ? (await getDocFromServer(doc(db, 'users', user.uid, 'profile', 'main'))).data()
                : null;
            name = profile?.name?.trim() || user.displayName?.trim();
            if (!profile && !name) {
                name = (await getDocFromServer(doc(db, 'users', user.uid))).data()?.name?.trim();
            }
        } catch {
            notify('Impossibile leggere il nome. Controlla la connessione e riprova.');
            return;
        }
        if (!name) name = (await ask('Inserisci il tuo nome per la carriera condivisa.', sharedBy))?.trim();
        if (!name) return;
        if (name.length > 150) return notify('Il nome può contenere al massimo 150 caratteri.');
        if (!await ask('Chiunque abbia il link vedrà il nome “' + name +
            '”, gli esami, le date, i CFU, il traguardo di laurea, i voti e le medie, anche dopo gli aggiornamenti. Continuare?')) return;
        const id = token || crypto.randomUUID().replaceAll('-', '');
        if (await saveToCloud(uniData, id, name)) await copyShareLink(id);
    };

    const revokeShare = async () => {
        if (await ask('Revocare il link attuale?')) saveToCloud(uniData, '');
    };

    // Subjects
    const saveSubject = async subject => {
        const subjects = uniData.subjects ?? [];
        const updated = subject.id == null
            ? [...subjects, { ...subject, id: nextId() }]
            : subjects.map(s => s.id === subject.id ? subject : s);
        return saveToCloud({ ...uniData, subjects: updated });
    };

    const deleteSubject = async id => {
        if (subjectInUse(uniData, id)) return notify('Materia collegata a esami, lezioni o scadenze. Rimuovi prima i collegamenti.');
        if (await ask('Eliminare questa materia?')) {
            await saveToCloud({ ...uniData, subjects: uniData.subjects.filter(s => s.id !== id) });
        }
    };

    const saveLesson = async values => {
        const rows = uniData.schedule ?? [];
        const schedule = lesson.id == null
            ? [...rows, { ...values, id: nextId() }]
            : rows.map(row => row.id === lesson.id ? { ...row, ...values } : row);
        schedule.sort((a, b) => a.day - b.day || minutes(a.time).start - minutes(b.time).start);
        if (await saveToCloud({ ...uniData, schedule })) setLesson(null);
    };

    const deleteClass = async id => {
        if (await ask("Rimuovere la lezione dall'orario?")) {
            const schedule = uniData.schedule.filter(row => row.id !== id);
            if (await saveToCloud({ ...uniData, schedule })) setLesson(null);
        }
    };

    const clearSchedule = async () => {
        if (await ask("Eliminare tutte le lezioni dall’orario?")) {
            const newData = { ...uniData, schedule: [] };
            if (!await saveToCloud(newData)) return;
        }
    };

    // Exams
    const saveEntry = async entry => {
        const rows = [...(uniData[entryType] ?? []), { ...entry, id: nextId() }];
        if (entryType === 'deadlines') rows.sort((a, b) => a.date.localeCompare(b.date));
        if (await saveToCloud({ ...uniData, [entryType]: rows })) setEntryType(null);
    };

    const deleteExam = async (id) => {
        if (await ask("Eliminare questo esame dal libretto?")) {
            const newData = { ...uniData, exams: uniData.exams.filter(e => e.id !== id) };
            if (!await saveToCloud(newData)) return;
        }
    };

    const deleteDeadline = async (id) => {
        const newData = { ...uniData, deadlines: uniData.deadlines.filter(d => d.id !== id) };
        if (!await saveToCloud(newData)) return;
    };


    // Stats
    const stats = getStats(uniData);

    const sortedUserExams = useMemo(() => {
        return [...(uniData?.exams || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
    }, [uniData?.exams]);

    if (failed) return <p role="alert">Caricamento non riuscito. <Link to="/app">Torna alla home</Link></p>;
    if (revision === null) return <p role="status">Caricamento...</p>;



    return (
        <div inert={saving} aria-busy={saving} className="workspace min-h-screen p-4 md:p-8 flex flex-col items-center" data-app="uni">
            <Topbar />

            <div className="widget-layout study-layout">

                <Heading page icon="university">Università</Heading>
                <div className="widget-stack">
                    <CareerSummary stats={stats} />
                    <button className="btn-secondary" onClick={async () => {
                        const value = await ask('CFU necessari per la laurea', String(stats.targetCfu));
                        if (value == null || value === false) return;
                        const targetCfu = Number(value);
                        if (!Number.isSafeInteger(targetCfu) || targetCfu < 1) return notify('Inserisci un numero intero positivo.');
                        await saveToCloud({ ...uniData, targetCfu });
                    }}>Modifica obiettivo CFU</button>
                    <div className="bento-card">
                        <Heading icon="share">Accesso e link</Heading>
                        <div className="widget-actions portals">
                            <a href="https://univpm.esse3.cineca.it/" target="_blank" rel="noreferrer">ESSE3 ↗</a>
                            <a href="https://learn.univpm.it/" target="_blank" rel="noreferrer">LEARN ↗</a>
                        </div>

                        <div className="share-state">
                            <span className="break-words min-w-0">
                                {isPublic ? (sharedBy ? 'Condivisa da ' + sharedBy : 'Link senza nome') : 'Carriera privata'}
                            </span>
                            <div className="widget-actions">
                                {isPublic && sharedBy && <button onClick={() => copyShareLink()}>Copia link</button>}
                                <button onClick={publishCareer}>
                                    {!isPublic ? 'Condividi' : sharedBy ? 'Aggiorna nome' : 'Aggiungi nome'}
                                </button>
                                {isPublic && <button onClick={revokeShare}>Revoca link</button>}
                            </div>
                        </div>
                    </div>
                    <div className="bento-card">
                        <div className="widget-row">
                            <Heading icon="clock">Scadenze</Heading>
                            <div className="widget-actions">
                                <button onClick={() => setEntryType('deadlines')} className="highlight">+ Scadenza</button>
                            </div>
                        </div>
                        <div className="flex flex-col gap-2 overflow-y-auto max-h-[300px]">
                            {uniData.deadlines?.map(d => {
                                const subject = deadlineSubject(uniData.subjects ?? [], d);
                                return <div key={d.id} className="colored due-card" style={tint(subject)}>
                                    <div><strong>{subject?.name ?? d.title}</strong>
                                        <small>{new Date(d.date + 'T12:00').toLocaleDateString('it-IT')}</small></div>
                                    <button aria-label={'Elimina scadenza ' + d.title} onClick={() => deleteDeadline(d.id)}><Icon name="trash" /></button>
                                </div>;
                            })}
                            {!uniData.deadlines?.length && <p className="text-center text-xs text-textMuted">Nessuna</p>}
                        </div>
                    </div>
                </div>

                {/* MAIN CONTENT */}
                <div className="widget-stack">

                    <div className="bento-card timetable">
                        <Heading icon="calendar">Orario lezioni</Heading>
                        <Timetable schedule={uniData.schedule ?? []} subjects={uniData.subjects ?? []}
                            onEdit={setLesson} onCatalog={() => setIsSubjectModalOpen(true)} onClear={clearSchedule} />
                    </div>

                    {/* EXAMS */}
                    <div className="bento-card">
                        <div className="widget-row">
                            <Heading icon="book">Libretto</Heading>
                            <div className="widget-actions">
                                <button onClick={() => setEntryType('exams')} className="highlight">+ Esame</button>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-textMuted">
                                <thead className="text-xs uppercase bg-white/5 text-white">
                                    <tr>
                                        <th className="px-4 py-3 rounded-l-lg">Data</th>
                                        <th className="px-4 py-3">Materia</th>
                                        <th className="px-4 py-3">CFU</th>
                                        <th className="px-4 py-3">Voto</th>
                                        <th className="px-4 py-3 rounded-r-lg text-right"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {sortedUserExams.map(e => {
                                        const s = uniData.subjects?.find(sub => sub.id === e.subjectId);
                                        return (
                                            <tr key={e.id} className="hover:bg-white/5 relative">
                                                <td className="px-4 py-3 font-mono text-xs text-textMuted">{new Date(e.date).toLocaleDateString()}</td>
                                                <td className="px-4 py-3 font-medium text-white"><span className="colored exam-name" style={tint(s)}>{s?.name ?? '-'}</span></td>
                                                <td className="px-4 py-3">{e.cfu}</td>
                                                <td className="px-4 py-3 text-accent font-bold">{e.grade}{e.laude ? 'L' : ''}</td>
                                                <td className="px-4 py-3 text-right relative kebab-menu-container">
                                                    <button
                                                        onClick={() => setActiveMenuId(activeMenuId === e.id ? null : e.id)}
                                                        className="text-textMuted hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
                                                    >
                                                        ⋮
                                                    </button>
                                                    {activeMenuId === e.id && (
                                                        <div className="absolute right-0 top-full mt-1 w-32 bg-cardDark border border-white/10 rounded-xl shadow-xl z-50 overflow-hidden">
                                                            <button
                                                                onClick={() => {
                                                                    deleteExam(e.id);
                                                                    setActiveMenuId(null);
                                                                }}
                                                                className="w-full text-left px-4 py-3 text-xs font-bold text-red-400 hover:bg-red-500/10 flex items-center gap-2 transition-colors"
                                                            >
                                                                🗑️ Elimina
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {!sortedUserExams.length && (
                                        <tr>
                                            <td colSpan={5} className="px-4 py-6 text-center text-textMuted text-xs">
                                                Nessun esame registrato
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

            </div>

            {entryType && <StudyEntry type={entryType}
                subjects={(uniData.subjects ?? []).filter(s => !uniData.exams?.some(e => e.subjectId === s.id))}
                onCatalog={() => setIsSubjectModalOpen(true)}
                onSave={saveEntry} saving={saving} onClose={() => setEntryType(null)} />}
            {lesson && <Lesson lesson={lesson} onDelete={deleteClass}
                subjects={(uniData.subjects ?? []).filter(s => s.id === lesson.subjectId || !uniData.exams?.some(e => e.subjectId === s.id))}
                onCatalog={() => setIsSubjectModalOpen(true)}
                onSave={saveLesson} saving={saving} onClose={() => setLesson(null)} />}
            {isSubjectModalOpen && <Catalog exams={uniData.exams ?? []} subjects={uniData.subjects ?? []}
                onSave={saveSubject} onDelete={deleteSubject} saving={saving}
                onClose={() => setIsSubjectModalOpen(false)} />}
        </div>
    );
}
