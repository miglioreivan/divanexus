import { useState, useEffect } from 'react';
import { Icon } from './Brand';
import { clock, days, layoutDay, tint } from './timetable.js';
import './timetable.css';

const rome = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/Rome', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
});

function currentTime() {
    const parts = Object.fromEntries(rome.formatToParts(new Date()).map(p => [p.type, p.value]));
    const day = new Date([parts.year, parts.month, parts.day].join('-') + 'T12:00Z').getUTCDay();
    return { day, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

export default function Timetable({ schedule, subjects, onEdit, onCatalog, onClear }) {
    const [now, setNow] = useState(currentTime);
    const [weekly, setWeekly] = useState(() => matchMedia('(min-width: 760px)').matches);
    const [selection, select] = useState(null);
    const today = now.day >= 1 && now.day <= 5 ? now.day : 1;
    const day = selection ?? today;
    useEffect(() => {
        const timer = setInterval(() => setNow(currentTime()), 15000);
        return () => clearInterval(timer);
    }, []);
    const week = days.map((_, i) => layoutDay(schedule.filter(row => Number(row.day) === i + 1)));
    const timed = week.flat().filter(slot => slot.start != null);
    const unknown = week.flat().filter(slot => slot.start == null);
    const first = Math.floor(Math.min(...timed.map(item => item.start)) / 60);
    const last = Math.ceil(Math.max(...timed.map(item => item.bottom)) / 60);
    const isLive = item => Number(item.row.day) === now.day && now.minute >= item.start && now.minute < item.end;
    const next = timed.find(item => Number(item.row.day) > now.day ||
        (Number(item.row.day) === now.day && item.start > now.minute)) ?? timed.find(item => !isLive(item));
    const hourHeight = 94;
    const y = minute => (minute / 60 - first) * hourHeight;

    function card(item, grid = false) {
        const { row, start, bottom, lane, columns } = item;
        const subject = subjects.find(s => s.id === row.subjectId);
        const live = isLive(item);
        const status = live ? 'In corso' : next === item ? 'Prossima' : '';
        const name = subject?.name || 'Materia non disponibile';
        const info = [days[row.day - 1], name, row.time, row.room, subject?.prof, status].filter(Boolean).join(' · ');
        const position = grid ? {
            top:y(start), height:Math.max(20, y(bottom) - y(start) - 2),
            left:lane * 100 / columns + '%', width:100 / columns + '%'
        } : {};
        return <button key={row.id} className={'colored lesson-block' + (live ? ' live' : '')}
            style={{ ...tint(subject), ...position }} onClick={() => onEdit(row)} title={info} aria-label={'Modifica ' + info}>
            {status && <b>{status}</b>}
            <strong>{name}</strong>
            <span>{row.time}</span>
            {row.room && <span>{row.room}</span>}
            {subject?.prof && (!grid || bottom - start >= 90) && <small>{subject.prof}</small>}
        </button>;
    }

    return <>
        <div className="widget-actions timetable-actions">
            <button onClick={onCatalog}>Materie</button>
            {!!schedule.length && <button className="remove" onClick={onClear}>Reset</button>}
            <button className="highlight" onClick={() => onEdit({ day: weekly ? today : day })}>+ Lezione</button>
        </div>
        <div className="schedule-switch">
            <button aria-pressed={!weekly} onClick={() => setWeekly(false)}>Giorno</button>
            <button aria-pressed={weekly} onClick={() => setWeekly(true)}>Settimana</button>
        </div>
        {!weekly ? <>
            <div className="weekday-picker">{days.map((name,i) =>
                <button key={name} aria-current={now.day === i+1 ? 'date' : undefined} aria-pressed={day === i+1}
                    onClick={() => select(i+1)}>{name.slice(0,3)}</button>)}</div>
            {week[day-1].map(item => <div className="day-slot" key={item.row.id}>
                <time>{item.start == null ? '—' : clock(item.start)}</time>{card(item)}
            </div>)}
            {!week[day-1].length && <p className="empty-note">Nessuna lezione di {days[day-1].toLowerCase()}.</p>}
        </> : <>
            {!!timed.length && <div className="week-scroll">
                <div className="week-board" style={{ '--hour': hourHeight + 'px' }}>
                    <div className="week-heading"><Icon name="clock" />{days.map((name,i) =>
                        <button key={name} aria-current={now.day === i+1 ? 'date' : undefined}
                            onClick={() => { select(i+1); setWeekly(false); }}>{name.slice(0,3)}</button>)}</div>
                    <div className="week-body" style={{ height:(last-first)*hourHeight }}>
                        <div>{Array.from({ length:last-first }, (_,i) => <div className="hour-mark" key={i}>{clock(60*(first+i))}</div>)}</div>
                        {week.map((items,i) => <div className="weekday" key={i} data-today={now.day === i+1}>
                            {items.filter(item => item.start != null).map(item => card(item,true))}
                            {now.day === i+1 && now.minute >= first*60 && now.minute < last*60 &&
                                <i className="now-line" style={{ top:y(now.minute) }} />}
                        </div>)}
                    </div>
                </div>
            </div>}
            {!schedule.length && <p className="empty-note">Nessuna lezione in orario.</p>}
            {unknown.map(item => <div key={item.row.id} className="untimed">{days[item.row.day-1]}{card(item)}</div>)}
            {timed.some(item => item.end == null) && <p className="duration-note">Le lezioni senza orario di fine occupano un’ora nella griglia.</p>}
        </>}
    </>;
}
