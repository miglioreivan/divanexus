export function getStats(data) {
    const exams = data?.exams || [];
    const totalCfu = exams.reduce((a, b) => a + b.cfu, 0);

    // Filter out "Inglese" exams for averages
    const statsExams = exams.filter(e => {
        const s = data.subjects?.find(sub => sub.id === e.subjectId);
        return !(s?.name ?? e.subject)?.toLowerCase().includes('inglese');
    });

    let w = 0, a = 0;
    const statsCfu = statsExams.reduce((acc, curr) => acc + curr.cfu, 0);

    if (statsCfu > 0 && statsExams.length > 0) {
        statsExams.forEach(e => {
            w += e.grade * e.cfu;
            a += e.grade;
        });
        w = (w / statsCfu).toFixed(2);
        a = (a / statsExams.length).toFixed(2);
    } else {
        w = "0.00"; a = "0.00";
    }
    const percent = Math.min((totalCfu / 180) * 100, 100);
    return { totalCfu, weightedAvg: w, arithmeticAvg: a, percent };
};



export function publicCareer({ exams = [], subjects = [] }, sharedBy = "") {
    const names = new Map(subjects.map(({ id, name }) => [id, name]));
    return {
        ...(sharedBy ? { sharedBy } : {}),
        exams: exams.map(({ subjectId, date, cfu, grade, laude }) => {
            const subject = names.get(subjectId) ?? '-';
            if (typeof subject !== 'string' || typeof date !== 'string' ||
                !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(cfu) ||
                !Number.isFinite(grade)) throw new Error('Dati esame non validi');
            return { subject, date, cfu, grade, laude: laude === true };
        })
    };
}

export function validShare(link) {
    return typeof link === 'string' && /^[a-f0-9]{32}$/.test(link);
}
