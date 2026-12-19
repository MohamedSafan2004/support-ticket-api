"use strict";

const app = document.getElementById("app");
const state = { token: localStorage.getItem("token"), user: null };

const STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
const PRIORITIES = ["LOW", "MEDIUM", "HIGH"];
const PAGE_SIZE = 20;

const STATUS_HELP = {
  OPEN: "Waiting for our team to pick it up.",
  IN_PROGRESS: "Our team is working on it.",
  RESOLVED: "An answer or fix was given. Reply if it is not solved.",
  CLOSED: "Finished. No more replies.",
};

const isStaff = () => state.user?.role !== "CUSTOMER";
const isAdmin = () => state.user?.role === "ADMIN";
const label = (value) => value.replace("_", " ").toLowerCase();
const when = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function ago(iso) {
  const minutes = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days}d ago` : new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
}

// children are always added as text nodes, so ticket content can never inject markup
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key === "class") el.className = value;
    else if (value !== false && value != null) el.setAttribute(key, value);
  }
  el.append(...children.flat().filter((child) => child != null && child !== false));
  return el;
}

function firstError(data) {
  if (!data) return null;
  const field = data.errors && Object.values(data.errors).flat()[0];
  return field ?? data.message;
}

async function api(path, { method = "GET", body } = {}) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  const res = await fetch(path, { method, headers, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => null);

  if (res.status === 401 && state.token) signOut();
  if (!res.ok) throw new Error(firstError(data) ?? "Something went wrong");
  return data;
}

function signIn({ token, user }) {
  state.token = token;
  state.user = user;
  localStorage.setItem("token", token);
  location.hash = "";
  render();
}

function signOut() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("token");
  location.hash = "";
  render();
}

function field(name, text, control, hint) {
  return h("div", { class: "field" }, h("label", { for: name }, text), control, hint && h("p", { class: "hint" }, hint));
}

// runs an async action, shows its error in `target` and keeps the button disabled meanwhile
function submitHandler(target, button, action) {
  return async (event) => {
    event.preventDefault();
    target.textContent = "";
    button.disabled = true;
    try {
      await action(new FormData(event.target));
    } catch (error) {
      target.textContent = error.message;
      button.disabled = false;
    }
  };
}

const statusEl = (status) => h("span", { class: `status s-${status}` }, label(status));

function select(name, items, value, onchange) {
  return h(
    "select",
    { class: "input", "aria-label": name, onchange },
    ...items.map(([optionValue, text]) => h("option", { value: optionValue, selected: optionValue === value }, text)),
  );
}

const statusItems = STATUSES.map((s) => [s, label(s)]);
const priorityItems = PRIORITIES.map((p) => [p, label(p)]);

function authSide() {
  const step = (no, title, text) =>
    h("li", {}, h("span", { class: "step-no" }, no), h("div", {}, h("strong", {}, title), h("span", {}, text)));

  return h(
    "aside",
    { class: "auth-side" },
    h("span", { class: "brand" }, "Support Tickets"),
    h(
      "div",
      {},
      h("p", { class: "lead" }, "A help desk where customers report a problem and a support team solves it."),
      h(
        "ol",
        { class: "steps" },
        step("1", "Open a ticket", "A ticket is one request for help. Describe your problem once."),
        step("2", "Get a reply", "Support agents answer on the ticket, so the whole conversation stays in one place."),
        step("3", "Follow the progress", "Every ticket moves from Open to Resolved to Closed."),
      ),
    ),
  );
}

function authView(mode = "login") {
  const register = mode === "register";
  const error = h("p", { class: "error", role: "alert" });
  const button = h("button", { class: "btn primary" }, register ? "Create account" : "Sign in");

  const form = h(
    "form",
    {
      onsubmit: submitHandler(error, button, async (data) => {
        const credentials = { email: data.get("email"), password: data.get("password") };
        signIn(await api(register ? "/auth/register" : "/auth/login", { method: "POST", body: credentials }));
      }),
    },
    field("email", "Email", h("input", { class: "input", id: "email", name: "email", type: "email", required: true, autocomplete: "email" })),
    field(
      "password",
      "Password",
      h("input", {
        class: "input", id: "password", name: "password", type: "password", required: true,
        minlength: register ? 8 : 1, autocomplete: register ? "new-password" : "current-password",
      }),
    ),
    error,
    button,
  );

  const toggle = h(
    "button",
    { class: "link", type: "button", onclick: () => app.replaceChildren(authView(register ? "login" : "register")) },
    register ? "Sign in" : "Create one",
  );

  return h(
    "div",
    { class: "auth" },
    authSide(),
    h(
      "section",
      { class: "auth-main" },
      h(
        "div",
        { class: "auth-box" },
        h("h1", {}, register ? "Create your account" : "Welcome back"),
        h("p", { class: "muted" }, register ? "Create a customer account to ask for help. Staff accounts are set up by an admin." : "Sign in to open a ticket (a request for help) or follow one you already have."),
        form,
        h("p", { class: "switch" }, register ? "Already registered? " : "No account yet? ", toggle),
      ),
    ),
  );
}

function shell(content, active) {
  const link = (href, text, key) =>
    h("a", { href, class: active === key ? "active" : null, "aria-current": active === key ? "page" : null }, text);

  return h(
    "div",
    { class: "layout" },
    h(
      "aside",
      { class: "sidebar" },
      h("a", { class: "brand", href: "#/" }, "Support Tickets"),
      h("nav", { class: "nav" }, link("#/", isStaff() ? "All tickets" : "My tickets", "list"), !isStaff() && link("#/new", "New ticket", "new")),
      h(
        "div",
        { class: "account" },
        h("strong", {}, state.user.email),
        h("span", { class: "role" }, label(state.user.role)),
        h("button", { class: "signout", onclick: signOut }, "Sign out"),
      ),
    ),
    h("main", { class: "content" }, content),
  );
}

function listHash({ status = "", page = 1 }) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", page);
  const query = params.toString();
  return query ? `#/?${query}` : "#/";
}

function statStrip(stats) {
  const cell = (text, value) =>
    h("div", { class: "stat" }, h("span", { class: "stat-label" }, text), h("span", { class: "stat-value" }, String(value ?? 0)));
  return h("div", { class: "stats" }, ...STATUSES.map((s) => cell(label(s), stats.byStatus[s])), cell("Unassigned", stats.unassignedActive));
}

async function listView() {
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const status = STATUSES.includes(params.get("status")) ? params.get("status") : "";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const query = new URLSearchParams({ page, limit: PAGE_SIZE });
  if (status) query.set("status", status);
  const [data, stats] = await Promise.all([api(`/tickets?${query}`), isAdmin() ? api("/admin/stats") : null]);

  const tabs = h(
    "nav",
    { class: "tabs", "aria-label": "Filter by status" },
    ...[["", "All"], ...statusItems].map(([value, text]) =>
      h("a", { href: listHash({ status: value }), class: value === status ? "active" : null }, text),
    ),
  );

  const rows = data.items.map((t) =>
    h(
      "tr",
      { onclick: () => (location.hash = `#/t/${t.id}`) },
      h("td", { class: "mono muted" }, `#${t.number}`),
      h(
        "td",
        {},
        h("a", { class: "subject", href: `#/t/${t.id}`, onclick: (e) => e.stopPropagation() }, t.subject),
        isStaff() && h("span", { class: "sub-line" }, t.customer?.email),
      ),
      h("td", {}, statusEl(t.status)),
      h("td", { class: `hide-sm cap p-${t.priority}` }, label(t.priority)),
      h("td", { class: "hide-sm muted", title: when(t.createdAt) }, ago(t.createdAt)),
    ),
  );

  const table = data.items.length
    ? h(
        "table",
        {},
        h("thead", {}, h("tr", {}, h("th", {}, "No."), h("th", {}, "Subject"), h("th", {}, "Status"), h("th", { class: "hide-sm" }, "Priority"), h("th", { class: "hide-sm" }, "Opened"))),
        h("tbody", {}, rows),
      )
    : h(
        "div",
        { class: "empty" },
        h("p", {}, status ? `No ${label(status)} tickets.` : isStaff() ? "No tickets yet. They appear here when customers ask for help." : "No tickets yet. A ticket is a request for help: open one and our team will reply here."),
        !isStaff() && !status && h("a", { class: "btn primary", href: "#/new" }, "Open your first ticket"),
      );

  const from = (page - 1) * PAGE_SIZE + 1;
  const to = from + data.items.length - 1;
  const pager =
    data.total > PAGE_SIZE &&
    h(
      "div",
      { class: "pager" },
      h("span", {}, `${from}–${to} of ${data.total}`),
      h(
        "div",
        {},
        page > 1 && h("a", { class: "btn", href: listHash({ status, page: page - 1 }) }, "Previous"),
        to < data.total && h("a", { class: "btn", href: listHash({ status, page: page + 1 }) }, "Next"),
      ),
    );

  return h(
    "div",
    {},
    h(
      "div",
      { class: "page-head" },
      h("div", {}, h("h1", {}, isStaff() ? "All tickets" : "My tickets"), h("p", {}, `${data.total} ${data.total === 1 ? "ticket" : "tickets"} · ${isStaff() ? "open one to read the conversation, reply, or update its status" : "each one is a request for help that our team answers"}`)),
      !isStaff() && h("a", { class: "btn primary", href: "#/new" }, "New ticket"),
    ),
    stats && statStrip(stats),
    tabs,
    table,
    pager,
  );
}

function newView() {
  const error = h("p", { class: "error", role: "alert" });
  const button = h("button", { class: "btn primary" }, "Submit ticket");

  const priority = h(
    "div",
    { class: "seg", role: "radiogroup", "aria-label": "Priority" },
    ...PRIORITIES.map((p) => h("label", {}, h("input", { type: "radio", name: "priority", value: p, checked: p === "MEDIUM" }), h("span", {}, label(p)))),
  );

  const form = h(
    "form",
    {
      class: "form",
      onsubmit: submitHandler(error, button, async (data) => {
        const ticket = await api("/tickets", {
          method: "POST",
          body: { subject: data.get("subject"), description: data.get("description"), priority: data.get("priority") },
        });
        location.hash = `#/t/${ticket.id}`;
      }),
    },
    field("subject", "Subject", h("input", { class: "input", id: "subject", name: "subject", required: true, maxlength: 120 }), "A short summary, for example “Cannot reset my password”."),
    field("description", "What is going on?", h("textarea", { class: "input", id: "description", name: "description", rows: 8, required: true, maxlength: 5000 }), "What happened, what you expected, and any error message you saw."),
    h("div", { class: "field" }, h("label", {}, "Priority"), priority, h("p", { class: "hint" }, "High if you cannot continue at all, Low if it can wait.")),
    error,
    button,
  );

  return h("div", {}, h("div", { class: "page-head" }, h("div", {}, h("h1", {}, "New ticket"), h("p", {}, "Describe your problem and our team will reply on the ticket. You can follow it any time from My tickets."))), form);
}

function message(author, body, createdAt) {
  const staff = author.role !== "CUSTOMER";
  return h(
    "article",
    { class: "msg" },
    h("span", { class: `avatar${staff ? " staff" : ""}`, "aria-hidden": "true" }, author.email[0].toUpperCase()),
    h(
      "div",
      {},
      h("header", {}, h("strong", {}, author.email), staff && h("span", { class: "role" }, label(author.role)), h("time", { class: "muted", title: when(createdAt) }, ago(createdAt))),
      h("div", { class: "body-text" }, body),
    ),
  );
}

async function detailView(id) {
  const [ticket, staffList] = await Promise.all([api(`/tickets/${encodeURIComponent(id)}`), isAdmin() ? api("/admin/staff") : []]);

  const notice = h("p", { class: "error", role: "alert" });
  const update = (change) => async (event) => {
    notice.textContent = "";
    try {
      await api(`/tickets/${ticket.id}`, { method: "PATCH", body: change(event.target.value) });
      render();
    } catch (error) {
      notice.textContent = error.message;
    }
  };

  const prop = (name, node, hint) =>
    h("div", { class: "prop" }, h("dt", {}, name), h("dd", {}, node, hint && h("small", { class: "hint" }, hint)));
  const assignees = [["", "Unassigned"], ...staffList.map((s) => [s.id, s.email])];

  const props = h(
    "dl",
    { class: "props" },
    prop("Status", isStaff() ? select("Status", statusItems, ticket.status, update((v) => ({ status: v }))) : statusEl(ticket.status), STATUS_HELP[ticket.status]),
    prop("Priority", isStaff() ? select("Priority", priorityItems, ticket.priority, update((v) => ({ priority: v }))) : h("span", { class: `cap p-${ticket.priority}` }, label(ticket.priority))),
    prop(
      "Assignee",
      isAdmin() ? select("Assignee", assignees, ticket.assignee?.id ?? "", update((v) => ({ assigneeId: v || null }))) : (ticket.assignee?.email ?? "Unassigned"),
    ),
    prop("Customer", ticket.customer?.email),
    prop("Opened", when(ticket.createdAt)),
    prop("Updated", ago(ticket.updatedAt)),
  );

  const error = h("p", { class: "error", role: "alert" });
  const button = h("button", { class: "btn primary" }, "Send reply");
  const composer =
    ticket.status === "CLOSED"
      ? h("p", { class: "closed-note" }, "This ticket is closed, so it no longer accepts replies.")
      : h(
          "form",
          {
            class: "composer",
            onsubmit: submitHandler(error, button, async (data) => {
              await api(`/tickets/${ticket.id}/replies`, { method: "POST", body: { body: data.get("body") } });
              render();
            }),
          },
          h("textarea", { name: "body", required: true, maxlength: 5000, placeholder: "Write a reply…", "aria-label": "Reply" }),
          h("div", { class: "composer-foot" }, error, button),
        );

  return h(
    "div",
    {},
    h("a", { class: "back", href: "#/" }, "← Back to tickets"),
    h(
      "div",
      { class: "detail" },
      h(
        "div",
        {},
        h("span", { class: "ticket-no mono muted" }, `Ticket #${ticket.number}`),
        h("h1", {}, ticket.subject),
        h("div", { class: "thread" }, message(ticket.customer, ticket.description, ticket.createdAt), ...ticket.replies.map((r) => message(r.author, r.body, r.createdAt))),
        composer,
      ),
      h("div", {}, props, notice),
    ),
  );
}

async function render() {
  if (!state.token) return app.replaceChildren(authView());

  try {
    state.user ??= await api("/auth/me");
    const [, route, id] = location.hash.split("?")[0].split("/");
    const isNew = route === "new" && !isStaff();
    const view = isNew ? newView() : route === "t" && id ? await detailView(id) : await listView();
    app.replaceChildren(shell(view, isNew ? "new" : "list"));
  } catch (error) {
    if (state.token && state.user) app.replaceChildren(shell(h("p", { class: "error" }, error.message), "list"));
  }
}

window.addEventListener("hashchange", render);
render();
