// Values in cents, largest first
const MONEY = {
  twenties: { cents: 2000, one: "$20 bill", many: "$20 bills" },
  tens: { cents: 1000, one: "$10 bill", many: "$10 bills" },
  fives: { cents: 500, one: "$5 bill", many: "$5 bills" },
  ones: { cents: 100, one: "$1 bill", many: "$1 bills" },
  quarters: { cents: 25, one: "quarter", many: "quarters" },
  dimes: { cents: 10, one: "dime", many: "dimes" },
  nickels: { cents: 5, one: "nickel", many: "nickels" },
  pennies: { cents: 1, one: "penny", many: "pennies" },
};

const byId = (id) => document.getElementById(id);
let change = 0;

function randomPrice() {
  return +(Math.random() * (49.99 - 0.05) + 0.05).toFixed(2);
}

// What a real customer might hand over: rounded up to a bill they'd have
function smartPaid(price) {
  const options = [1, 5, 10, 20, 50]
    .map((x) => Math.ceil(price / x) * x)
    .filter((x) => x > price);
  return options[Math.floor(Math.random() * options.length)];
}

function newSale() {
  const price = randomPrice();
  const paid = smartPaid(price);
  change = Math.round((paid - price) * 100);

  byId("price").textContent = `$${price.toFixed(2)}`;
  byId("paid").textContent = `$${paid.toFixed(2)}`;
  byId("result").textContent = "";
  byId("breakdownResult").textContent = "";
  byId("totalForm").reset();
  byId("breakdownForm").reset();
  byId("breakdownPanel").hidden = true;
}

function fewestCoins(cents) {
  const parts = [];
  for (const { cents: value, one, many } of Object.values(MONEY)) {
    const count = Math.floor(cents / value);
    if (count) parts.push(`${count} ${count === 1 ? one : many}`);
    cents %= value;
  }
  return parts;
}

// --- Confetti --------------------------------------------------------------
function confettiFrom(button) {
  const rect = button.getBoundingClientRect();
  const colors = ["var(--accent)", "var(--up)", "var(--gold)", "var(--red)"];
  for (let i = 0; i < 22; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti-piece";
    piece.style.background = colors[i % colors.length];
    piece.style.left = `${rect.left + rect.width / 2 + (Math.random() - 0.5) * 20}px`;
    piece.style.top = `${rect.top + rect.height / 2 - 9}px`;
    byId("confetti").appendChild(piece);

    const angle = Math.PI * 2 * Math.random();
    const distance = 80 + Math.random() * 55;
    const end = `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance}px) rotate(${Math.random() * 900 - 450}deg)`;
    piece.animate(
      [{ transform: "none", opacity: 1 }, { transform: end, opacity: 0 }],
      { duration: 2200, easing: "cubic-bezier(0.19, 1, 0.22, 1)", fill: "forwards" },
    ).onfinish = () => piece.remove();
  }
}

// --- Step 1: the total -----------------------------------------------------
byId("totalForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const guess = byId("changeGuess").value.trim().replace(/^\$/, "");
  const result = byId("result");
  const panel = byId("breakdownPanel");
  byId("breakdownResult").textContent = "";

  if (!/^\d+\.\d{2}$/.test(guess)) {
    result.innerHTML = '<span class="wrong">Write it with cents, like 3.27.</span>';
    return;
  }
  if (Math.round(Number(guess) * 100) !== change) {
    result.innerHTML = '<span class="wrong">Not quite. Try again.</span>';
    panel.hidden = true;
    return;
  }
  result.innerHTML = '<span class="correct">That’s right. Now count it out.</span>';
  panel.hidden = false;
  byId("twenties").focus();
  confettiFrom(byId("checkTotalBtn"));
});

// --- Step 2: the bills and coins -------------------------------------------
byId("breakdownForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const result = byId("breakdownResult");
  const sum = Object.entries(MONEY).reduce(
    (total, [id, { cents }]) => total + (Number(byId(id).value) || 0) * cents,
    0,
  );

  if (sum === change) {
    result.innerHTML = '<span class="correct">Correct change!</span>';
    confettiFrom(byId("breakdownBtn"));
    return;
  }
  result.innerHTML =
    `<span class="wrong">That adds up to $${(sum / 100).toFixed(2)}, not $${(change / 100).toFixed(2)}.</span>` +
    `<ul>The fewest bills and coins would be:${fewestCoins(change).map((part) => `<li>${part}</li>`).join("")}</ul>`;
});

byId("newProblem").addEventListener("click", () => {
  newSale();
  byId("changeGuess").focus();
});

// Number fields start at 0; select it so typing replaces it
document.querySelectorAll(".money input").forEach((input) =>
  input.addEventListener("focus", () => input.select()),
);

newSale();
// Not on phones, where focusing would pop the keyboard up over the page
if (matchMedia("(pointer: fine)").matches) byId("changeGuess").focus();
