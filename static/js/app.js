const state = { data: null, view: "overview", orderFilter: "All orders", chartPeriod: "This week", search: "" };
const root = document.getElementById("viewRoot");
const currency = new Intl.NumberFormat("en-IN");
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const money = (amount) => `₹${currency.format(amount)}`;

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Something went wrong. Please try again.");
  return body;
}

function toast(message, isError = false) {
  const element = document.createElement("div");
  element.className = `toast${isError ? " error" : ""}`;
  element.textContent = message;
  document.getElementById("toastRegion").append(element);
  window.setTimeout(() => element.remove(), 3300);
}

function statusClass(status) {
  return `status-${status.toLowerCase()}`;
}

function statusPill(status) {
  return `<span class="status-pill ${statusClass(status)}">${escapeHtml(status)}</span>`;
}

function setHeader() {
  const titles = {
    overview: ["Overview", "Good afternoon, Alex", "Here's what's happening at your restaurant today."],
    orders: ["Orders", "Orders & service", "Stay on top of every table, takeaway, and delivery."],
    menu: ["Menu", "A menu worth coming back for", "Keep your dishes, availability, and pricing in one place."],
    reservations: ["Reservations", "Reservations", "A little preparation makes every visit feel special."],
    inventory: ["Inventory", "Stock, in the know", "Keep an eye on ingredients before they run low."],
    customers: ["Customers", "Your regulars, remembered", "The people and moments that make your restaurant."],
  };
  const [breadcrumb, title, subtitle] = titles[state.view];
  document.getElementById("todayLabel").textContent = new Intl.DateTimeFormat("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric"
  }).format(new Date()).toUpperCase();
  document.getElementById("breadcrumb").textContent = breadcrumb;
  document.getElementById("pageTitle").innerHTML = `${title}${state.view === "overview" ? ' <span class="wave">✦</span>' : ""}`;
  document.getElementById("pageSubtitle").textContent = subtitle;
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === state.view));
}

function statsMarkup(metrics) {
  const stats = [
    { label: "Today's revenue", value: money(metrics.revenue), change: `↑ ${metrics.revenue_change}%`, foot: "vs. same day last week", icon: "↗", tone: "" },
    { label: "Total orders", value: metrics.orders, change: `↑ ${metrics.orders_change}%`, foot: "vs. same day last week", icon: "▤", tone: "orange" },
    { label: "Average order value", value: money(metrics.average_order), change: `↑ ${metrics.average_change}%`, foot: "vs. last 7 days", icon: "₹", tone: "blue" },
    { label: "Tables occupied", value: `${metrics.tables} / ${metrics.tables_total}`, change: "75% full", foot: "6 tables available", icon: "▦", tone: "purple" },
  ];
  return `<div class="stats-grid">${stats.map((item) => `
    <article class="stat-card">
      <div class="stat-top"><span>${item.label}</span><span class="stat-icon ${item.tone}">${item.icon}</span></div>
      <div class="stat-value-row"><strong class="stat-value">${item.value}</strong><span class="stat-change">${item.change}</span></div>
      <div class="stat-foot">${item.foot}</div>
    </article>`).join("")}</div>`;
}

function salesPanel(sales) {
  const max = Math.max(...sales.map((item) => item.amount));
  const grid = [30000, 20000, 10000].map((value) => `<span><small>${value / 1000}k</small></span>`).join("");
  return `<section class="panel">
    <div class="panel-head"><div><h2>Revenue overview</h2><p>A look at your week so far</p></div><select class="select-small" id="chartPeriod" aria-label="Chart period"><option ${state.chartPeriod === "This week" ? "selected" : ""}>This week</option><option ${state.chartPeriod === "Last week" ? "selected" : ""}>Last week</option></select></div>
    <div class="chart-summary"><strong>${money(sales[sales.length - 1].amount)}</strong><span>↑ 12.8%</span></div>
    <div class="chart-area"><div class="chart-grid">${grid}</div><div class="bar-chart">${sales.map((item, index) => `
      <div class="bar-column ${index === sales.length - 1 ? "today" : ""}" title="${escapeHtml(item.day)}: ${money(item.amount)}">
        <div class="bar" style="height:${Math.max(8, item.amount / max * 100)}%"></div><span class="bar-label">${escapeHtml(item.day)}</span>
      </div>`).join("")}</div></div>
    <div class="chart-legend"><i></i> Daily revenue</div>
  </section>`;
}

function orderAction(order) {
  const next = { New: "Start preparing", Preparing: "Mark ready", Ready: "Complete", Completed: "" }[order.status];
  if (!next) return `<span class="customer-sub">All done</span>`;
  const status = { New: "Preparing", Preparing: "Ready", Ready: "Completed" }[order.status];
  return `<button class="order-action" data-action="order-status" data-id="${escapeHtml(order.id)}" data-status="${status}">${next}</button>`;
}

function ordersTable(orders, compact = false) {
  const rows = orders.map((order) => `<tr>
    <td><span class="order-id">${escapeHtml(order.id)}</span></td>
    <td><div class="customer-name">${escapeHtml(order.customer)}</div><div class="customer-sub">${escapeHtml(order.items)}</div></td>
    <td>${escapeHtml(order.type)}${order.table !== "—" ? `<div class="customer-sub">${escapeHtml(order.table)}</div>` : ""}</td>
    <td>${escapeHtml(order.time)}</td>
    <td><strong>${money(order.total)}</strong></td>
    <td>${statusPill(order.status)}</td>
    ${compact ? "" : `<td>${orderAction(order)}</td>`}
  </tr>`).join("");
  return `<div class="table-wrap"><table><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>TYPE</th><th>TIME</th><th>TOTAL</th><th>STATUS</th>${compact ? "" : "<th>ACTION</th>"}</tr></thead><tbody>${rows || `<tr><td colspan="${compact ? 6 : 7}" class="empty-state">No orders match this view.</td></tr>`}</tbody></table></div>`;
}

function inventoryRows(items, compact = false) {
  return items.map((item) => {
    const low = item.stock <= item.minimum;
    const progress = Math.min(100, item.stock / (item.minimum * 2) * 100);
    return `<tr>
      <td><div class="customer-name">${escapeHtml(item.name)}</div><div class="customer-sub">${escapeHtml(item.category)} · ${escapeHtml(item.supplier)}</div></td>
      <td><strong>${item.stock} ${escapeHtml(item.unit)}</strong></td>
      <td><div class="inventory-progress"><i class="${low ? "" : "ok"}" style="width:${progress}%"></i></div></td>
      <td>${low ? '<span class="status-pill status-pending">Low stock</span>' : '<span class="status-pill status-ready">In stock</span>'}</td>
      ${compact ? "" : `<td><button class="small-action" data-action="restock" data-id="${item.id}">＋ Restock</button></td>`}
    </tr>`;
  }).join("");
}

function menuCard(item) {
  return `<article class="menu-card">
    <div class="menu-art tone-${escapeHtml(item.tone)}">${escapeHtml(item.emoji)}${item.available ? "" : '<span class="status-pill status-cancelled">Unavailable</span>'}</div>
    <div class="menu-card-body">
      <h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.category)} · ${item.orders} orders this week</p>
      <div class="menu-card-meta"><strong>${money(item.price)}</strong><span>Popular pick</span></div>
      <button class="button ${item.available ? "button-secondary" : "button-primary"}" data-action="toggle-menu" data-id="${item.id}">${item.available ? "Mark unavailable" : "Mark available"}</button>
    </div>
  </article>`;
}

function reservationTable(reservations) {
  const rows = reservations.map((reservation) => {
    const action = reservation.status === "Pending"
      ? `<button class="small-action" data-action="reservation-status" data-id="${reservation.id}" data-status="Confirmed">Confirm</button>`
      : reservation.status === "Confirmed"
        ? `<button class="small-action" data-action="reservation-status" data-id="${reservation.id}" data-status="Seated">Seat guests</button>`
        : statusPill(reservation.status);
    return `<tr><td><div class="customer-name">${escapeHtml(reservation.name)}</div><div class="customer-sub">${reservation.guests} guests</div></td><td>${escapeHtml(reservation.date)}</td><td><strong>${escapeHtml(reservation.time)}</strong></td><td>${escapeHtml(reservation.table)}</td><td>${statusPill(reservation.status)}</td><td>${action}</td></tr>`;
  }).join("");
  return `<div class="table-wrap"><table><thead><tr><th>GUEST</th><th>DATE</th><th>TIME</th><th>TABLE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function sectionPanel(title, subtitle, content, action = "") {
  return `<section class="panel wide-panel"><div class="panel-head"><div><h2>${title}</h2><p>${subtitle}</p></div>${action}</div>${content}</section>`;
}

function overviewMarkup(data) {
  const lowStock = data.inventory.filter((item) => item.stock <= item.minimum);
  const recentOrders = data.orders.slice(0, 4);
  const sales = state.chartPeriod === "Last week" ? data.sales_previous_week : data.sales;
  return `${statsMarkup(data.metrics)}
    <div class="dashboard-grid">
      ${salesPanel(sales)}
      <section class="panel"><div class="panel-head"><div><h2>Live orders <span class="live-dot"></span></h2><p>A real-time look at your service</p></div><button class="panel-link" data-view="orders">All orders →</button></div>
        ${ordersTable(recentOrders, true)}
      </section>
    </div>
    <div class="bottom-grid">
      <section class="panel"><div class="panel-head"><div><h2>Guest favourites</h2><p>Your most-loved dishes this week</p></div><button class="panel-link" data-view="menu">Full menu →</button></div>
        <div class="popular-list">${data.menu.slice().sort((a, b) => b.orders - a.orders).slice(0, 3).map((item, index) => `<div class="popular-row"><span class="food-emoji tone-${escapeHtml(item.tone)}">${escapeHtml(item.emoji)}</span><div class="popular-info"><strong>${escapeHtml(item.name)}</strong><small>${item.orders} orders this week</small></div><span class="popular-price">${money(item.price)}</span><span class="popular-rank">#${index + 1}</span></div>`).join("")}</div>
      </section>
      <section class="panel"><div class="panel-head"><div><h2>Needs a little love</h2><p>${lowStock.length} ingredients running low</p></div><button class="panel-link" data-view="inventory">Inventory →</button></div>
        <div class="stock-list">${lowStock.slice(0, 3).map((item) => `<div class="stock-row"><i class="stock-indicator"></i><div class="stock-copy"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.supplier)}</small></div><span class="stock-qty">${item.stock} ${escapeHtml(item.unit)} left</span></div>`).join("")}</div>
      </section>
    </div>`;
}

function viewMarkup() {
  const data = state.data;
  if (!data) return "";
  if (state.view === "overview") return overviewMarkup(data);
  if (state.view === "orders") {
    const filters = ["All orders", "New", "Preparing", "Ready", "Completed"];
    const orders = data.orders.filter((order) => {
      const filterMatch = state.orderFilter === "All orders" || order.status === state.orderFilter;
      const query = state.search.toLowerCase();
      const searchMatch = !query || `${order.id} ${order.customer} ${order.type} ${order.status}`.toLowerCase().includes(query);
      return filterMatch && searchMatch;
    });
    return `<div class="section-title"><div><h2>Service at a glance</h2><p>${data.orders.length} orders in your demo today</p></div><div class="section-actions"><button class="button button-secondary" data-action="export-orders">↓ Export</button><button class="button button-primary" data-action="new-order">＋ New order</button></div></div>
      <div class="filter-row">${filters.map((filter) => `<button class="filter-chip ${state.orderFilter === filter ? "active" : ""}" data-action="filter-orders" data-filter="${filter}">${filter}</button>`).join("")}</div>
      ${sectionPanel("All orders", "Follow each order from the kitchen to the table.", ordersTable(orders))}`;
  }
  if (state.view === "menu") {
    return `<div class="section-title"><div><h2>Your dishes, your way</h2><p>${data.menu.filter((item) => item.available).length} dishes currently available to guests</p></div><button class="button button-primary" data-action="add-menu">＋ Add menu item</button></div>
      <div class="menu-grid">${data.menu.map(menuCard).join("")}</div>`;
  }
  if (state.view === "reservations") {
    return `<div class="section-title"><div><h2>Tonight's table plan</h2><p>${data.reservations.length} reservations on the books · Tuesday, October 22</p></div><button class="button button-primary" data-action="new-reservation">＋ Add reservation</button></div>
      ${sectionPanel("Today's reservations", "Welcome every guest with a place ready for them.", reservationTable(data.reservations))}`;
  }
  if (state.view === "inventory") {
    const low = data.inventory.filter((item) => item.stock <= item.minimum).length;
    return `<div class="section-title"><div><h2>Ingredient watch</h2><p>${low} items below their preferred par level</p></div><button class="button button-primary" data-action="add-inventory">＋ Add ingredient</button></div>
      ${sectionPanel("All ingredients", "Sample quantities for your demo kitchen.", `<div class="table-wrap"><table><thead><tr><th>INGREDIENT</th><th>ON HAND</th><th>STOCK LEVEL</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>${inventoryRows(data.inventory)}</tbody></table></div>`)}`;
  }
  return `<div class="section-title"><div><h2>People behind the orders</h2><p>A sample of your returning guests and their visits.</p></div><button class="button button-secondary" data-action="export-customers">↓ Export guests</button></div>
    <div class="customer-grid">${data.customers.map((customer) => `<article class="customer-card"><div class="customer-card-head"><span class="customer-initials">${escapeHtml(customer.initials)}</span><div><strong>${escapeHtml(customer.name)}</strong><small>Last visit ${escapeHtml(customer.last_visit)}</small></div></div><div class="customer-stats"><span>Orders<b>${customer.orders}</b></span><span>Total spent<b>${money(customer.spent)}</b></span></div></article>`).join("")}</div>`;
}

function render() {
  if (!state.data) return;
  setHeader();
  root.innerHTML = viewMarkup();
  const freshOrders = state.data.orders.filter((order) => order.status === "New").length;
  document.getElementById("newOrderCount").textContent = freshOrders;
  document.getElementById("newOrderCount").classList.toggle("hidden", freshOrders === 0);
}

async function refresh() {
  try {
    state.data = await api("/api/dashboard");
    render();
  } catch (error) {
    root.innerHTML = `<div class="panel empty-state">Couldn't load the demo dashboard. ${escapeHtml(error.message)}</div>`;
    toast(error.message, true);
  }
}

async function changeOrderStatus(id, status) {
  try {
    await api(`/api/orders/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ status }) });
    await refresh();
    toast(`${id} marked ${status.toLowerCase()}.`);
  } catch (error) { toast(error.message, true); }
}

async function makeOrder() {
  try {
    const result = await api("/api/orders", { method: "POST", body: "{}" });
    state.view = "orders";
    await refresh();
    toast(`${result.order.id} added to the kitchen.`);
  } catch (error) { toast(error.message, true); }
}

async function doAction(button) {
  const { action, id, status } = button.dataset;
  try {
    if (action === "order-status") return await changeOrderStatus(id, status);
    if (action === "new-order") return await makeOrder();
    if (action === "filter-orders") {
      state.orderFilter = button.dataset.filter;
      return render();
    }
    if (action === "toggle-menu") {
      await api(`/api/menu/${id}`, { method: "PATCH" });
      await refresh();
      return toast("Menu availability updated.");
    }
    if (action === "restock") {
      await api(`/api/inventory/${id}/restock`, { method: "POST", body: "{}" });
      await refresh();
      return toast("Ingredient restocked in demo data.");
    }
    if (action === "reservation-status") {
      await api(`/api/reservations/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await refresh();
      return toast(`Reservation ${status.toLowerCase()}.`);
    }
    if (action === "export-orders") return downloadCsv("restaurant-demo-orders.csv", [["Order", "Customer", "Type", "Total", "Status"], ...state.data.orders.map((o) => [o.id, o.customer, o.type, o.total, o.status])]);
    if (action === "export-customers") return downloadCsv("restaurant-demo-guests.csv", [["Name", "Orders", "Total spent", "Last visit"], ...state.data.customers.map((c) => [c.name, c.orders, c.spent, c.last_visit])]);
    if (action === "add-menu") return openEntryDialog("menu");
    if (action === "new-reservation") return openEntryDialog("reservations");
    if (action === "add-inventory") return openEntryDialog("inventory");
  } catch (error) { toast(error.message, true); }
}

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
  toast("Your sample export is ready.");
}

const entryForms = {
  menu: {
    title: "Add a menu item",
    subtitle: "Create a sample dish for your restaurant menu.",
    endpoint: "/api/menu",
    success: "Menu item added to your demo.",
    fields: [
      { name: "name", label: "Dish name", placeholder: "e.g. Mango cheesecake", required: true, full: true },
      { name: "category", label: "Category", type: "select", options: ["Starters", "Mains", "Drinks", "Desserts"], required: true },
      { name: "price", label: "Price (₹)", type: "number", min: 1, required: true },
    ],
  },
  reservations: {
    title: "Add a reservation",
    subtitle: "Add a guest to today's sample seating plan.",
    endpoint: "/api/reservations",
    success: "Reservation added to today's plan.",
    fields: [
      { name: "name", label: "Guest name", placeholder: "e.g. Samira Shah", required: true, full: true },
      { name: "guests", label: "Number of guests", type: "number", min: 1, max: 30, required: true },
      { name: "time", label: "Reservation time", placeholder: "e.g. 7:30 PM", required: true },
    ],
  },
  inventory: {
    title: "Add an ingredient",
    subtitle: "Add a sample ingredient to your stock list.",
    endpoint: "/api/inventory",
    success: "Ingredient added to your demo inventory.",
    fields: [
      { name: "name", label: "Ingredient name", placeholder: "e.g. Extra virgin olive oil", required: true, full: true },
      { name: "category", label: "Category", placeholder: "e.g. Pantry", required: true },
      { name: "supplier", label: "Supplier", placeholder: "e.g. Green Basket", required: true },
      { name: "stock", label: "Current stock", type: "number", min: 0, required: true },
      { name: "unit", label: "Unit", placeholder: "e.g. bottles", required: true },
      { name: "minimum", label: "Low-stock threshold", type: "number", min: 1, required: true },
    ],
  },
};

function openEntryDialog(kind) {
  const config = entryForms[kind];
  const dialog = document.getElementById("entryDialog");
  document.getElementById("dialogTitle").textContent = config.title;
  document.getElementById("dialogSubtitle").textContent = config.subtitle;
  document.getElementById("dialogFields").innerHTML = config.fields.map((field) => {
    const type = field.type || "text";
    const common = `name="${field.name}" id="entry-${field.name}" ${field.required ? "required" : ""} ${field.min !== undefined ? `min="${field.min}"` : ""} ${field.max !== undefined ? `max="${field.max}"` : ""} placeholder="${field.placeholder || ""}"`;
    const control = type === "select"
      ? `<select ${common}>${field.options.map((option) => `<option value="${option}">${option}</option>`).join("")}</select>`
      : `<input type="${type}" ${common}>`;
    return `<label class="form-field ${field.full ? "full" : ""}" for="entry-${field.name}">${field.label}${control}</label>`;
  }).join("");
  document.getElementById("entryForm").dataset.kind = kind;
  dialog.showModal();
  dialog.querySelector("input, select")?.focus();
}

async function saveEntry(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const kind = form.dataset.kind;
  const config = entryForms[kind];
  const payload = Object.fromEntries(new FormData(form).entries());
  for (const field of config.fields) {
    if (field.type === "number") payload[field.name] = Number(payload[field.name]);
  }
  try {
    await api(config.endpoint, { method: "POST", body: JSON.stringify(payload) });
    document.getElementById("entryDialog").close();
    form.reset();
    await refresh();
    toast(config.success);
  } catch (error) { toast(error.message, true); }
}

document.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) {
    state.view = viewButton.dataset.view;
    state.search = "";
    document.getElementById("globalSearch").value = "";
    document.getElementById("sidebar").classList.remove("open");
    return render();
  }
  const actionButton = event.target.closest("[data-action]");
  if (actionButton) return void doAction(actionButton);
});

document.getElementById("newOrderButton").addEventListener("click", makeOrder);
document.getElementById("resetDemoButton").addEventListener("click", async () => {
  try {
    const result = await api("/api/demo/reset", { method: "POST" });
    state.data = result.data;
    state.view = "overview";
    state.orderFilter = "All orders";
    state.search = "";
    document.getElementById("globalSearch").value = "";
    render();
    toast("Demo data reset to its starting point.");
  } catch (error) { toast(error.message, true); }
});
document.getElementById("dismissBanner").addEventListener("click", () => document.querySelector(".demo-banner").remove());
document.getElementById("mobileMenu").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("globalSearch").addEventListener("input", (event) => {
  state.search = event.target.value.trim();
  if (state.search && state.view !== "orders") state.view = "orders";
  render();
});
document.getElementById("notificationButton").addEventListener("click", () => toast("You're all caught up on notifications."));
document.getElementById("entryForm").addEventListener("submit", saveEntry);
document.getElementById("closeDialog").addEventListener("click", () => document.getElementById("entryDialog").close());
document.getElementById("cancelDialog").addEventListener("click", () => document.getElementById("entryDialog").close());
document.addEventListener("change", (event) => {
  if (event.target.id === "chartPeriod") {
    state.chartPeriod = event.target.value;
    render();
  }
});
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.getElementById("globalSearch").focus();
  }
  if (event.key === "Escape") document.getElementById("sidebar").classList.remove("open");
});

refresh();
