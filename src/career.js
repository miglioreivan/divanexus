export function subjectInUse(data, id) {
    return ['exams', 'schedule', 'deadlines'].some(key => data[key]?.some(row => row.subjectId === id));
}

export function getStats(data) {
    const exams = data?.exams || [];
    const totalCfu = exams.reduce((a, b) => a + b.cfu, 0);

    const statsExams = exams.filter(e => {
        const s = data.subjects?.find(sub => sub.id === e.subjectId);
        return s?.includeInAverage ?? e.includeInAverage ?? ((s?.name ?? e.subject)?.trim().toLowerCase() !== 'inglese');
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
    const targetCfu = data?.targetCfu ?? 180;
    const percent = Math.min((totalCfu / targetCfu) * 100, 100);
    return { totalCfu, weightedAvg: w, arithmeticAvg: a, targetCfu, percent };
};



export function publicCareer({ exams = [], subjects = [], targetCfu }, sharedBy = "") {
    const catalog = new Map(subjects.map(s => [s.id, s]));
    if (targetCfu !== undefined && (!Number.isSafeInteger(targetCfu) || targetCfu <= 0)) throw new Error("CFU non validi");
    return {
        ...(targetCfu === undefined ? {} : { targetCfu }),
        ...(sharedBy ? { sharedBy } : {}),
        exams: exams.map(({ subjectId, date, cfu, grade, laude }) => {
            const { name: subject = '-', includeInAverage } = catalog.get(subjectId) ?? {};
            if (typeof subject !== 'string' || typeof date !== 'string' ||
                !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(cfu) ||
                !Number.isFinite(grade)) throw new Error('Dati esame non validi');
            return { ...(typeof includeInAverage === "boolean" ? { includeInAverage } : {}), subject, date, cfu, grade, laude: laude === true };
        })
    };
}

export function validShare(link) {
    return typeof link === 'string' && /^[a-f0-9]{32}$/.test(link);
}
