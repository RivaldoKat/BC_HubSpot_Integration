const axios = require('axios');

// Base URL of the mock server – flat endpoint, no sub-paths
const MOCK_BASE_URL = 'http://localhost:3001/v2.0/dummy-tenant/dummy-env/ODataV4/Company/DUNBLT/Sales_Price_Lists';

async function fetchMockPriceLines() {
  const response = await axios.get(MOCK_BASE_URL);
  const lines = response.data.value;

  // Map the data to the format you'll later send to HubSpot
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
    uniqueId: `${record.code}_${record.customerNumber}_${record.itemNumber}_${record.unitOfMeasure}_${record.startingDate || 'no-date'}`
  }));
}

(async () => {
  console.log('Testing mock BC fetch...\n');
  try {
    const lines = await fetchMockPriceLines();
    console.log(`Fetched ${lines.length} price lines from mock`);
    console.log('First line:', JSON.stringify(lines[0], null, 2));
  } catch (err) {
    console.error('Error:', err.message);
    if (err.response) {
      console.error('Status:', err.response.status);
      console.error('Response data:', err.response.data);
    }
  }
})();