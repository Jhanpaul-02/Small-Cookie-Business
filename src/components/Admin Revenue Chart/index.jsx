import "./styles.css";

const manilaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const manilaDayFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  weekday: "short",
});

export default function AdminRevenueChart({
  orders = [],
  isLoading = false,
  error = "",
}) {
  const [year, month, day] = manilaDateFormatter
    .format(new Date())
    .split("-")
    .map(Number);

  const today = new Date(Date.UTC(year, month - 1, day));
  const daysSinceMonday = (today.getUTCDay() + 6) % 7;
  const monday = new Date(today);
  monday.setUTCDate(today.getUTCDate() - daysSinceMonday);

  const weeklyRevenue = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setUTCDate(monday.getUTCDate() + index);

    return {
      dateKey: manilaDateFormatter.format(date),
      day: manilaDayFormatter.format(date),
      amount: 0,
    };
  });

  const revenueByDate = new Map(
    weeklyRevenue.map((day) => [day.dateKey, day]),
  );

  for (const order of orders) {
    if (order.paymentStatus !== "paid" || !order.paidAt) continue;

    const paymentDate = manilaDateFormatter.format(new Date(order.paidAt));
    const revenueDay = revenueByDate.get(paymentDate);

    if (revenueDay) {
      revenueDay.amount += order.totalAmount;
    }
  }

  const maxRevenue = Math.max(
    1,
    ...weeklyRevenue.map((item) => item.amount),
  );
  const hasRevenue = weeklyRevenue.some((item) => item.amount > 0);

  return (
    <section
      className="admin-revenue-chart"
      aria-labelledby="admin-revenue-chart-title"
    >
      <h2 id="admin-revenue-chart-title">Weekly revenue</h2>
      <p>Paid orders this week, Monday–Sunday (Manila time).</p>

      {isLoading ? (
        <p role="status">Loading revenue...</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          {!hasRevenue && <p>No paid orders this week yet.</p>}

          <div className="admin-revenue-chart__bars">
            {weeklyRevenue.map((item) => (
              <div className="admin-revenue-chart__day" key={item.dateKey}>
                <span>
                  ₱{item.amount.toLocaleString("en-PH", {
                    maximumFractionDigits: 2,
                  })}
                </span>
                <div className="admin-revenue-chart__track" aria-hidden="true">
                  <div
                    className="admin-revenue-chart__bar"
                    style={{
                      height: `${(item.amount / maxRevenue) * 100}%`,
                    }}
                  />
                </div>
                <span>{item.day}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}