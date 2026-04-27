import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const colors = [
  "#2563eb",
  "#16a34a",
  "#f97316",
  "#9333ea",
  "#dc2626",
  "#0891b2",
  "#7c3aed",
  "#0f766e",
];

function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"' && insideQuotes && nextChar === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(value.trim());
      value = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && nextChar === "\n") {
        i++;
      }

      row.push(value.trim());

      if (row.some((cell) => cell !== "")) {
        rows.push(row);
      }

      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  if (value || row.length > 0) {
    row.push(value.trim());

    if (row.some((cell) => cell !== "")) {
      rows.push(row);
    }
  }

  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0].map(cleanHeader);

  function cleanHeader(header) {
    return String(header)
      .trim()
      .toLowerCase()
      .replace(/\uFEFF/g, "")
      .replace(/[^a-z0-9]/g, "");
  }

  function get(row, possibleNames) {
    for (const name of possibleNames) {
      const index = headers.indexOf(cleanHeader(name));

      if (index !== -1) {
        return row[index] || "";
      }
    }

    return "";
  }

  function cleanNumber(rawValue) {
    const cleaned = String(rawValue)
      .replace(/[$,]/g, "")
      .replace(/[^\d.-]/g, "");

    return Number(cleaned) || 0;
  }

  return rows
    .slice(1)
    .map((row) => {
      const date = get(row, [
        "Order Date",
        "Date",
        "OrderDate",
        "Order_Date",
        "Month",
      ]);

      const region = get(row, ["Region", "Sales Region", "Territory"]);

      const country = get(row, ["Country", "State", "Market"]);

      const product = get(row, [
        "Item Type",
        "Product",
        "Product Name",
        "Item",
        "SKU",
      ]);

      const category = get(row, [
        "Sales Channel",
        "Category",
        "Product Category",
        "Segment",
        "Channel",
      ]);

      const sales = get(row, [
        "Total Revenue",
        "Sales",
        "Revenue",
        "Amount",
        "Total Sales",
      ]);

      const units = get(row, [
        "Units Sold",
        "Units",
        "Quantity",
        "Qty",
        "Order Quantity",
      ]);

      const profit = get(row, ["Total Profit", "Profit"]);

      return {
        date: date || "Unknown",
        region: region || "Unknown",
        country: country || "Unknown",
        product: product || "Unknown",
        category: category || "Uncategorized",
        sales: cleanNumber(sales),
        units: cleanNumber(units),
        profit: cleanNumber(profit),
      };
    })
    .filter(
      (item) => item.date !== "Unknown" || item.sales > 0 || item.units > 0,
    );
}

function groupBy(data, key, valueKey = "sales") {
  const grouped = {};

  data.forEach((item) => {
    const label = item[key] || "Unknown";
    grouped[label] = (grouped[label] || 0) + Number(item[valueKey] || 0);
  });

  return Object.entries(grouped)
    .map(([name, value]) => ({
      name,
      value,
    }))
    .sort((a, b) => b.value - a.value);
}

function groupByMonth(data) {
  const grouped = {};

  data.forEach((item) => {
    const month = getMonthLabel(item.date);
    grouped[month] = (grouped[month] || 0) + Number(item.sales || 0);
  });

  return Object.entries(grouped)
    .map(([month, sales]) => ({ month, sales }))
    .sort((a, b) => {
      const aDate = new Date(a.month);
      const bDate = new Date(b.month);

      if (Number.isNaN(aDate.getTime()) || Number.isNaN(bDate.getTime())) {
        return a.month.localeCompare(b.month);
      }

      return aDate - bDate;
    });
}

function getMonthLabel(dateValue) {
  const date = new Date(dateValue);

  if (!Number.isNaN(date.getTime())) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
  }

  return dateValue || "Unknown";
}

function money(value) {
  return Number(value || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

function shortMoney(value) {
  const number = Number(value || 0);

  if (Math.abs(number) >= 1_000_000_000) {
    return `$${(number / 1_000_000_000).toFixed(1)}B`;
  }

  if (Math.abs(number) >= 1_000_000) {
    return `$${(number / 1_000_000).toFixed(1)}M`;
  }

  if (Math.abs(number) >= 1_000) {
    return `$${(number / 1_000).toFixed(1)}K`;
  }

  return money(number);
}

function App() {
  const [data, setData] = useState([]);
  const [region, setRegion] = useState("All");
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");

  const regions = useMemo(
    () => ["All", ...new Set(data.map((d) => d.region).filter(Boolean))],
    [data],
  );

  const categories = useMemo(
    () => ["All", ...new Set(data.map((d) => d.category).filter(Boolean))],
    [data],
  );

  const filteredData = useMemo(() => {
    return data.filter((item) => {
      const matchesRegion = region === "All" || item.region === region;
      const matchesCategory = category === "All" || item.category === category;
      const searchValue = search.toLowerCase().trim();

      const matchesSearch =
        searchValue === "" ||
        item.product.toLowerCase().includes(searchValue) ||
        item.category.toLowerCase().includes(searchValue) ||
        item.region.toLowerCase().includes(searchValue) ||
        item.country.toLowerCase().includes(searchValue);

      return matchesRegion && matchesCategory && matchesSearch;
    });
  }, [data, region, category, search]);

  const totalSales = filteredData.reduce(
    (sum, item) => sum + Number(item.sales || 0),
    0,
  );

  const totalUnits = filteredData.reduce(
    (sum, item) => sum + Number(item.units || 0),
    0,
  );

  const totalProfit = filteredData.reduce(
    (sum, item) => sum + Number(item.profit || 0),
    0,
  );

  const topProduct =
    filteredData.length === 0
      ? "No data"
      : [...filteredData].sort(
          (a, b) => Number(b.sales || 0) - Number(a.sales || 0),
        )[0]?.product || "N/A";

  const salesByRegion = groupBy(filteredData, "region", "sales");
  const salesByCategory = groupBy(filteredData, "category", "sales");
  const salesByMonth = groupByMonth(filteredData);
  const unitsByProduct = groupBy(filteredData, "product", "units").slice(0, 10);

  function handleUpload(event) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const reader = new FileReader();

    reader.onload = (e) => {
      const text = e.target.result;
      const parsed = parseCSV(text);

      if (parsed.length > 0) {
        setData(parsed);
        setRegion("All");
        setCategory("All");
        setSearch("");
      } else {
        alert(
          "Could not read the CSV. Make sure the file has headers and rows.",
        );
      }
    };

    reader.readAsText(file);
    event.target.value = "";
  }

  return (
    <div style={styles.page}>
      <style>{`
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          font-family: Arial, Helvetica, sans-serif;
          background: #f3f4f6;
          color: #111827;
        }

        button, input, select {
          font-family: inherit;
        }

        @media (max-width: 900px) {
          .filters-grid {
            grid-template-columns: 1fr !important;
          }

          .kpi-grid {
            grid-template-columns: 1fr !important;
          }

          .chart-grid {
            grid-template-columns: 1fr !important;
          }

          .page-header {
            flex-direction: column;
          }
        }
      `}</style>

      <header className="page-header" style={styles.header}>
        <div>
          <h1 style={styles.title}>Sales Dashboard</h1>
          <p style={styles.subtitle}>
            Upload a CSV to analyze sales performance by region, sales channel,
            item type, and month.
          </p>
        </div>

        <label style={styles.uploadButton}>
          Upload CSV
          <input
            type="file"
            accept=".csv"
            onChange={handleUpload}
            style={{ display: "none" }}
          />
        </label>
      </header>

      <section className="filters-grid" style={styles.filters}>
        <div style={styles.field}>
          <label style={styles.label}>Search</label>
          <input
            style={styles.input}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item, country, channel, or region"
          />
        </div>

        <div style={styles.field}>
          <label style={styles.label}>Region</label>
          <select
            style={styles.input}
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div style={styles.field}>
          <label style={styles.label}>Sales Channel</label>
          <select
            style={styles.input}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <button
          style={styles.resetButton}
          onClick={() => {
            setRegion("All");
            setCategory("All");
            setSearch("");
          }}
        >
          Reset Filters
        </button>
      </section>

      {data.length === 0 && (
        <section style={styles.emptyState}>
          <h2 style={styles.emptyTitle}>No CSV uploaded yet</h2>
          <p style={styles.emptyText}>
            Click Upload CSV to load your sales data. The dashboard will update
            automatically after the file is uploaded.
          </p>
        </section>
      )}

      <section className="kpi-grid" style={styles.kpiGrid}>
        <KpiCard
          title="Total Revenue"
          value={money(totalSales)}
          note="Revenue from selected records"
        />
        <KpiCard
          title="Total Profit"
          value={money(totalProfit)}
          note="Profit from selected records"
        />
        <KpiCard
          title="Units Sold"
          value={totalUnits.toLocaleString()}
          note="Total quantity sold"
        />
        <KpiCard
          title="Top Item Type"
          value={topProduct}
          note="Highest individual revenue row"
        />
      </section>

      <section className="chart-grid" style={styles.chartGrid}>
        <ChartCard title="Revenue by Region">
          {salesByRegion.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={salesByRegion}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={80}
                />
                <YAxis tickFormatter={shortMoney} />
                <Tooltip formatter={(value) => money(value)} />
                <Bar dataKey="value" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Revenue by Month">
          {salesByMonth.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={salesByMonth}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={shortMoney} />
                <Tooltip formatter={(value) => money(value)} />
                <Line
                  type="monotone"
                  dataKey="sales"
                  stroke="#16a34a"
                  strokeWidth={3}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Revenue by Sales Channel">
          {salesByCategory.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={salesByCategory}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={95}
                  label={({ name }) => name}
                >
                  {salesByCategory.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={colors[index % colors.length]}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => money(value)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Units Sold by Item Type">
          {unitsByProduct.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={unitsByProduct}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={80}
                />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#f97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </section>

      <section style={styles.tableCard}>
        <div style={styles.tableHeader}>
          <h2 style={styles.cardTitle}>Sales Records</h2>
          <p style={styles.tableNote}>{filteredData.length} records shown</p>
        </div>

        {filteredData.length === 0 ? (
          <p style={styles.noRecords}>No records to display yet.</p>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Order Date</th>
                  <th style={styles.th}>Region</th>
                  <th style={styles.th}>Country</th>
                  <th style={styles.th}>Item Type</th>
                  <th style={styles.th}>Sales Channel</th>
                  <th style={styles.th}>Revenue</th>
                  <th style={styles.th}>Profit</th>
                  <th style={styles.th}>Units</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((item, index) => (
                  <tr key={`${item.date}-${item.product}-${index}`}>
                    <td style={styles.td}>{item.date}</td>
                    <td style={styles.td}>{item.region}</td>
                    <td style={styles.td}>{item.country}</td>
                    <td style={styles.td}>{item.product}</td>
                    <td style={styles.td}>{item.category}</td>
                    <td style={styles.td}>{money(item.sales)}</td>
                    <td style={styles.td}>{money(item.profit)}</td>
                    <td style={styles.td}>{item.units.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function KpiCard({ title, value, note }) {
  return (
    <div style={styles.kpiCard}>
      <p style={styles.kpiTitle}>{title}</p>
      <h2 style={styles.kpiValue}>{value}</h2>
      <p style={styles.kpiNote}>{note}</p>
    </div>
  );
}

function ChartCard({ title, children }) {
  return (
    <div style={styles.chartCard}>
      <h2 style={styles.cardTitle}>{title}</h2>
      {children}
    </div>
  );
}

function EmptyChart() {
  return <div style={styles.emptyChart}>Upload a CSV to show this chart.</div>;
}

const styles = {
  page: {
    minHeight: "100vh",
    padding: "32px",
    background: "#f3f4f6",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "24px",
    marginBottom: "24px",
  },
  title: {
    margin: 0,
    fontSize: "36px",
    fontWeight: 800,
  },
  subtitle: {
    marginTop: "8px",
    maxWidth: "760px",
    color: "#4b5563",
    lineHeight: 1.5,
  },
  uploadButton: {
    background: "#111827",
    color: "white",
    padding: "12px 18px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },
  filters: {
    display: "grid",
    gridTemplateColumns: "2fr 1fr 1fr auto",
    gap: "16px",
    background: "white",
    padding: "18px",
    borderRadius: "16px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
    marginBottom: "24px",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  label: {
    fontSize: "14px",
    fontWeight: 700,
    color: "#374151",
  },
  input: {
    height: "42px",
    border: "1px solid #d1d5db",
    borderRadius: "10px",
    padding: "0 12px",
    fontSize: "14px",
    background: "white",
  },
  resetButton: {
    alignSelf: "end",
    height: "42px",
    border: "1px solid #d1d5db",
    borderRadius: "10px",
    padding: "0 16px",
    background: "white",
    cursor: "pointer",
    fontWeight: 700,
  },
  emptyState: {
    background: "white",
    padding: "24px",
    borderRadius: "16px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
    marginBottom: "24px",
    border: "1px dashed #cbd5e1",
  },
  emptyTitle: {
    margin: "0 0 8px",
    fontSize: "22px",
    fontWeight: 800,
  },
  emptyText: {
    margin: 0,
    color: "#4b5563",
    lineHeight: 1.5,
  },
  kpiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "16px",
    marginBottom: "24px",
  },
  kpiCard: {
    background: "white",
    padding: "20px",
    borderRadius: "16px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
  },
  kpiTitle: {
    margin: 0,
    color: "#6b7280",
    fontWeight: 700,
    fontSize: "14px",
  },
  kpiValue: {
    margin: "10px 0 6px",
    fontSize: "24px",
    fontWeight: 800,
  },
  kpiNote: {
    margin: 0,
    color: "#6b7280",
    fontSize: "13px",
  },
  chartGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: "16px",
    marginBottom: "24px",
  },
  chartCard: {
    background: "white",
    padding: "20px",
    borderRadius: "16px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
  },
  cardTitle: {
    margin: "0 0 16px",
    fontSize: "20px",
    fontWeight: 800,
  },
  emptyChart: {
    height: "300px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#6b7280",
    background: "#f9fafb",
    border: "1px dashed #d1d5db",
    borderRadius: "12px",
    fontWeight: 700,
  },
  tableCard: {
    background: "white",
    padding: "20px",
    borderRadius: "16px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
  },
  tableHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
  },
  tableNote: {
    color: "#6b7280",
    margin: 0,
  },
  noRecords: {
    color: "#6b7280",
    margin: "12px 0 0",
  },
  tableWrapper: {
    overflowX: "auto",
    maxHeight: "650px",
    overflowY: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
  },
  th: {
    textAlign: "left",
    padding: "12px",
    borderBottom: "1px solid #e5e7eb",
    background: "#f9fafb",
    color: "#374151",
    fontSize: "14px",
    position: "sticky",
    top: 0,
    zIndex: 1,
  },
  td: {
    padding: "12px",
    borderBottom: "1px solid #e5e7eb",
    fontSize: "14px",
    whiteSpace: "nowrap",
  },
};

createRoot(document.getElementById("root")).render(<App />);
