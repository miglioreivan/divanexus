import { Heading, CareerSummary } from '../Widgets';
import { Wordmark } from '../Brand';
import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { getStats, validShare } from '../career';

export default function SharedCareer({ link }) {
    const [career, setCareer] = useState();
    useEffect(() => {
        if (!validShare(link)) return;
        const ref = doc(db, 'publicCareers', link);
        const timer = setTimeout(() => setCareer(null), 12000);
        const stop = onSnapshot(ref, { includeMetadataChanges: true }, snap => {
            if (snap.metadata.fromCache) return;
            clearTimeout(timer);
            setCareer(snap.data() ?? null);
        }, () => setCareer(null));
        return () => { clearTimeout(timer); stop(); };
    }, [link]);

    if (!validShare(link) || career === null) {
        return <p className="p-8" role="alert">Link non valido, revocato o non disponibile.</p>;
    }
    if (!career) return <p className="p-8" role="status">Verifica della condivisione...</p>;
    const stats = getStats(career);
    const sortedGuestExams = [...career.exams].sort((a, b) => b.date.localeCompare(a.date));


    return (
        <div className="workspace min-h-screen p-4 md:p-8 flex flex-col items-center justify-start md:justify-center overflow-y-auto" data-app="uni">
            <div className="w-full max-w-5xl flex flex-col items-center">
                <div className="self-start mb-8"><Wordmark /></div>
                <div className="widget-layout study-layout">
                    <header className="col-span-full min-w-0">
                        <Heading page icon="university">Carriera condivisa</Heading>
                        {typeof career.sharedBy === 'string' && career.sharedBy.trim() && (
                            <p className="mt-3 text-textMuted break-words">
                                Condivisa da <strong className="text-accent"><bdi>{career.sharedBy}</bdi></strong>
                            </p>
                        )}
                    </header>
                    <CareerSummary stats={stats} />
                    <div className="bento-card">
                        <Heading icon="book">Esami superati</Heading>
                        <div className="overflow-x-auto">
                            <table className="shared-exams w-full text-left text-sm text-textMuted">
                                <thead className="text-xs uppercase bg-white/5 text-white">
                                    <tr>
                                        <th className="px-4 py-3 rounded-l-lg">Data</th>
                                        <th className="px-4 py-3">Materia</th>
                                        <th className="px-4 py-3">CFU</th>
                                        <th className="px-4 py-3 rounded-r-lg">Voto</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {!sortedGuestExams.length && <tr><td colSpan={4} className="py-5 text-center">Nessun esame registrato</td></tr>}
                                    {sortedGuestExams.map((e, index) => {
                                        return (
                                            <tr key={index} className="hover:bg-white/5">
                                                <td className="px-4 py-3 font-mono">{new Date(e.date).toLocaleDateString()}</td>
                                                <td className="px-4 py-3 font-medium text-white">{e.subject}</td>
                                                <td className="px-4 py-3">{e.cfu}</td>
                                                <td className="px-4 py-3 text-accent font-bold">{e.grade}{e.laude ? 'L' : ''}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
