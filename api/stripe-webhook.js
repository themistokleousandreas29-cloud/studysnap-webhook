export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    let event;

    try {
      const body = await request.text();
      const sig = request.headers.get("stripe-signature");

      event = await verifyStripeEvent(body, sig, env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      console.error("Stripe verification failed:", err.message);
      return new Response("Invalid signature", { status: 400 });
    }

    try {
      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object;

          console.log("Checkout completed:", session.id);

          const customerId = session.customer;
          const subscriptionId = session.subscription;

          // TODO later:
          // Update Base44 user plan here
          // user.plan = Pro / Master / Ultimate

          console.log("Customer:", customerId);
          console.log("Subscription:", subscriptionId);

          break;
        }

        case "invoice.paid": {
          console.log("Invoice paid");
          break;
        }

        case "customer.subscription.updated": {
          console.log("Subscription updated");
          break;
        }

        case "customer.subscription.deleted": {
          console.log("Subscription cancelled");

          // TODO later:
          // Downgrade user to Free

          break;
        }

        default:
          console.log("Unhandled event:", event.type);
      }

      return new Response("Webhook received", { status: 200 });
    } catch (err) {
      console.error("Webhook error:", err);
      return new Response("Server error", { status: 500 });
    }
  },
};

async function verifyStripeEvent(body, sig, secret) {
  if (!sig || !secret) {
    throw new Error("Missing Stripe signature or secret");
  }

  const elements = sig.split(",");
  const timestamp = elements.find((e) => e.startsWith("t="))?.split("=")[1];
  const signature = elements.find((e) => e.startsWith("v1="))?.split("=")[1];

  if (!timestamp || !signature) {
    throw new Error("Invalid Stripe signature header");
  }

  const signedPayload = `${timestamp}.${body}`;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signed = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(signedPayload)
  );

  const expectedSignature = [...new Uint8Array(signed)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  if (expectedSignature !== signature) {
    throw new Error("Signature mismatch");
  }

  return JSON.parse(body);
}
