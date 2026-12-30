import { canSaveDiaryEdit, dayKey, diaryIndex, updateDiary } from '../diary';
import { EntrySheet, History, Partners } from '../DiaryPanels';
import { notify, ask } from '../feedback';
import { Heading, Metric } from '../Widgets';
import { Topbar, Icon } from '../Brand';
import { normalizeAndMigrateData } from '../backups';
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

import { doc, runTransaction, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import './LoveTracker.css';

const monthNames = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];

export default function LoveTracker({ user }) {
    const [revision, setRevision] = useState(null);
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [dataStore, setDataStore] = useState({});
    const [currentDate, setCurrentDate] = useState(new Date());
    const [editor, setEditor] = useState(null);
    const [showHistory, setShowHistory] = useState(false);
    const [showPartners, setShowPartners] = useState(false);

    const saveToCloud = async (newData) => {
        if (saving || revision === null) return false;
        setSaving(true);
        const ref = doc(db, 'users', user.uid, 'loveTracker', 'main');
        try {
            await runTransaction(db, async tx => {
                const current = (await tx.get(ref)).data();
                if ((current?.revision ?? 0) !== revision) throw new Error('Conflict');
                tx.set(ref, { data: newData, revision: revision + 1, lastUpdate: serverTimestamp() });
            });
            return true;
        } catch {
            notify('Modifica non salvata. Verifica la connessione e ricarica prima di riprovare.');
            return false;
        } finally {
            setSaving(false);
        }
    };

    useEffect(() => {
        const ref = doc(db, 'users', user.uid, 'loveTracker', 'main');
        return onSnapshot(ref, { includeMetadataChanges: true }, snap => {
            if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
            try {
                const data = snap.data();
                setDataStore(normalizeAndMigrateData(data?.data ?? {}));
                setRevision(data?.revision ?? 0);
            } catch {
                setFailed(true);
            }
        }, () => setFailed(true));
    }, [user.uid]);

    const { entries, partners, longest } = diaryIndex(dataStore);
    const actions = {
        saving,
        onEdit: item => setEditor({ revision, initialDate: item.date, editing: item }),
        onDelete: async item => {
            if (await ask('Eliminare questa voce dal diario?')) {
                await saveToCloud(updateDiary(dataStore, item));
            }
        }
    };
    const openModal = initialDate => setEditor({ initialDate });
    const changeMonth = offset => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + offset, 1));

    // Calendar Generation
    const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
    const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
    const calendarCells = [];

    for (let i = 0; i < firstDay; i++) {
        calendarCells.push(<div key={`empty-${i}`}></div>);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const entries = dataStore[dateKey] || [];
        const active = entries.length > 0;
        
        const symbol = '♥';
        const symbolColor = 'text-accent';
        const cellBorder = active ? 'border-accent/30 bg-white/10' : 'border-transparent bg-white/5 hover:bg-white/10';

        calendarCells.push(
            <button type="button" aria-label={dateKey}
                key={day}
                onClick={() => openModal(dateKey)}
                className={`day-cell relative flex flex-col justify-between p-2 cursor-pointer ${cellBorder}`}
            >
                <span className={`text-[10px] font-bold ${active ? 'text-white' : 'text-textMuted'}`}>{day}</span>
                {active && entries.length === 1 && (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className={`text-2xl ${symbolColor}`}>{symbol}</span>
                    </div>
                )}
                {active && entries.length > 1 && (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className={`text-2xl ${symbolColor} absolute -translate-x-1.5 -translate-y-1`}>{symbol}</span>
                        <span className={`text-2xl ${symbolColor}/70 absolute translate-x-1.5 translate-y-1 z-10`}>{symbol}</span>
                    </div>
                )}
            </button>
        );
    }

    if (failed) return <p role="alert">Dati non disponibili. <Link to="/app">Torna alla home</Link></p>;
    if (revision === null) return <p role="status">Caricamento...</p>;



    return (
        <div inert={saving} aria-busy={saving} className={`workspace min-h-screen p-4 md:p-8 flex flex-col items-center justify-start overflow-y-auto transition-opacity duration-300 opacity-100`} data-app="diary">

            <Topbar />

            <div className="widget-layout diary-layout">
                <Heading icon="lovetracker" page>Love Tracker</Heading>

                <div className="diary-column">
                    <section className="bento-card">
                        <Heading icon="chart">Statistiche</Heading>
                        <div className="diary-stats">
                            <Metric label="Attività totali" value={entries.length} onClick={() => setShowHistory(true)} />
                            <Metric label="Serie più lunga" value={longest} unit={longest === 1 ? 'giorno' : 'giorni'} />
                            <Metric label="Partner" value={partners.length} onClick={() => setShowPartners(true)} />
                        </div>
                        <div className="widget-actions mt-4">
                            <button className="highlight w-full justify-center" onClick={() => openModal(dayKey(new Date()))}>
                                <Icon name="plus" /> Nuova attività
                            </button>
                        </div>
                    </section>
                </div>

                <div className="bento-card diary-calendar">
                    <div className="widget-row">
                        <Heading icon="calendar">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</Heading>
                        <div className="widget-actions">
                            <button onClick={() => changeMonth(-1)} aria-label="Mese precedente"><Icon name="back" /></button>
                            <button onClick={() => changeMonth(1)} aria-label="Mese successivo"><Icon name="arrow" /></button>
                        </div>
                    </div>
                    <div className="grid grid-cols-7 gap-3 text-center text-[10px] font-bold text-textMuted mb-4 uppercase tracking-widest">
                        <div>Dom</div><div>Lun</div><div>Mar</div><div>Mer</div><div>Gio</div><div>Ven</div><div>Sab</div>
                    </div>
                    <div className="grid grid-cols-7 gap-3">
                        {calendarCells}
                    </div>
                </div>
            </div>

            {showHistory && <History entries={entries} onClose={() => setShowHistory(false)} {...actions} />}
            {showPartners && <Partners partners={partners} onClose={() => setShowPartners(false)} {...actions} />}
            {editor && <EntrySheet key={editor.editing?.id ?? 'new'} {...editor} {...actions} entries={entries}
                onClose={() => setEditor(null)}
                onSave={async (date, item) => {
                    if (!canSaveDiaryEdit(editor, revision)) {
                        notify('Il diario ha ricevuto modifiche su un altro dispositivo. Copia le modifiche e riapri la voce.');
                        return;
                    }
                    if (await saveToCloud(updateDiary(dataStore, editor.editing, date, item))) setEditor(null);
                }} />}
        </div>
    );
}
