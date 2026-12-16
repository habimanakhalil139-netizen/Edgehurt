
const PRODUCT = {
  id: "EH-001",
  name: "Essential Tee",
  price: 35000,
  image: "images/edge-001-front.jpg"
};

let selectedSize = "M";
let selectedColor = "Black";
let quantity = 1;

const money = amount =>
  "RWF " + Number(amount).toLocaleString("en-US");

const getCart = () => {
  try {
    return JSON.parse(localStorage.getItem("edgeHurtBag") || "[]");
  } catch {
    return [];
  }
};

let cart = getCart();

const mainImage = document.getElementById("main-product-image");
const quantityDisplay = document.getElementById("quantity");
const message = document.getElementById("selection-message");
const toast = document.getElementById("toast");

function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");

  setTimeout(() => toast.classList.remove("show"), 2500);
}

// IMAGE GALLERY
document.querySelectorAll(".thumbnail").forEach(button => {
  button.addEventListener("click", () => {
    mainImage.src = button.dataset.image;

    document.querySelectorAll(".thumbnail").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");
  });
});

// SIZE SELECTION
document.querySelectorAll(".size").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".size").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    selectedSize = button.textContent.trim();

    message.textContent = "Selected size: " + selectedSize;
  });
});

// COLOR SELECTION
document.querySelectorAll(".color").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".color").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    selectedColor = button.dataset.color;

    document.getElementById("selected-color").textContent =
      selectedColor;
  });
});

// QUANTITY
document.getElementById("increase-quantity")
  .addEventListener("click", () => {
    quantity = Math.min(quantity + 1, 10);
    quantityDisplay.textContent = quantity;
    updateButtonPrice();
  });

document.getElementById("decrease-quantity")
  .addEventListener("click", () => {
    quantity = Math.max(quantity - 1, 1);
    quantityDisplay.textContent = quantity;
    updateButtonPrice();
  });

function updateButtonPrice() {
  document.getElementById("add-to-bag").textContent =
    "ADD TO BAG — " + money(PRODUCT.price * quantity);
}

// SAVE CART
function saveCart() {
  localStorage.setItem("edgeHurtBag", JSON.stringify(cart));
  renderCart();
}

// ADD TO BAG
function addProduct() {
  const existing = cart.find(item =>
    item.id === PRODUCT.id &&
    item.size === selectedSize &&
    item.color === selectedColor
  );

  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.push({
      ...PRODUCT,
      size: selectedSize,
      color: selectedColor,
      quantity
    });
  }

  saveCart();
  showToast("Added to your Edge Hurt bag!");
}

// CART DISPLAY
function renderCart() {
  const cartItems = document.getElementById("cart-items");

  const count = cart.reduce(
    (total, item) => total + item.quantity, 0
  );

  document.getElementById("bag-count").textContent = count;

  let subtotal = 0;

  if (cart.length === 0) {
    cartItems.innerHTML =
      '<p style="color:#888;font-size:13px;">Your bag is empty.</p>';
  } else {
    cartItems.innerHTML = cart.map((item, index) => {
      const itemTotal = item.price * item.quantity;
      subtotal += itemTotal;

      return `
        <div class="cart-item">
          <div>
            <strong>${item.name}</strong>
            <p>${item.color} / Size ${item.size}</p>
            <p>Quantity: ${item.quantity}</p>
            <strong>${money(itemTotal)}</strong>
          </div>

          <button data-remove="${index}">Remove</button>
        </div>
      `;
    }).join("");
  }

  document.getElementById("cart-subtotal").textContent =
    money(subtotal);

  cartItems.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => {
      cart.splice(Number(button.dataset.remove), 1);
      saveCart();
    });
  });
}

// CART DRAWER
const drawer = document.getElementById("cart-drawer");
const overlay = document.getElementById("cart-overlay");

function openCart() {
  drawer.classList.add("show");
  overlay.classList.add("show");
}

function closeCart() {
  drawer.classList.remove("show");
  overlay.classList.remove("show");
}

document.getElementById("bag-button")
  .addEventListener("click", openCart);

document.getElementById("close-cart")
  .addEventListener("click", closeCart);

overlay.addEventListener("click", closeCart);

// ADD TO BAG BUTTON
document.getElementById("add-to-bag")
  .addEventListener("click", addProduct);

// BUY NOW BUTTON
document.getElementById("buy-now")
  .addEventListener("click", () => {
    addProduct();
    openCart();
  });

// CHECKOUT
document.getElementById("cart-checkout")
  .addEventListener("click", () => {
    if (cart.length === 0) {
      showToast("Your shopping bag is empty.");
      return;
    }

    // Connect this route to your real checkout page.
    window.location.href = "checkout.html";
  });

// INITIALIZE
renderCart();
updateButtonPrice();
