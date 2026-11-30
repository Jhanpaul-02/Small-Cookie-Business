import { useState } from "react";
import "./styles.css";

const manilaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export default function AdminSalesReport({
  orders = [],
  isLoading = false,
  error = "",
}) {
  const todayKey = manilaDateFormatter.format(new Date());

  const [rangeType, setRangeType] = useState("week");
  const [customStart, setCustomStart] = useState(todayKey);
  const [customEnd, setCustomEnd] = useState(todayKey);

  const [year, month, day] = todayKey.split("-").map(Number);
  const today = new Date(Date.UTC(year, month - 1, day));

  let rangeStart = "";
  let rangeEnd = "";

  if (rangeType === "week") {
    const daysSinceMonday = (today.getUTCDay() + 6) % 7;
    const monday = new Date(today);
    monday.setUTCDate(today.getUTCDate() - daysSinceMonday);

    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);

    rangeStart = monday.toISOString().slice(0, 10);
    rangeEnd = sunday.toISOString().slice(0, 10);
  } else if (rangeType === "month") {
    rangeStart = `${year}-${String(month).padStart(2, "0")}-01`;
    rangeEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  } else {
    rangeStart = customStart;
    rangeEnd = customEnd;
  }

  const isDateRangeInvalid = !rangeStart || !rangeEnd || rangeStart > rangeEnd;

  const paidOrdersInRange = isDateRangeInvalid
    ? []
    : orders.filter((order) => {
        if (order.paymentStatus !== "paid" || !order.paidAt) return false;

        const paidDate = manilaDateFormatter.format(new Date(order.paidAt));
        return paidDate >= rangeStart && paidDate <= rangeEnd;
      });

  const totalRevenue = paidOrdersInRange.reduce(
    (sum, order) => sum + Number(order.totalAmount),
    0,
  );

  function handleDownloadCsv() {
    const csvRows = [
      ["Payment date (Manila)", "Order ID", "Paid amount (PHP)"],
      ...paidOrdersInRange.map((order) => [
        manilaDateFormatter.format(new Date(order.paidAt)),
        order.id,
        Number(order.totalAmount).toFixed(2),
      ]),
      [],
      ["Total revenue (PHP)", "", totalRevenue.toFixed(2)],
      ["Paid orders", "", String(paidOrdersInRange.length)],
    ];

    const csvContent = csvRows
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
      )
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csvContent], {
      type: "text/csv;charset=utf-8",
    });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = downloadUrl;
    link.download = `sales-report-${rangeStart}-to-${rangeEnd}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  }

  return (
    <section
      className="admin-sales-report"
      aria-labelledby="admin-sales-report-title"
    >
      <h2 id="admin-sales-report-title">Sales report</h2>

      <label htmlFor="admin-sales-report-range">Date range</label>
      <select
        id="admin-sales-report-range"
        value={rangeType}
        onChange={(event) => setRangeType(event.target.value)}
      >
        <option value="week">This week</option>
        <option value="month">This month</option>
        <option value="custom">Custom dates</option>
      </select>

      {rangeType === "custom" && (
        <div>
          <label>
            Start date
            <input
              type="date"
              value={customStart}
              onChange={(event) => setCustomStart(event.target.value)}
            />
          </label>

          <label>
            End date
            <input
              type="date"
              value={customEnd}
              onChange={(event) => setCustomEnd(event.target.value)}
            />
          </label>
        </div>
      )}

      {isLoading ? (
        <p role="status">Loading sales report...</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : isDateRangeInvalid ? (
        <p role="alert">Start date must be on or before end date.</p>
      ) : (
        <div>
          <p>
            Total paid revenue: ₱
            {totalRevenue.toLocaleString("en-PH", {
              maximumFractionDigits: 2,
            })}
          </p>
          <p>Paid orders: {paidOrdersInRange.length}</p>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={paidOrdersInRange.length === 0}
          >
            Download CSV
          </button>
        </div>
      )}
    </section>
  );
}
