
// =====================================
// 1. GET HTML ELEMENTS
// =====================================

const transactionForm = document.getElementById("transaction-form");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");

const transactionList = document.getElementById("transaction-list");
const errorMessage = document.getElementById("error-message");

const totalIncomeElement = document.getElementById("total-income");
const totalExpenseElement = document.getElementById("total-expense");
const balanceElement = document.getElementById("balance");

const filterInput = document.getElementById("filter");
const exportButton = document.getElementById("export-btn");
const themeButton = document.getElementById("theme-toggle");

const submitButton = document.getElementById("submit-btn");
const cancelButton = document.getElementById("cancel-btn");
const formHeading = document.getElementById("form-heading");


// =====================================
// 2. LOAD DATA FROM LOCAL STORAGE
// =====================================

let transactions = [];

try {
    const savedTransactions = localStorage.getItem("transactions");
    transactions = savedTransactions ? JSON.parse(savedTransactions) : [];

    if (!Array.isArray(transactions)) {
        transactions = [];
    }
} catch (error) {
    transactions = [];
}

let editingId = null;


// =====================================
// 3. FORMAT MONEY
// =====================================

const formatMoney = (amount) => {
    return Number(amount).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2
    });
};

// =====================================
// CURRENCY CONVERTER API
// =====================================

const currencySelect = document.getElementById("currency-select");
const convertedBalance = document.getElementById("converted-balance");
const exchangeRateText = document.getElementById("exchange-rate");
const currencyError = document.getElementById("currency-error");

let exchangeRates = null;

// Currency symbols
const currencySymbols = {
    USD: "$",
    EUR: "€",
    GBP: "£",
    AUD: "A$",
    CAD: "C$",
    JPY: "¥",
    SGD: "S$"
};


// Fetch exchange rates from API
const fetchExchangeRates = async () => {

    try {

        convertedBalance.textContent = "Loading...";
        exchangeRateText.textContent = "Fetching exchange rates...";
        currencyError.textContent = "";

        // Check whether cached rates are available
        const cachedData = localStorage.getItem("exchangeRatesCache");

        if (cachedData) {

            const parsedData = JSON.parse(cachedData);

            const cacheAge = Date.now() - parsedData.timestamp;

            // Reuse cached rates for 24 hours
            if (
                cacheAge < 24 * 60 * 60 * 1000 &&
                parsedData.data &&
                parsedData.data.result === "success"
            ) {
                exchangeRates = parsedData.data.rates;
                updateCurrencyBalance();
                return;
            }
        }

        // API request
        const response = await fetch(
            "https://open.er-api.com/v6/latest/USD"
        );

        if (!response.ok) {
            throw new Error("Unable to connect to exchange rate service.");
        }

        const data = await response.json();

        if (data.result !== "success" || !data.rates.INR) {
            throw new Error("Exchange rate data is unavailable.");
        }

        exchangeRates = data.rates;

        // Save rates for 24 hours
        localStorage.setItem(
            "exchangeRatesCache",
            JSON.stringify({
                timestamp: Date.now(),
                data: data
            })
        );

        updateCurrencyBalance();

    } catch (error) {

        console.error("Currency API Error:", error);

        convertedBalance.textContent = "Unavailable";

        exchangeRateText.textContent = "";

        currencyError.textContent =
            "Unable to load exchange rates. Please try again later.";

    }

};


// Convert INR balance into selected currency
const updateCurrencyBalance = () => {

    if (!exchangeRates) return;

    const selectedCurrency = currencySelect.value;

    // Get current balance in INR
    const income = transactions
        .filter(item => item.type === "income")
        .reduce((total, item) => total + Number(item.amount), 0);

    const expense = transactions
        .filter(item => item.type === "expense")
        .reduce((total, item) => total + Number(item.amount), 0);

    const currentBalance = income - expense;

    // Calculate conversion rate from INR
    const conversionRate =
        exchangeRates[selectedCurrency] / exchangeRates.INR;

    if (!Number.isFinite(conversionRate)) {
        convertedBalance.textContent = "Unavailable";
        currencyError.textContent = "Selected currency is not supported.";
        return;
    }

    // Convert balance
    const convertedAmount = currentBalance * conversionRate;

    // Display converted balance
    convertedBalance.textContent =
        convertedAmount.toLocaleString("en-US", {
            style: "currency",
            currency: selectedCurrency,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

    exchangeRateText.textContent =
        `1 INR = ${conversionRate.toFixed(6)} ${selectedCurrency}`;

    currencyError.textContent = "";

};


// Update when currency selection changes
currencySelect.addEventListener("change", updateCurrencyBalance);


// Load exchange rates when the application starts
fetchExchangeRates();


// =====================================
// 4. SAVE TRANSACTIONS
// =====================================

const saveTransactions = () => {
    localStorage.setItem("transactions", JSON.stringify(transactions));
};


// =====================================
// 5. UPDATE SUMMARY
// =====================================

const updateSummary = () => {

    const totalIncome = transactions
        .filter(item => item.type === "income")
        .reduce((total, item) => total + Number(item.amount), 0);

    const totalExpense = transactions
        .filter(item => item.type === "expense")
        .reduce((total, item) => total + Number(item.amount), 0);

    const balance = totalIncome - totalExpense;

    totalIncomeElement.textContent = formatMoney(totalIncome);
    totalExpenseElement.textContent = formatMoney(totalExpense);
    balanceElement.textContent = formatMoney(balance);

    renderCategoryChart();
    updateCurrencyBalance();
};


// =====================================
// 6. DISPLAY TRANSACTIONS
// =====================================

const displayTransactions = () => {

    transactionList.innerHTML = "";

    const selectedFilter = filterInput.value;

    const filteredTransactions = transactions.filter(item => {
        return selectedFilter === "all" || item.type === selectedFilter;
    });

    if (filteredTransactions.length === 0) {

        const emptyMessage = document.createElement("p");
        emptyMessage.id = "empty-message";

        emptyMessage.textContent =
            transactions.length === 0
                ? "No transactions added yet."
                : "No transactions found for this filter.";

        transactionList.appendChild(emptyMessage);
        return;
    }

    filteredTransactions.forEach(item => {

        const transactionItem = document.createElement("div");
        transactionItem.className = "transaction-item";

        const details = document.createElement("div");
        details.className = "transaction-details";

        const title = document.createElement("h3");
        title.textContent = item.description;

        const information = document.createElement("p");
        information.textContent =
            `${item.category} | ${item.date} | ${item.type}`;

        details.append(title, information);

        const rightSection = document.createElement("div");
        rightSection.className = "transaction-right";

        const amount = document.createElement("span");
        amount.className =
            item.type === "income"
                ? "transaction-amount income-text"
                : "transaction-amount expense-text";

        const sign = item.type === "income" ? "+" : "-";
        amount.textContent = `${sign}${formatMoney(item.amount)}`;

        // EDIT BUTTON
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "edit-btn";
        editButton.textContent = "Edit";

        editButton.addEventListener("click", () => {
            editTransaction(item.id);
        });

        // DELETE BUTTON
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "delete-btn";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", () => {
            deleteTransaction(item.id);
        });

        rightSection.append(amount, editButton, deleteButton);
        transactionItem.append(details, rightSection);

        transactionList.appendChild(transactionItem);
    });
};


// =====================================
// 7. ADD OR UPDATE TRANSACTION
// =====================================

transactionForm.addEventListener("submit", (event) => {

    event.preventDefault();

    const description = descriptionInput.value.trim();
    const amount = Number(amountInput.value);
    const type = typeInput.value;
    const category = categoryInput.value;
    const date = dateInput.value;

    errorMessage.textContent = "";

    // FORM VALIDATION
    if (!description || !amount || !type || !category || !date) {
        errorMessage.textContent = "Please fill in all the fields.";
        return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        errorMessage.textContent = "Please enter a valid amount greater than zero.";
        return;
    }

    if (new Date(date + "T00:00:00") > new Date()) {
        errorMessage.textContent = "Please select a valid date.";
        return;
    }

    const transactionData = {
        id: editingId !== null ? editingId : Date.now(),
        description,
        amount,
        type,
        category,
        date
    };

    if (editingId !== null) {

        // UPDATE EXISTING TRANSACTION
        transactions = transactions.map(item =>
            item.id === editingId ? transactionData : item
        );

    } else {

        // ADD NEW TRANSACTION
        transactions.push(transactionData);
    }

    saveTransactions();
    displayTransactions();
    updateSummary();

    resetForm();
});


// =====================================
// 8. EDIT TRANSACTION
// =====================================

const editTransaction = (id) => {

    const transaction = transactions.find(item => item.id === id);

    if (!transaction) return;

    editingId = id;

    descriptionInput.value = transaction.description;
    amountInput.value = transaction.amount;
    typeInput.value = transaction.type;
    categoryInput.value = transaction.category;
    dateInput.value = transaction.date;

    formHeading.textContent = "Edit Transaction";
    submitButton.textContent = "Update Transaction";
    cancelButton.hidden = false;

    transactionForm.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
};


// =====================================
// 9. DELETE TRANSACTION
// =====================================

const deleteTransaction = (id) => {

    const confirmDelete = confirm(
        "Are you sure you want to delete this transaction?"
    );

    if (!confirmDelete) return;

    transactions = transactions.filter(item => item.id !== id);

    saveTransactions();
    displayTransactions();
    updateSummary();

    if (editingId === id) {
        resetForm();
    }
};


// =====================================
// 10. RESET FORM
// =====================================

const resetForm = () => {

    transactionForm.reset();

    editingId = null;

    errorMessage.textContent = "";

    formHeading.textContent = "Add New Transaction";
    submitButton.textContent = "Add Transaction";

    cancelButton.hidden = true;
};


// CANCEL EDITING
cancelButton.addEventListener("click", resetForm);


// =====================================
// 11. FILTER TRANSACTIONS
// =====================================

filterInput.addEventListener("change", displayTransactions);


// =====================================
// 12. CATEGORY-WISE EXPENSE CHART
// =====================================

const renderCategoryChart = () => {

    const chartContainer = document.getElementById("category-chart");

    // Select only expense transactions
    const expenses = transactions.filter(
        item => item.type === "expense"
    );

    // Calculate total expense for each category
    const categoryTotals = expenses.reduce((totals, item) => {

        totals[item.category] =
            (totals[item.category] || 0) + Number(item.amount);

        return totals;

    }, {});

    const categories = Object.entries(categoryTotals);

    chartContainer.innerHTML = "";

    // Show message when there are no expenses
    if (categories.length === 0) {

        const message = document.createElement("p");
        message.id = "chart-empty";
        message.textContent =
            "Add some expenses to view your spending chart.";

        chartContainer.appendChild(message);
        return;
    }

    const maxAmount = Math.max(
        ...categories.map(([category, amount]) => amount)
    );

    // Create a bar for each category
    categories.forEach(([category, amount]) => {

        const percentage = (amount / maxAmount) * 100;

        const row = document.createElement("div");
        row.className = "chart-row";

        const info = document.createElement("div");
        info.className = "chart-info";

        const categoryName = document.createElement("span");
        categoryName.className = "chart-category";
        categoryName.textContent = category;

        const categoryAmount = document.createElement("span");
        categoryAmount.className = "chart-amount";
        categoryAmount.textContent = formatMoney(amount);

        info.append(categoryName, categoryAmount);

        const track = document.createElement("div");
        track.className = "chart-track";

        const fill = document.createElement("div");
        fill.className = "chart-fill";
        fill.style.width = percentage + "%";

        track.appendChild(fill);
        row.append(info, track);

        chartContainer.appendChild(row);
    });
};


// =====================================
// 13. EXPORT TRANSACTIONS TO CSV
// =====================================

exportButton.addEventListener("click", () => {

    if (transactions.length === 0) {
        alert("There are no transactions to export.");
        return;
    }

    const headers = [
        "Description",
        "Amount",
        "Type",
        "Category",
        "Date"
    ];

    const rows = transactions.map(item => [
        item.description,
        item.amount,
        item.type,
        item.category,
        item.date
    ]);

    const csvContent = [
        headers,
        ...rows
    ]
        .map(row =>
            row.map(value =>
                `"${String(value).replace(/"/g, '""')}"`
            ).join(",")
        )
        .join("\n");

    const blob = new Blob(
        ["\uFEFF" + csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "transactions.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
});


// =====================================
// 14. DARK AND LIGHT MODE
// =====================================

const savedTheme = localStorage.getItem("theme");

if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
    themeButton.textContent = "☀️ Light Mode";
}

themeButton.addEventListener("click", () => {

    document.body.classList.toggle("dark-mode");

    const isDarkMode = document.body.classList.contains("dark-mode");

    if (isDarkMode) {
        themeButton.textContent = "☀️ Light Mode";
        localStorage.setItem("theme", "dark");
    } else {
        themeButton.textContent = "🌙 Dark Mode";
        localStorage.setItem("theme", "light");
    }
});


// =====================================
// 15. INITIAL DISPLAY
// =====================================

displayTransactions();
updateSummary();
