import { useState, useEffect } from 'react';

interface StatisticsData {
  totalBooks: number;
  totalUsers: number;
  totalLoans: number;
  activeLoans: number;
  overdueLoans: number;
  totalFines: number;
  activeCards: number;
  pendingReservations: number;
  onTimeRate: number;
  loanTrend: Array<{ date: string; loans: number; returns: number }>;
  topBooks: Array<{ book_id: number; title: string; loan_count: number }>;
  categoryDistribution: Array<{ category_name: string; book_count: number }>;
}

interface StatisticsProps {
  token: string;
}

type Period = '7days' | '30days' | '90days' | '1year' | 'custom';

function Statistics({ token }: StatisticsProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<StatisticsData | null>(null);
  const [period, setPeriod] = useState<Period>('30days');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    fetchStatistics();
  }, [period]);

  const fetchStatistics = async () => {
    setLoading(true);
    try {
      let url = `http://localhost:5000/api/statistics/overview?period=${period}`;
      
      if (period === 'custom' && startDate && endDate) {
        url = `http://localhost:5000/api/statistics/overview?startDate=${startDate}&endDate=${endDate}`;
      }

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const result = await response.json();
      
      if (result.success) {
        setData(result.data);
      } else {
        alert('Không thể tải thống kê');
      }
    } catch (error) {
      console.error('Lỗi:', error);
      alert('Lỗi khi tải dữ liệu thống kê');
    } finally {
      setLoading(false);
    }
  };

  const handleCustomDateFilter = () => {
    if (!startDate || !endDate) {
      alert('Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc');
      return;
    }
    fetchStatistics();
  };

  if (loading && !data) {
    return <div className="loading">⏳ Đang tải dữ liệu thống kê...</div>;
  }

  return (
    <div className="statistics-page">
      <div className="page-header">
        <h2>📊 Thống Kê Hệ Thống</h2>
        <p className="subtitle">Tổng quan hoạt động thư viện</p>
      </div>

      {/* Bộ lọc thời gian */}
      <div className="filter-section">
        <div className="period-buttons">
          <button
            className={`filter-btn ${period === '7days' ? 'active' : ''}`}
            onClick={() => setPeriod('7days')}
          >
            7 Ngày
          </button>
          <button
            className={`filter-btn ${period === '30days' ? 'active' : ''}`}
            onClick={() => setPeriod('30days')}
          >
            30 Ngày
          </button>
          <button
            className={`filter-btn ${period === '90days' ? 'active' : ''}`}
            onClick={() => setPeriod('90days')}
          >
            90 Ngày
          </button>
          <button
            className={`filter-btn ${period === '1year' ? 'active' : ''}`}
            onClick={() => setPeriod('1year')}
          >
            1 Năm
          </button>
          <button
            className={`filter-btn ${period === 'custom' ? 'active' : ''}`}
            onClick={() => setPeriod('custom')}
          >
            Tùy Chỉnh
          </button>
        </div>

        {period === 'custom' && (
          <div className="custom-date-picker">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              placeholder="Từ ngày"
            />
            <span>đến</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              placeholder="Đến ngày"
            />
            <button className="btn-apply" onClick={handleCustomDateFilter}>
              Áp Dụng
            </button>
          </div>
        )}
      </div>

      {data && (
        <>
          {/* Cards thống kê tổng quan */}
          <div className="stats-grid">
            <div className="stat-card card-blue">
              <div className="stat-icon">📚</div>
              <div className="stat-content">
                <h3>{data.totalBooks.toLocaleString()}</h3>
                <p>Tổng Đầu Sách</p>
              </div>
            </div>

            <div className="stat-card card-green">
              <div className="stat-icon">👥</div>
              <div className="stat-content">
                <h3>{data.totalUsers.toLocaleString()}</h3>
                <p>Độc Giả Hoạt Động</p>
              </div>
            </div>

            <div className="stat-card card-orange">
              <div className="stat-icon">📖</div>
              <div className="stat-content">
                <h3>{data.totalLoans.toLocaleString()}</h3>
                <p>Lượt Mượn</p>
              </div>
            </div>

            <div className="stat-card card-purple">
              <div className="stat-icon">🔄</div>
              <div className="stat-content">
                <h3>{data.activeLoans.toLocaleString()}</h3>
                <p>Đang Mượn</p>
              </div>
            </div>

            <div className="stat-card card-red">
              <div className="stat-icon">⚠️</div>
              <div className="stat-content">
                <h3>{data.overdueLoans.toLocaleString()}</h3>
                <p>Quá Hạn</p>
              </div>
            </div>

            <div className="stat-card card-yellow">
              <div className="stat-icon">💰</div>
              <div className="stat-content">
                <h3>{data.totalFines.toLocaleString()}đ</h3>
                <p>Tiền Phạt</p>
              </div>
            </div>

            <div className="stat-card card-teal">
              <div className="stat-icon">💳</div>
              <div className="stat-content">
                <h3>{data.activeCards.toLocaleString()}</h3>
                <p>Thẻ Hoạt Động</p>
              </div>
            </div>

            <div className="stat-card card-pink">
              <div className="stat-icon">🔖</div>
              <div className="stat-content">
                <h3>{data.pendingReservations.toLocaleString()}</h3>
                <p>Yêu Cầu Chờ</p>
              </div>
            </div>

            <div className="stat-card card-indigo">
              <div className="stat-icon">✅</div>
              <div className="stat-content">
                <h3>{data.onTimeRate}%</h3>
                <p>Tỷ Lệ Trả Đúng Hạn</p>
              </div>
            </div>
          </div>

          {/* Biểu đồ xu hướng mượn/trả */}
          <div className="chart-section">
            <h3>📈 Xu Hướng Mượn & Trả Sách</h3>
            <div className="line-chart">
              <LineChart data={data.loanTrend} />
            </div>
          </div>

          {/* 2 cột: Top sách và Phân bố thể loại */}
          <div className="charts-row">
            <div className="chart-section half-width">
              <h3>🏆 Top 10 Sách Được Mượn Nhiều</h3>
              <div className="bar-chart">
                <BarChart data={data.topBooks} />
              </div>
            </div>

            <div className="chart-section half-width">
              <h3>🎯 Phân Bố Theo Thể Loại</h3>
              <div className="pie-chart">
                <PieChart data={data.categoryDistribution} />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// Component LineChart - Vẽ biểu đồ đường bằng SVG
function LineChart({ data }: { data: Array<{ date: string; loans: number; returns: number }> }) {
  if (!data || data.length === 0) {
    return <div className="chart-empty">Không có dữ liệu</div>;
  }

  const maxValue = Math.max(
    ...data.map((d) => Math.max(d.loans, d.returns))
  );
  const width = 1000;
  const height = 300;
  const padding = 40;

  const xStep = (width - padding * 2) / (data.length - 1 || 1);
  const yScale = (height - padding * 2) / (maxValue || 1);

  const loansPoints = data
    .map((d, i) => `${padding + i * xStep},${height - padding - d.loans * yScale}`)
    .join(' ');

  const returnsPoints = data
    .map((d, i) => `${padding + i * xStep},${height - padding - d.returns * yScale}`)
    .join(' ');

  return (
    <div className="chart-container">
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {/* Grid lines */}
        {[0, 25, 50, 75, 100].map((percent) => {
          const y = height - padding - (maxValue * percent / 100) * yScale;
          return (
            <g key={percent}>
              <line
                x1={padding}
                y1={y}
                x2={width - padding}
                y2={y}
                stroke="#e0e0e0"
                strokeWidth="1"
              />
              <text x={10} y={y + 5} fontSize="12" fill="#666">
                {Math.round((maxValue * percent) / 100)}
              </text>
            </g>
          );
        })}

        {/* Loans line */}
        <polyline
          points={loansPoints}
          fill="none"
          stroke="#3b82f6"
          strokeWidth="3"
        />
        {data.map((d, i) => (
          <circle
            key={`loan-${i}`}
            cx={padding + i * xStep}
            cy={height - padding - d.loans * yScale}
            r="4"
            fill="#3b82f6"
          />
        ))}

        {/* Returns line */}
        <polyline
          points={returnsPoints}
          fill="none"
          stroke="#10b981"
          strokeWidth="3"
        />
        {data.map((d, i) => (
          <circle
            key={`return-${i}`}
            cx={padding + i * xStep}
            cy={height - padding - d.returns * yScale}
            r="4"
            fill="#10b981"
          />
        ))}

        {/* X-axis labels */}
        {data.map((d, i) => {
          if (i % Math.ceil(data.length / 7) === 0) {
            return (
              <text
                key={`label-${i}`}
                x={padding + i * xStep}
                y={height - 10}
                fontSize="11"
                fill="#666"
                textAnchor="middle"
              >
                {new Date(d.date).toLocaleDateString('vi-VN', { month: 'short', day: 'numeric' })}
              </text>
            );
          }
          return null;
        })}
      </svg>

      <div className="chart-legend">
        <span className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#3b82f6' }}></span>
          Mượn
        </span>
        <span className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#10b981' }}></span>
          Trả
        </span>
      </div>
    </div>
  );
}

// Component BarChart - Top sách
function BarChart({ data }: { data: Array<{ title: string; loan_count: number }> }) {
  if (!data || data.length === 0) {
    return <div className="chart-empty">Không có dữ liệu</div>;
  }

  const maxCount = Math.max(...data.map((d) => d.loan_count));

  return (
    <div className="bar-chart-container">
      {data.map((item, index) => (
        <div key={index} className="bar-item">
          <div className="bar-label" title={item.title}>
            {item.title.length > 30 ? item.title.substring(0, 30) + '...' : item.title}
          </div>
          <div className="bar-wrapper">
            <div
              className="bar-fill"
              style={{
                width: `${(item.loan_count / maxCount) * 100}%`,
                backgroundColor: `hsl(${220 - index * 20}, 70%, 60%)`
              }}
            >
              <span className="bar-value">{item.loan_count}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// Component PieChart - Phân bố thể loại
function PieChart({ data }: { data: Array<{ category_name: string; book_count: number }> }) {
  if (!data || data.length === 0) {
    return <div className="chart-empty">Không có dữ liệu</div>;
  }

  const total = data.reduce((sum, d) => sum + d.book_count, 0);
  const colors = [
    '#3b82f6', '#10b981', '#f59e0b', '#ef4444', 
    '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'
  ];

  let currentAngle = 0;
  const slices = data.map((item, index) => {
    const percentage = (item.book_count / total) * 100;
    const angle = (item.book_count / total) * 360;
    const startAngle = currentAngle;
    currentAngle += angle;

    return {
      ...item,
      percentage: percentage.toFixed(1),
      startAngle,
      endAngle: currentAngle,
      color: colors[index % colors.length]
    };
  });

  const size = 300;
  const center = size / 2;
  const radius = size / 2 - 20;

  const polarToCartesian = (angle: number) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return {
      x: center + radius * Math.cos(rad),
      y: center + radius * Math.sin(rad)
    };
  };

  return (
    <div className="pie-chart-container">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {slices.map((slice, index) => {
          const start = polarToCartesian(slice.startAngle);
          const end = polarToCartesian(slice.endAngle);
          const largeArc = slice.endAngle - slice.startAngle > 180 ? 1 : 0;

          const pathData = [
            `M ${center} ${center}`,
            `L ${start.x} ${start.y}`,
            `A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`,
            'Z'
          ].join(' ');

          return (
            <path
              key={index}
              d={pathData}
              fill={slice.color}
              stroke="white"
              strokeWidth="2"
            />
          );
        })}
      </svg>

      <div className="pie-legend">
        {slices.map((slice, index) => (
          <div key={index} className="legend-item">
            <span
              className="legend-color"
              style={{ backgroundColor: slice.color }}
            ></span>
            <span className="legend-text">
              {slice.category_name} ({slice.percentage}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Statistics;
