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
    // Style override for University - Indigo
    const pageStyle = {
        '--color-accent': '#6366f1', // Indigo-500
        '--color-accent-hover': '#4f46e5', // Indigo-600
    };

    return (
        <div className="min-h-screen p-4 md:p-8 flex flex-col items-center justify-start md:justify-center overflow-y-auto" style={pageStyle}>
            <div className="w-full max-w-5xl flex flex-col items-center pt-8 p-4">
                <div className="text-center mb-8">
                    <h1 className="text-3xl font-bold text-white mb-2">Carriera Universitaria</h1>
                </div>

                <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="col-span-1 bento-card p-6 h-fit bg-cardDark border border-white/10 rounded-[24px]">
                        <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Riepilogo</h3>
                        <div className="space-y-4">
                            <div>
                                <div className="flex justify-between items-end mb-2">
                                    <span className="text-xs font-bold text-textMuted">Progresso</span>
                                    <span className="text-accent font-bold">{Math.round(stats.percent)}%</span>
                                </div>
                                <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden">
                                    <div className="bg-accent h-full rounded-full" style={{ width: `${stats.percent}%` }}></div>
                                </div>
                            </div>
                            <div className="bg-black/20 p-4 rounded-xl border border-white/5 flex justify-between items-center">
                                <div><p className="text-[10px] text-textMuted uppercase font-bold">CFU Acquisiti</p><p className="text-2xl font-bold text-white">{stats.totalCfu}</p></div>
                                <div className="text-right"><p className="text-[10px] text-textMuted uppercase font-bold">Obiettivo</p><p className="text-sm font-bold text-textMuted">/ 180</p></div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div className="bg-black/20 p-3 rounded-xl border border-white/5">
                                    <p className="text-[10px] text-textMuted uppercase font-bold">Media Pond.</p>
                                    <p className="text-lg font-bold text-accent">{stats.weightedAvg}</p>
                                </div>
                                <div className="bg-black/20 p-3 rounded-xl border border-white/5">
                                    <p className="text-[10px] text-textMuted uppercase font-bold">Media Aritm.</p>
                                    <p className="text-lg font-bold text-white">{stats.arithmeticAvg}</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="col-span-1 md:col-span-2 bento-card p-6 bg-cardDark border border-white/10 rounded-[24px]">
                        <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Esami Superati</h3>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-textMuted">
                                <thead className="text-xs uppercase bg-white/5 text-white">
                                    <tr>
                                        <th className="px-4 py-3 rounded-l-lg">Data</th>
                                        <th className="px-4 py-3">Materia</th>
                                        <th className="px-4 py-3">CFU</th>
                                        <th className="px-4 py-3 rounded-r-lg">Voto</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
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
