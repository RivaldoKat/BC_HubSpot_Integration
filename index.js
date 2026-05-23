require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cron = require('node-cron');

const app = express();
const PORT = process.env.PORT;

// ====================== BC AUTH ======================
let bcAccessToken = null;
let tokenExpiry = null;

// async function getBCToken() {
//   if (bcAccessToken && tokenExpiry > Date.now()) {
//     return bcAccessToken;
//   }

//   const tokenUrl = `https://login.microsoftonline.com/${process.env.BC_TENANT_ID}/oauth2/v2.0/token`;
//   const params = new URLSearchParams();
//   params.append('client_id', process.env.BC_CLIENT_ID);
//   params.append('client_secret', process.env.BC_CLIENT_SECRET);
//   params.append('scope', 'https://api.businesscentral.dynamics.com/.default');
//   params.append('grant_type', 'client_credentials');

//   const response = await axios.post(tokenUrl, params);
//   bcAccessToken = response.data.access_token;
//   tokenExpiry = Date.now() + (response.data.expires_in - 60) * 1000;
//   return bcAccessToken;
// }

// ====================== BC DATA FETCH ======================
async function fetchPriceLines() {
  // ------------------ MOCK MODE ------------------
  if (process.env.USE_MOCK === 'true') {
    console.log('Using mock BC server');
    // Even though we call getBCToken, the mock ignores auth (can be removed if desired)
    const token = await getBCToken();
    const baseUrl = 'http://localhost:3001/v2.0/dummy-tenant/dummy-env/ODataV4/Company/DUNBLT/Sales_Price_Lists';

    const response = await axios.get(baseUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const lines = response.data.value;
    return lines.map(record => ({
      priceListCode: record.code,
      customerNumber: record.customerNumber,
      itemNumber: record.itemNumber,
      unitOfMeasure: record.unitOfMeasure || 'EA',
      unitPrice: record.unitPrice,
      currency: record.currencyCode,
      startingDate: record.startingDate,
      endingDate: record.endingDate,
      lineDiscount: record.lineDiscountPercent,
      uniqueId: `${record.code}_${record.customerNumber || 'no-cust'}_${record.itemNumber}_${record.unitOfMeasure}_${record.startingDate || 'no-date'}`
    }));
  }

  // ------------------ REAL BC MODE (custom API) ------------------
  // When USE_MOCK=false, BC custom endpoint (Sales_Price_Lists)
  const token = await getBCToken();
  const baseUrl = `https://api.businesscentral.dynamics.com/v2.0/${process.env.BC_TENANT_ID}/${process.env.BC_ENVIRONMENT}/ODataV4/Company('${encodeURIComponent(process.env.BC_COMPANY_ID)}')`;

  const response = await axios.get(`${baseUrl}/Sales_Price_Lists`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const lines = response.data.value;
  // Map the real data – adjust property names to match the exact response from BC metadata
  return lines.map(record => ({
    priceListCode: record.code,                     
    customerNumber: record.customerNumber,
    itemNumber: record.itemNumber,
    unitOfMeasure: record.unitOfMeasure || 'EA',
    unitPrice: record.unitPrice,
    currency: record.currencyCode,
    startingDate: record.startingDate,
    endingDate: record.endingDate,
    lineDiscount: record.lineDiscountPercent,
    uniqueId: `${record.code}_${record.customerNumber || 'no-cust'}_${record.itemNumber}_${record.unitOfMeasure}_${record.startingDate || 'no-date'}`
  }));
}

// ====================== HUBSPOT UPSERT (PLACEHOLDER) ======================
async function upsertPriceLinesToHubSpot(priceLines) {
  
//   const objectType = process.env.HUBSPOT_CUSTOM_OBJECT;
  const objectType = process.env.HUBSPOT_OBJECT_TYPE_ID;
  const url = `https://api.hubapi.com/crm/v3/objects/${objectType}/batch/upsert`;
  const batchSize = 100;

  for (let i = 0; i < priceLines.length; i += batchSize) {
    const batch = priceLines.slice(i, i + batchSize);
    const inputs = batch.map(line => ({
      id: line.uniqueId,
      idProperty: process.env.HUBSPOT_UNIQUE_ID_PROPERTY || 'unique_price_id',
      properties: {
        unique_price_id: line.uniqueId,
        price_list_code: line.priceListCode,
        item_number: line.itemNumber,
        unit_price: line.unitPrice.toString(),
        currency: line.currency,
        unit_of_measure: line.unitOfMeasure,
        starting_date: line.startingDate,
        ending_date: line.endingDate || '',
        line_discount: line.lineDiscount ? line.lineDiscount.toString() : '0',
      },
    }));

    await axios.post(url, { inputs }, {
      headers: {
        Authorization: `Bearer ${process.env.HUBSPOT_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
    });
  }
  
  console.log(`HubSpot upsert skipped – ${priceLines.length} lines ready to sync`);
}

// ====================== SYNC ROUTE ======================
app.get('/sync', async (req, res) => {
  try {
    console.log('Starting price list sync…');
    const lines = await fetchPriceLines();
    console.log(`Fetched ${lines.length} price lines.`);
    await upsertPriceLinesToHubSpot(lines);
    console.log('Sync complete.');
    res.json({ success: true, count: lines.length });
  } catch (error) {
    console.error('Sync failed:', error.response?.data || error.message);
    res.status(500).json({ error: error.message });
  }
});

// Optional scheduled sync (every night at 2 AM)
cron.schedule('0 2 * * *', () => {
  console.log('Running scheduled price sync');
  fetchPriceLines()
    .then((lines) => upsertPriceLinesToHubSpot(lines))
    .catch((err) => console.error('Scheduled sync error', err));
});

// ====================== START SERVER ======================
app.listen(PORT, () => {
  console.log(`Express server running on port ${PORT}`);
  console.log(`Mock mode: ${process.env.USE_MOCK}`);
});