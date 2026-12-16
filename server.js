
import express from "express";
import helmet from "helmet";
import dotenv from "dotenv";
import crypto from "node:crypto";

dotenv.config();

const app = express();

app.use(helmet());
app.use(express.json({ limit: "20kb" }));
app.use(express.static("public"));

const {
  PORT = 3000,
  MOMO_BASE_URL,
  MOMO_TARGET_ENVIRONMENT,
  MOMO_COLLECTION_SUBSCRIPTION_KEY,
  MOMO_API_USER,
  MOMO_API_KEY,
  MOMO_CURRENCY,
  PUBLIC_BASE_URL
} = process.env;

// IMPORTANT: Replace these prices with your real catalogue prices.
const PRODUCTS = {
  "baggy-black": {
    name: "Black Baggy Pants",
    priceRwf: 0
  },
  "baggy-grey": {
    name: "Grey Baggy Pants",
    priceRwf: 0
  }
};

// Temporary storage for development.
// Use a persistent database before accepting real payments.
const orders = new Map();

let cachedToken = null;
let tokenExpiresAt = 0;

function validateConfig() {
  const required = [
    MOMO_BASE_URL,
    MOMO_TARGET_ENVIRONMENT,
    MOMO_COLLECTION_SUBSCRIPTION_KEY,
    MOMO_API_USER,
    MOMO_API_KEY,
    MOMO_CURRENCY
  ];

  if (required.some(value => !value)) {
    throw new Error("Missing MTN MoMo configuration in .env");
  }
}

async function getAccessToken() {
  validateConfig();

  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  const credentials = Buffer.from(
    `${MOMO_API_USER}:${MOMO_API_KEY}`
  ).toString("base64");

  const response = await fetch(
    `${MOMO_BASE_URL}/collection/token/`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Ocp-Apim-Subscription-Key":
          MOMO_COLLECTION_SUBSCRIPTION_KEY,
        "X-Target-Environment": MOMO_TARGET_ENVIRONMENT
      }
    }
  );

  const data = await response.json();

  if (!response.ok || !data.access_token) {
    throw new Error("MTN authentication failed");
  }

  cachedToken = data.access_token;

  tokenExpiresAt = Date.now() +
    (Number(data.expires_in || 300) - 30) * 1000;

  return cachedToken;
}

function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");

  if (/^07\d{8}$/.test(digits)) {
    return "250" + digits.slice(1);
  }

  if (/^2507\d{8}$/.test(digits)) {
    return digits;
  }

  throw new Error("Enter a valid Rwanda mobile number");
}

// Create a payment request
app.post("/api/payments", async (req, res) => {
  try {
    const { items, phone } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        error: "Your cart is empty"
      });
    }

    const payerPhone = normalizePhone(phone);

    let total = 0;

    for (const item of items) {
      const product = PRODUCTS[item.productId];
      const quantity = Number(item.quantity);

      if (
        !product ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 10 ||
        product.priceRwf <= 0
      ) {
        return res.status(400).json({
          error: "Invalid product, quantity or price configuration"
        });
      }

      total += product.priceRwf * quantity;
    }

    if (total <= 0) {
      return res.status(400).json({
        error: "Invalid order total"
      });
    }

    const orderId = crypto.randomUUID();
    const referenceId = crypto.randomUUID();

    const order = {
      orderId,
      referenceId,
      total,
      currency: MOMO_CURRENCY,
      phone: payerPhone,
      status: "PENDING",
      createdAt: new Date().toISOString()
    };

    orders.set(orderId, order);

    const token = await getAccessToken();

    const headers = {
      Authorization: `Bearer ${token}`,
      "X-Reference-Id": referenceId,
      "X-Target-Environment": MOMO_TARGET_ENVIRONMENT,
      "Ocp-Apim-Subscription-Key":
        MOMO_COLLECTION_SUBSCRIPTION_KEY,
      "Content-Type": "application/json"
    };

    if (
      PUBLIC_BASE_URL &&
      !PUBLIC_BASE_URL.includes("localhost")
    ) {
      headers["X-Callback-Url"] =
        `${PUBLIC_BASE_URL}/api/momo/callback`;
    }

    const momoResponse = await fetch(
      `${MOMO_BASE_URL}/collection/v1_0/requesttopay`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          amount: String(total),
          currency: MOMO_CURRENCY,
          externalId: orderId,
          payer: {
            partyIdType: "MSISDN",
            partyId: payerPhone
          },
          payerMessage: "EDGE HURT clothing order",
          payeeNote: `Order ${orderId}`
        })
      }
    );

    if (momoResponse.status !== 202) {
      const error = await momoResponse.text();

      order.status = "FAILED";

      return res.status(502).json({
        error: "MTN payment request was rejected",
        details: error
      });
    }

    res.status(202).json({
      message: "Payment request sent. Approve it on your phone.",
      orderId,
      status: "PENDING"
    });

  } catch (error) {
    console.error("Payment error:", error.message);

    res.status(500).json({
      error: error.message
    });
  }
});

// Verify payment directly with MTN
async function verifyPayment(order) {
  const token = await getAccessToken();

  const response = await fetch(
    `${MOMO_BASE_URL}/collection/v1_0/requesttopay/${order.referenceId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Target-Environment": MOMO_TARGET_ENVIRONMENT,
        "Ocp-Apim-Subscription-Key":
          MOMO_COLLECTION_SUBSCRIPTION_KEY
      }
    }
  );

  if (!response.ok) {
    throw new Error("Could not verify MTN transaction");
  }

  const data = await response.json();

  if (
    data.status === "SUCCESSFUL" &&
    String(data.amount) === String(order.total) &&
    data.currency === order.currency &&
    data.externalId === order.orderId
  ) {
    order.status = "PAID";
  } else if (data.status === "FAILED") {
    order.status = "FAILED";
  }

  return order.status;
}

// Check order payment status
app.get("/api/payments/:orderId", async (req, res) => {
  try {
    const order = orders.get(req.params.orderId);

    if (!order) {
      return res.status(404).json({
        error: "Order not found"
      });
    }

    if (order.status === "PENDING") {
      await verifyPayment(order);
    }

    res.json({
      orderId: order.orderId,
      status: order.status,
      total: order.total,
      currency: order.currency
    });

  } catch (error) {
    res.status(502).json({
      error: "Payment verification temporarily unavailable"
    });
  }
});

// MTN callback: never trust callback data alone.
// Verify the transaction through MTN before marking PAID.
app.post("/api/momo/callback", async (req, res) => {
  try {
    const orderId = req.body?.externalId;
    const order = orders.get(orderId);

    if (order && order.status === "PENDING") {
      await verifyPayment(order);
    }

    res.sendStatus(200);

  } catch (error) {
    console.error("Callback verification error:", error.message);
    res.sendStatus(503);
  }
});

app.listen(PORT, () => {
  console.log(`EDGE HURT server running on port ${PORT}`);
});
