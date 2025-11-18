// Expense Tracker JavaScript
// Persist key
const STORAGE_KEY = "expenseTracker.transactions.v1";

// App state
let transactions = [];
let editingId = null;
let chart = null;

// DOM elements
const form = document.getElementById("transaction-form");
const dateInput = document.getElementById("date");
const descInput = document.getElementById("description");
const categoryInput = document.getElementById("category");
const amountInput = document.getElementById("amount");
const submitBtn = document.getElementById("submit-btn");
const resetBtn = document.getElementById("reset-btn");
const transactionsList = document.getElementById("transactions-list");
const totalIncomeEl = document.getElementById("total-income");
const totalExpenseEl = document.getElementById("total-expense");
const netBalanceEl = document.getElementById("net-balance");
const filterCategory = document.getElementById("filter-category");
const filterType = document.getElementById("filter-type");
const applyFilterBtn = document.getElementById("apply-filter");
const clearFilterBtn = document.getElementById("clear-filter");
const exportBtn = document.getElementById("export-btn");
const importFile = document.getElementById("import-file");
const clearBtn = document.getElementById("clear-btn");
const formTitle = document.getElementById("form-title");

// error spans
const errDate = document.getElementById("err-date");
const errDesc = document.getElementById("err-description");
const errCategory = document.getElementById("err-category");
const errAmount = document.getElementById("err-amount");

// initialize app
function init(){
  loadTransactions();
  renderTransactions();
  updateSummary();
  initChart();
}

function loadTransactions(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    transactions = raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error("Failed to load transactions", e);
    transactions = [];
  }
}

function saveTransactions(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

// Utility: format currency
function fmt(v){
  const n = Number(v) || 0;
  return "₹" + n.toFixed(2);
}

// Create transaction DOM
function createTransactionElement(tx){
  const wrapper = document.createElement("div");
  wrapper.className = "tx";

  const left = document.createElement("div");
  left.className = "left";

  const meta = document.createElement("div");
  meta.className = "meta";
  const d = document.createElement("div");
  d.textContent = `${tx.description} • ${tx.date}`;
  d.style.fontWeight = "600";
  const cat = document.createElement("div");
  cat.textContent = `${tx.category || "Uncategorized"} • ${tx.type}`;
  cat.className = "category";

  meta.appendChild(d);
  meta.appendChild(cat);
  left.appendChild(meta);

  const amount = document.createElement("div");
  amount.className = "amount";
  amount.textContent = (tx.type === "income" ? "+" : "-") + fmt(tx.amount);
  amount.style.color = tx.type === "income" ? "var(--accent)" : "var(--danger)";

  const controls = document.createElement("div");
  controls.className="controls";

  const editBtn = document.createElement("button");
  editBtn.className = "icon-btn icon-edit";
  editBtn.title = "Edit";
  editBtn.innerHTML = "✏️";
  editBtn.addEventListener("click", ()=>startEdit(tx.id));

  const delBtn = document.createElement("button");
  delBtn.className="icon-btn icon-delete";
  delBtn.title = "Delete";
  delBtn.innerHTML = "🗑️";
  delBtn.addEventListener("click", ()=>deleteTransaction(tx.id));

  controls.appendChild(editBtn);
  controls.appendChild(delBtn);

  wrapper.appendChild(left);
  wrapper.appendChild(amount);
  wrapper.appendChild(controls);

  return wrapper;
}

// Render list with filters
function renderTransactions(){
  const fc = filterCategory.value;
  const ft = filterType.value;

  transactionsList.innerHTML = "";
  const list = transactions
    .slice()
    .sort((a,b)=> new Date(b.date) - new Date(a.date))
    .filter(tx=>{
      if(fc && tx.category !== fc) return false;
      if(ft && tx.type !== ft) return false;
      return true;
    });

  if(list.length === 0){
    const empty = document.createElement("div");
    empty.style.color = "var(--muted)";
    empty.style.padding = "12px 8px";
    empty.textContent = "No transactions yet.";
    transactionsList.appendChild(empty);
    return;
  }

  list.forEach(tx=>{
    transactionsList.appendChild(createTransactionElement(tx));
  });
}

// Add or update transaction
function addOrUpdateTransaction(e){
  e.preventDefault();
  clearErrors();

  const date = dateInput.value;
  const description = descInput.value.trim();
  const category = categoryInput.value;
  const amount = parseFloat(amountInput.value);
  const type = document.querySelector('input[name="type"]:checked').value;

  // validation
  let ok = true;
  if(!date){ errDate.textContent = "Date is required"; ok = false; }
  if(!description){ errDesc.textContent = "Description is required"; ok = false; }
  if(!category){ errCategory.textContent = "Select a category"; ok = false; }
  if(isNaN(amount) || amount <= 0){ errAmount.textContent = "Enter amount > 0"; ok = false; }

  if(!ok) return;

  if(editingId){
    // update
    const idx = transactions.findIndex(t=>t.id === editingId);
    if(idx >= 0){
      transactions[idx] = { ...transactions[idx], date, description, category, amount, type };
    }
    editingId = null;
    submitBtn.textContent = "Add";
    formTitle.textContent = "Add Transaction";
  } else {
    // create
    const tx = {
      id: "tx_" + Date.now(),
      date,
      description,
      category,
      amount,
      type
    };
    transactions.push(tx);
  }

  saveTransactions();
  renderTransactions();
  updateSummary();
  resetForm();
  renderChart();
}

function startEdit(id){
  const tx = transactions.find(t=>t.id === id);
  if(!tx) return;
  editingId = id;
  dateInput.value = tx.date;
  descInput.value = tx.description;
  categoryInput.value = tx.category;
  amountInput.value = tx.amount;
  document.querySelector(`input[name="type"][value="${tx.type}"]`).checked = true;
  submitBtn.textContent = "Update";
  formTitle.textContent = "Edit Transaction";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteTransaction(id){
  if(!confirm("Delete this transaction?")) return;
  transactions = transactions.filter(t=>t.id !== id);
  saveTransactions();
  renderTransactions();
  updateSummary();
  renderChart();
}

// Reset form
function resetForm(){
  form.reset();
  editingId = null;
  submitBtn.textContent = "Add";
  formTitle.textContent = "Add Transaction";
  clearErrors();
}

resetBtn.addEventListener("click", resetForm);

// Clear error texts
function clearErrors(){
  errDate.textContent = "";
  errDesc.textContent = "";
  errCategory.textContent = "";
  errAmount.textContent = "";
}

// Calculations and summary
function updateSummary(){
  let income = 0, expense = 0;
  for(const t of transactions){
    if(t.type === "income") income += Number(t.amount);
    else expense += Number(t.amount);
  }
  totalIncomeEl.textContent = fmt(income);
  totalExpenseEl.textContent = fmt(expense);
  netBalanceEl.textContent = fmt(income - expense);
}

// Chart (expense distribution by category)
function initChart(){
  const ctx = document.getElementById("expense-chart").getContext("2d");
  chart = new Chart(ctx, {
  type: "pie",
  data: {
    labels: [],
    datasets: [{
      data: [],
      backgroundColor: [
        "#4f46e5", // Indigo
        "#06b6d4", // Cyan
        "#f97316", // Orange
        "#10b981", // Green
        "#ef4444", // Red
        "#8b5cf6", // Purple
        "#facc15"  // Yellow
      ],
      borderWidth: 1,
      borderColor: "#fff"
    }]
  },
  options: {
    plugins: {
      legend: { position: "bottom" },
    },
    maintainAspectRatio: false
  }
});

  renderChart();
}

function renderChart(){
  // compute only expenses by category
  const expenseByCat = {};
  for(const t of transactions){
    if(t.type !== "expense") continue;
    const cat = t.category || "Uncategorized";
    expenseByCat[cat] = (expenseByCat[cat] || 0) + Number(t.amount);
  }

  const labels = Object.keys(expenseByCat);
  const data = labels.map(l=>expenseByCat[l]);

  chart.data.labels = labels;
  chart.data.datasets[0].data = data;
  chart.update();
}

// Filters
applyFilterBtn.addEventListener("click", ()=>{
  renderTransactions();
});
clearFilterBtn.addEventListener("click", ()=>{
  filterCategory.value = "";
  filterType.value = "";
  renderTransactions();
});

// export/import
exportBtn.addEventListener("click", ()=>{
  const blob = new Blob([JSON.stringify(transactions, null, 2)], {type: "application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "expense-tracker-data.json";
  a.click();
  URL.revokeObjectURL(url);
});

// import via file
importFile.addEventListener("change", (ev)=>{
  const f = ev.target.files[0];
  if(!f) return;
  const reader = new FileReader();
  reader.onload = function(e){
    try {
      const imported = JSON.parse(e.target.result);
      if(!Array.isArray(imported)) throw new Error("Invalid file format");
      // basic validation of object shape
      const ok = imported.every(i => i.id && i.date && i.description && typeof i.amount !== "undefined" && i.type);
      if(!ok) throw new Error("Invalid transactions format");
      // merge or replace? ask user - here we replace after confirmation
      if(confirm("Replace existing data with imported file? Click 'Cancel' to merge.")){
        transactions = imported;
      } else {
        // merge, avoiding duplicate ids
        const existingIds = new Set(transactions.map(t=>t.id));
        for(const t of imported){
          if(!existingIds.has(t.id)) transactions.push(t);
        }
      }
      saveTransactions();
      renderTransactions();
      updateSummary();
      renderChart();
      importFile.value = "";
      alert("Import successful");
    } catch (err){
      alert("Failed to import: " + err.message);
    }
  };
  reader.readAsText(f);
});

// clear all
clearBtn.addEventListener("click", ()=>{
  if(!confirm("This will delete ALL transactions. Continue?")) return;
  transactions = [];
  saveTransactions();
  renderTransactions();
  updateSummary();
  renderChart();
});

// form submit
form.addEventListener("submit", addOrUpdateTransaction);

// Initialize
init();
