export default function handler(req, res) {
  if (req.method === "POST") {
    console.log("Webhook received:", req.body);

    return res.status(200).json({ received: true });
  }

  res.status(405).send("Method not allowed");
}
