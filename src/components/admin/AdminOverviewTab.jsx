import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import VotingManagementPanel from '../VotingManagementPanel';

const CHART_COLORS = ['#2f6f62', '#c9a050', '#c1483d', '#6c7a9a', '#184f41'];

function AdminOverviewTab({ summary, refreshUsersAndSummary }) {
  return (
    <>
      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card card-body">
          <div className="eyebrow" style={{ color: 'var(--teal)', marginBottom: '0.5rem' }}>משתמשים פעילים</div>
          <div className="font-num" style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--ink)' }}>{summary.kpis.activeUsers}</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--ink-soft)' }}>מתוך {summary.kpis.totalUsers} חברי מערכת</div>
        </div>
        <div className="card card-body">
          <div className="eyebrow" style={{ color: 'var(--gold-soft)', marginBottom: '0.5rem' }}>כרטיסים שהונפקו</div>
          <div className="font-num" style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--ink)' }}>{summary.kpis.issuedCards}</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--ink-soft)' }}>{summary.kpis.activeCards} כרטיסים פעילים כרגע</div>
        </div>
        <div className="card card-body">
          <div className="eyebrow" style={{ color: 'var(--coral)', marginBottom: '0.5rem' }}>סה״כ יתרות</div>
          <div className="font-num" style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--ink)' }}>₪{summary.kpis.totalVolume}</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--ink-soft)' }}>בחשבונות משתמשים</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.2rem' }}>תוצאות הצבעה מובילות</h3>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {summary.votes.length ? summary.votes.map((vote) => (
              <div key={vote.optionId}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: 600 }}>{vote.candidateName || vote.optionId}</span>
                  <span className="font-num">{vote.count}</span>
                </div>
                <div style={{ height: '10px', borderRadius: '999px', background: 'var(--paper-2)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, Number(vote.count) * 12)}%`, height: '100%', background: 'linear-gradient(90deg, var(--gold), var(--teal))' }} />
                </div>
              </div>
            )) : <div style={{ color: 'var(--ink-soft)' }}>עדיין אין נתוני הצבעה להצגה.</div>}
          </div>
        </div>
      </div>
      <div style={{ marginBottom: '3rem' }}>
        <VotingManagementPanel votingOpen={summary.votingOpen} onUpdated={refreshUsersAndSummary} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.1rem' }}>פילוח עסקאות לפי קטגוריה</h3>
          <div style={{ width: '100%', height: '250px' }}>
            <ResponsiveContainer>
              <BarChart data={summary.charts.categories}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="total" radius={[8, 8, 0, 0]}>
                  {summary.charts.categories.map((entry, index) => <Cell key={entry.label} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.1rem' }}>פילוח עסקאות לפי אזור</h3>
          <div style={{ width: '100%', height: '250px' }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={summary.charts.regions} dataKey="total" nameKey="label" outerRadius={90} innerRadius={45} paddingAngle={3}>
                  {summary.charts.regions.map((entry, index) => <Cell key={entry.label} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.1rem' }}>עסקים מובילים</h3>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {summary.charts.businesses.map((item) => (
              <div key={item.label} className="tile" style={{ padding: '0.8rem 0.9rem' }}>
                <div style={{ fontWeight: 700 }}>{item.label}</div>
                <div className="font-num" style={{ color: 'var(--teal)' }}>₪{Math.round(item.total)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export default AdminOverviewTab;
