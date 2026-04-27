import React, { useMemo, useState } from "react";
import {
  Upload,
  Search,
  DollarSign,
  Package,
  TrendingUp,
  Clock,
  Filter,
  BarChart3,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  if (!lines.length) return [];

  const parseLine = (line) => {
    const result = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      const next = line[i + 1];
      if (char === '"') {
        if (inQuotes && next === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        result.push(current);
        current = "";
      } else {
        current += char;
      }
    }
    result.push(current);
    return result.map((v) => v.trim());
  };

  const headers = parseLine(lines[0]);
  return lines
    .slice(1)
    .filter(Boolean)
    .map((line) => {
      const values = parseLine(line);
      const row = {};
      headers.forEach((header, index) => {
        row[header] = values[index] ?? "";
      });
      return row;
    });
}

function toNumber(value) {
  if (value === null || value === undefined) return 0;
  const cleaned = String(value)
    .replace(/[$,%\s]/g, "")
    .replace(/,/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(Math.round(value || 0));
}

function Dashboard() {
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [region, setRegion] = useState("All");
  const [channel, setChannel] = useState("All");
  const [itemType, setItemType] = useState("All");
  const [search, setSearch] = useState("");

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");
    setMessage("");

    try {
      const text = await file.text();
      const parsed = parseCSV(text);
      const requiredColumns = [
        "Region",
        "Country",
        "Item Type",
        "Sales Channel",
        "Order Priority",
        "Order Date",
        "Ship Date",
        "Units Sold",
        "Total Revenue",
        "Total Cost",
        "Total Profit",
      ];

      const headers = parsed[0] ? Object.keys(parsed[0]) : [];
      const missing = requiredColumns.filter((col) => !headers.includes(col));

      if (!parsed.length) {
        setRows([]);
        setError(
          "The CSV appears to be empty. Please upload a file with data.",
        );
        return;
      }

      if (missing.length) {
        setRows([]);
        setError(`Missing required columns: ${missing.join(", ")}`);
        return;
      }

      const enriched = parsed.map((row) => {
        const orderDate = new Date(row["Order Date"]);
        const shipDate = new Date(row["Ship Date"]);
        const shipDays =
          Number.isFinite(orderDate.getTime()) &&
          Number.isFinite(shipDate.getTime())
            ? Math.round((shipDate - orderDate) / (1000 * 60 * 60 * 24))
            : 0;
        return {
          ...row,
          "Units Sold": toNumber(row["Units Sold"]),
          "Total Revenue": toNumber(row["Total Revenue"]),
          "Total Cost": toNumber(row["Total Cost"]),
          "Total Profit": toNumber(row["Total Profit"]),
          _orderDate: orderDate,
          _shipDate: shipDate,
          _shipDays: shipDays,
        };
      });

      setRows(enriched);
      setFileName(file.name);
      setRegion("All");
      setChannel("All");
      setItemType("All");
      setSearch("");
      setMessage(
        `Loaded ${enriched.length} rows and ${Object.keys(enriched[0]).filter((k) => !k.startsWith("_")).length} columns`,
      );
    } catch (e) {
      setRows([]);
      setError(
        "There was a problem reading the CSV file. Please upload a valid CSV.",
      );
    }
  };

  const regions = useMemo(
    () => ["All", ...Array.from(new Set(rows.map((r) => r.Region))).sort()],
    [rows],
  );
  const channels = useMemo(
    () => [
      "All",
      ...Array.from(new Set(rows.map((r) => r["Sales Channel"]))).sort(),
    ],
    [rows],
  );
  const itemTypes = useMemo(
    () => [
      "All",
      ...Array.from(new Set(rows.map((r) => r["Item Type"]))).sort(),
    ],
    [rows],
  );

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const matchesRegion = region === "All" || row.Region === region;
      const matchesChannel =
        channel === "All" || row["Sales Channel"] === channel;
      const matchesItem = itemType === "All" || row["Item Type"] === itemType;
      const query = search.trim().toLowerCase();
      const matchesSearch =
        !query ||
        Object.values(row).some((value) =>
          String(value).toLowerCase().includes(query),
        );
      return matchesRegion && matchesChannel && matchesItem && matchesSearch;
    });
  }, [rows, region, channel, itemType, search]);

  const metrics = useMemo(() => {
    const totalRevenue = filteredRows.reduce(
      (sum, row) => sum + row["Total Revenue"],
      0,
    );
    const totalProfit = filteredRows.reduce(
      (sum, row) => sum + row["Total Profit"],
      0,
    );
    const totalUnits = filteredRows.reduce(
      (sum, row) => sum + row["Units Sold"],
      0,
    );
    const avgShipDays = filteredRows.length
      ? filteredRows.reduce((sum, row) => sum + row._shipDays, 0) /
        filteredRows.length
      : 0;
    const margin = totalRevenue ? (totalProfit / totalRevenue) * 100 : 0;
    return { totalRevenue, totalProfit, totalUnits, avgShipDays, margin };
  }, [filteredRows]);

  const regionChart = useMemo(() => {
    const map = new Map();
    filteredRows.forEach((row) => {
      map.set(row.Region, (map.get(row.Region) || 0) + row["Total Profit"]);
    });
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value);
  }, [filteredRows]);

  const monthlyChart = useMemo(() => {
    const map = new Map();
    filteredRows.forEach((row) => {
      const d = row._orderDate;
      if (!Number.isFinite(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const current = map.get(key) || { month: key, revenue: 0, profit: 0 };
      current.revenue += row["Total Revenue"];
      current.profit += row["Total Profit"];
      map.set(key, current);
    });
    return Array.from(map.values()).sort((a, b) =>
      a.month.localeCompare(b.month),
    );
  }, [filteredRows]);

  const itemPie = useMemo(() => {
    const map = new Map();
    filteredRows.forEach((row) => {
      map.set(
        row["Item Type"],
        (map.get(row["Item Type"]) || 0) + row["Total Revenue"],
      );
    });
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [filteredRows]);

  const topRows = useMemo(() => {
    return [...filteredRows]
      .sort((a, b) => b["Total Profit"] - a["Total Profit"])
      .slice(0, 12);
  }, [filteredRows]);

  const insights = useMemo(() => {
    if (!filteredRows.length) return [];

    const topRegion = regionChart[0];
    const topItem = [...filteredRows].reduce((acc, row) => {
      acc[row["Item Type"]] =
        (acc[row["Item Type"]] || 0) + row["Total Profit"];
      return acc;
    }, {});
    const bestItem = Object.entries(topItem).sort((a, b) => b[1] - a[1])[0];
    const onlineProfit = filteredRows
      .filter((r) => r["Sales Channel"] === "Online")
      .reduce((sum, r) => sum + r["Total Profit"], 0);
    const offlineProfit = filteredRows
      .filter((r) => r["Sales Channel"] === "Offline")
      .reduce((sum, r) => sum + r["Total Profit"], 0);

    return [
      topRegion
        ? `${topRegion.name} is the strongest region in the current view, generating ${formatMoney(topRegion.value)} in profit.`
        : null,
      bestItem
        ? `${bestItem[0]} is the most profitable item type in the current selection, contributing ${formatMoney(bestItem[1])} in profit.`
        : null,
      `The current filtered profit margin is ${metrics.margin.toFixed(1)}%, which helps show how efficiently revenue is turning into profit.`,
      `${offlineProfit >= onlineProfit ? "Offline" : "Online"} sales currently outperform ${offlineProfit >= onlineProfit ? "online" : "offline"} sales in profit.`,
    ].filter(Boolean);
  }, [filteredRows, regionChart, metrics.margin]);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                Global Sales Performance Dashboard
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Upload the sales CSV to explore revenue, profit, units sold,
                shipping speed, and product performance through an interactive
                dashboard.
              </p>
            </div>
            <div className="rounded-2xl border border-dashed border-slate-300 p-4">
              <Label
                htmlFor="csv-upload"
                className="mb-2 flex items-center gap-2 text-sm font-medium"
              >
                <Upload className="h-4 w-4" /> Upload CSV
              </Label>
              <Input
                id="csv-upload"
                type="file"
                accept=".csv"
                onChange={handleUpload}
                className="max-w-xs"
              />
              {fileName && (
                <p className="mt-2 text-xs text-slate-500">
                  Current file: {fileName}
                </p>
              )}
            </div>
          </div>
          {message && (
            <div className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {message}
            </div>
          )}
          {error && (
            <div className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card className="rounded-3xl shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Revenue</p>
                  <p className="mt-2 text-2xl font-bold">
                    {formatMoney(metrics.totalRevenue)}
                  </p>
                </div>
                <DollarSign className="h-8 w-8 text-slate-400" />
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-3xl shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Profit</p>
                  <p className="mt-2 text-2xl font-bold">
                    {formatMoney(metrics.totalProfit)}
                  </p>
                </div>
                <TrendingUp className="h-8 w-8 text-slate-400" />
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-3xl shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Units Sold</p>
                  <p className="mt-2 text-2xl font-bold">
                    {formatNumber(metrics.totalUnits)}
                  </p>
                </div>
                <Package className="h-8 w-8 text-slate-400" />
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-3xl shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Avg Ship Days</p>
                  <p className="mt-2 text-2xl font-bold">
                    {metrics.avgShipDays.toFixed(1)}
                  </p>
                </div>
                <Clock className="h-8 w-8 text-slate-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-3xl shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" /> Interactive Filters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div>
                <Label className="mb-2 block">Region</Label>
                <Select value={region} onValueChange={setRegion}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {regions.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-2 block">Sales Channel</Label>
                <Select value={channel} onValueChange={setChannel}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {channels.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-2 block">Item Type</Label>
                <Select value={itemType} onValueChange={setItemType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {itemTypes.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-2 block">Search Table</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search country, item, region..."
                    className="pl-9"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card className="rounded-3xl shadow-sm">
            <CardHeader>
              <CardTitle>Profit by Region</CardTitle>
            </CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionChart}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11 }}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis
                    tickFormatter={(v) => `$${(v / 1000000).toFixed(0)}M`}
                  />
                  <Tooltip formatter={(value) => formatMoney(value)} />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="rounded-3xl shadow-sm">
            <CardHeader>
              <CardTitle>Revenue Trend Over Time</CardTitle>
            </CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyChart}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11 }}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tickFormatter={(v) => `$${(v / 1000000).toFixed(0)}M`}
                  />
                  <Tooltip formatter={(value) => formatMoney(value)} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    strokeWidth={3}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="profit"
                    strokeWidth={3}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-5">
          <Card className="rounded-3xl shadow-sm xl:col-span-2">
            <CardHeader>
              <CardTitle>Top Item Types by Revenue</CardTitle>
            </CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={itemPie}
                    dataKey="value"
                    nameKey="name"
                    outerRadius={100}
                    label
                  />
                  <Tooltip formatter={(value) => formatMoney(value)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="rounded-3xl shadow-sm xl:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" /> Insights
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {rows.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Upload the CSV to generate dynamic insights based on the
                    current filters.
                  </p>
                ) : (
                  insights.map((insight, index) => (
                    <div
                      key={index}
                      className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-700"
                    >
                      {insight}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-3xl shadow-sm">
          <CardHeader>
            <CardTitle>Searchable Data Table</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-3 flex items-center justify-between text-sm text-slate-500">
              <span>Showing {filteredRows.length} filtered rows</span>
              <span>Sorted by highest profit</span>
            </div>
            <div className="overflow-x-auto rounded-2xl border">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-100 text-left">
                  <tr>
                    <th className="px-4 py-3">Country</th>
                    <th className="px-4 py-3">Region</th>
                    <th className="px-4 py-3">Item Type</th>
                    <th className="px-4 py-3">Channel</th>
                    <th className="px-4 py-3">Units Sold</th>
                    <th className="px-4 py-3">Revenue</th>
                    <th className="px-4 py-3">Profit</th>
                    <th className="px-4 py-3">Ship Days</th>
                  </tr>
                </thead>
                <tbody>
                  {topRows.map((row, index) => (
                    <tr
                      key={`${row["Order ID"]}-${index}`}
                      className="border-t"
                    >
                      <td className="px-4 py-3">{row.Country}</td>
                      <td className="px-4 py-3">{row.Region}</td>
                      <td className="px-4 py-3">{row["Item Type"]}</td>
                      <td className="px-4 py-3">{row["Sales Channel"]}</td>
                      <td className="px-4 py-3">
                        {formatNumber(row["Units Sold"])}
                      </td>
                      <td className="px-4 py-3">
                        {formatMoney(row["Total Revenue"])}
                      </td>
                      <td className="px-4 py-3">
                        {formatMoney(row["Total Profit"])}
                      </td>
                      <td className="px-4 py-3">{row._shipDays}</td>
                    </tr>
                  ))}
                  {rows.length > 0 && topRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        No rows match the current filters.
                      </td>
                    </tr>
                  )}
                  {rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        Upload the CSV to populate the dashboard and table.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default Dashboard;
