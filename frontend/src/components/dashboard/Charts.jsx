import { useState } from 'react';
import { ChartColumn, ChartLine, ChartPie, DoorOpen, Lightbulb, Users } from 'lucide-react';
import { Bar, CartesianGrid, Cell, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrency } from '../../lib/utils';

const compact = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const millions = n => compact.format(n / 1e6);
const percent = n => `${n}%`;

function History({ data, metric, bar = false }) {
  if (!data.length) return <div className="chart-empty">Chưa có dữ liệu</div>;
  const isRevenue = metric === 'revenue';
  const format = isRevenue ? millions : percent;
  const tick = { fontSize: 12, fill: '#625f56' };
  return (
    <div className="history">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 26, right: 12, bottom: 0, left: 0 }} accessibilityLayer>
          <CartesianGrid vertical={false} stroke="#d9d3c5" strokeDasharray="3 3" />
          <XAxis dataKey="month" interval={0} tickFormatter={v => `T${v.split('/')[0]}`} tickMargin={10}
            tickLine={false} axisLine={{ stroke: '#d9d3c5' }} tick={tick} padding={bar ? undefined : { left: 14, right: 10 }} />
          <YAxis width={isRevenue ? 34 : 43} tick={tick} tickLine={false} axisLine={false} tickFormatter={format}
            domain={isRevenue ? [0, data.some(d => d.revenue) ? 'auto' : 1e6] : [0, 100]} />
          <Tooltip contentStyle={{ background: '#fffbf1', border: '1px solid #d9d3c5', borderRadius: 16, fontSize: 13 }}
            itemStyle={{ color: '#191918' }} cursor={bar ? { fill: '#19191808' } : { stroke: '#aba79d' }}
            formatter={v => isRevenue ? [formatCurrency(v), 'Doanh thu'] : [percent(v), 'Lấp đầy']} />
          {bar ? (
            <Bar dataKey={metric} radius={[14, 14, 5, 5]} maxBarSize={60} isAnimationActive={false}>
              {data.map((d, i) => <Cell key={d.month} fill={i === data.length - 1 ? '#f5b0d5' : '#abc6f1'} />)}
              <LabelList dataKey={metric} formatter={format} position="top" offset={8} fill="#191918" fontWeight={600} fontSize={12} />
            </Bar>
          ) : (
            <Line type="monotone" dataKey={metric} stroke="#5685cb" strokeWidth={3} isAnimationActive={false}
              dot={{ r: 5, fill: '#aac7f4', stroke: '#191918', strokeWidth: 1.5 }} />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function RoomBreakdown({ summary: { occupied, available, totalRooms } }) {
  if (!totalRooms) return <div className="chart-empty">Chưa có phòng trọ</div>;
  const rate = Math.round(100 * occupied / totalRooms);
  const tinySlice = Math.min(occupied, available) / totalRooms < .064;
  const parts = [
    { name: 'Đang thuê', count: occupied, share: rate, color: '#f5afd4', Icon: Users },
    { name: 'Chưa thuê', count: available, share: 100 - rate, color: '#aac7f4', Icon: DoorOpen },
  ];
  return (
    <div className="room-breakdown">
      <div className="occupancy-ring">
        <svg viewBox="0 0 220 220" aria-hidden="true">
          {parts.map(({ name, color, count, Icon }, i) => {
            if (!count) return null;
            const start = i === 0 ? 0 : occupied / totalRooms;
            const fraction = count / totalRooms;
            const angle = 2 * Math.PI * (start + fraction / 2);
            // Offset rounded caps so neighboring arcs remain separated.
            const gap = fraction === 1 || tinySlice ? 0 : 6.4;
            const size = Math.max(.01, 100 * fraction - gap);
            return (
              <g key={name}>
                <circle cx="110" cy="110" r="93" pathLength="100" stroke={color} fill="none" strokeWidth="29"
                  strokeLinecap={tinySlice ? 'butt' : 'round'} strokeDasharray={`${size} 100`} transform={`rotate(${(start + fraction / 2) * 360 - size * 1.8 - 90} 110 110)`} />
                {fraction > .045 && <Icon size={16} x={102 + 93 * Math.sin(angle)} y={102 - 93 * Math.cos(angle)} />}
              </g>
            );
          })}
        </svg>
        <div>Lấp đầy<strong>{rate}%</strong></div>
      </div>
      <div className="room-key">
        {parts.map(({ name, color, count, share }) => (
          <div key={name} style={{ '--swatch': color }}><span>{name}</span><small>{count} phòng</small><b>{share}%</b></div>
        ))}
      </div>
    </div>
  );
}

function Switch({ options, selected, onChange }) {
  return (
    <div className="chart-switch">
      {options.map(([Icon, label], i) => (
        <button key={label} title={label} aria-label={label} aria-pressed={i === selected} onClick={() => onChange(i)}>
          <Icon size={17} />
        </button>
      ))}
    </div>
  );
}

export default function Charts({ revenue, summary, occupancy }) {
  const [lines, setLines] = useState(0);
  const [history, setHistory] = useState(0);
  return (
    <section className="dash-charts" id="charts" aria-label="Biểu đồ">
      <article>
        <div className="panel-heading">
          <h2>Doanh thu 6 tháng</h2>
          <Switch selected={lines} onChange={setLines} options={[[ChartColumn, 'Biểu đồ cột doanh thu'], [ChartLine, 'Biểu đồ đường doanh thu']]} />
        </div>
        <History data={revenue} metric="revenue" bar={!lines} />
        <p className="unit">Đơn vị: triệu đồng</p>
      </article>
      <article>
        <div className="panel-heading">
          <h2>{history ? 'Tỷ lệ lấp đầy 6 tháng' : 'Tình trạng phòng'}</h2>
          <Switch selected={history} onChange={setHistory} options={[[ChartPie, 'Tình trạng hiện tại'], [ChartLine, 'Lịch sử lấp đầy']]} />
        </div>
        {history ? <History data={occupancy} metric="rate" /> : <RoomBreakdown summary={summary} />}
        <p className="chart-note"><Lightbulb size={17} fill="#ffda57" />{history ? 'Tính theo số phòng có hóa đơn mỗi tháng.' : `${summary.occupied} trong ${summary.totalRooms} phòng đang được thuê.`}</p>
      </article>
    </section>
  );
}
