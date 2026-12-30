import { Icon } from './Brand';


export function Heading({ icon, children, page = false }) {
    const Tag = page ? 'h1' : 'h2';
    return <Tag className={page ? 'app-title' : 'widget-title'}>
        <span className="widget-icon"><Icon name={icon} /></span>{children}
    </Tag>;
}

export function Metric({ label, value, unit, onClick }) {
    const Tag = onClick ? 'button' : 'div';
    return <Tag className="metric" onClick={onClick}>
        <span>{label}{onClick && <Icon name="arrow" />}</span>
        <strong>{value} {unit && <small>{unit}</small>}</strong>
    </Tag>;
}

export function CareerSummary({ stats }) {
    return <section className="bento-card">
        <Heading icon="chart">Carriera</Heading>
        <div className="career-progress">
            <div><span>Progresso laurea</span><strong>{Math.round(stats.percent)}%</strong></div>
            <div className="track"><div style={{ width: stats.percent + '%' }} /></div>
        </div>
        <div className="metric-grid">
            <Metric label="CFU acquisiti" value={stats.totalCfu} unit={"/ " + stats.targetCfu} />
            <Metric label="Media ponderata" value={stats.weightedAvg} />
            <Metric label="Media aritmetica" value={stats.arithmeticAvg} />
        </div>
    </section>;
}
