const express = require('express');
const app = express();
const PORT = 3001;

// Sample price list data – mimics your "Sales_Price_Lists" custom API
const mockPriceLists = [
  {
    id: 1,
    code: "RETAIL",
    customerNumber: "C0001",
    customerName: "Test Customer A",
    itemNumber: "A1000",
    itemDescription: "Widget",
    unitOfMeasure: "EA",
    unitPrice: 49.99,
    currencyCode: "USD",
    startingDate: "2026-01-01",
    endingDate: "2026-12-31",
    lineDiscountPercent: 0
  },
  {
    id: 2,
    code: "WHOLESALE",
    customerNumber: "C0002",
    customerName: "Test Customer B",
    itemNumber: "A1000",
    itemDescription: "Widget",
    unitOfMeasure: "EA",
    unitPrice: 39.99,
    currencyCode: "USD",
    startingDate: "2026-01-01",
    endingDate: "2026-06-30",
    lineDiscountPercent: 10
  },
  {
    id: 3,
    code: "RETAIL",
    customerNumber: "C0001",
    customerName: "Test Customer A",
    itemNumber: "B2000",
    itemDescription: "Gadget",
    unitOfMeasure: "BOX",
    unitPrice: 120.00,
    currencyCode: "USD",
    startingDate: "2026-02-01",
    endingDate: null,
    lineDiscountPercent: 5
  }
];

// Flat custom endpoint – returns everything at once
app.get('/v2.0/:tenantId/:environment/ODataV4/Company/:companyId/Sales_Price_Lists', (req, res) => {
  console.log(`Mock BC called for company ${req.params.companyId}`);
  res.json({
    "@odata.context": "https://mock-bc.local/$metadata#Sales_Price_Lists",
    "value": mockPriceLists
  });
});

// Catch-all for debugging
app.use((req, res) => {
  console.log('404 - Unmatched route:', req.method, req.originalUrl);
  res.status(404).send('Mock: no route matched');
});

app.listen(PORT, () => {
  console.log(`Mock Business Central running on http://localhost:${PORT}`);
});