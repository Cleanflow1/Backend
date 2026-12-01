// Money is stored as whole kobo (integers) so sums are exact: in plain JavaScript 0.1 + 0.2 is 0.30000000000000004.
// The API still speaks naira with up to 2 decimals, so the frontend's NGN() formatter keeps working unchanged.
const toKobo = (naira) => Math.round(Number(naira) * 100);
const toNaira = (kobo) => kobo / 100;

// Works out every amount on an order, in kobo. The server always does this itself and never trusts totals from the client.
//   subtotal = sum of (quantity x unit price)
//   tax      = taxRate% of (subtotal - discount)      <- delivery fee is not taxed (change here if your rules differ)
//   total    = subtotal - discount + tax + delivery fee
const calculateTotals = ({
  items,
  discount = 0,
  deliveryFee = 0,
  taxRatePercent = 7.5,
}) => {
  const lines = items.map((item) => {
    const unitPrice = toKobo(item.unitPrice);
    return {
      name: item.name,
      service: item.service || "",
      quantity: item.quantity,
      unitPrice,
      lineTotal: Math.round(item.quantity * unitPrice),
    };
  });

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const discountKobo = toKobo(discount);
  const deliveryKobo = toKobo(deliveryFee);

  if (discountKobo > subtotal)
    return { error: "Discount cannot exceed the subtotal" };

  const taxable = subtotal - discountKobo;
  const tax = Math.round((taxable * taxRatePercent) / 100);

  return {
    lines,
    subtotal,
    discount: discountKobo,
    deliveryFee: deliveryKobo,
    tax,
    total: taxable + tax + deliveryKobo,
  };
};

module.exports = { toKobo, toNaira, calculateTotals };
