import crypto from 'crypto';
import https from 'https';
import dotenv from 'dotenv';

dotenv.config();

// API Configuration
const requireEnv = (key) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable ${key}`);
  }
  return value;
};

const CLIENT_ID = requireEnv('DASHBOARD_CLIENT_ID');
const CLIENT_SECRET = requireEnv('DASHBOARD_CLIENT_SECRET');
const API_URL = process.env.DASHBOARD_STATS_URL ?? 'https://nd-upsc-api.dl6.in/dashboard-stats';

/**
 * Generates HMAC authentication credentials
 */
function generateHMACAuth() {
  // Generate timestamp (UNIX timestamp in seconds)
  const ts = Math.floor(Date.now() / 1000);
  
  // Generate HMAC using SHA-256
  // Format: SHA256(client_secret + client_id + timestamp)
  const hmac_str = CLIENT_SECRET + CLIENT_ID + ts;
  const hmac = crypto.createHash('sha256').update(hmac_str).digest('hex');
  
  return {
    client_id: CLIENT_ID,
    hmac,
    ts,
  };
}

/**
 * Test function to verify HMAC generation and API call
 */
async function testDashboardStatsAPI() {
  console.log('========================================');
  console.log('🧪 TESTING DASHBOARD STATS API');
  console.log('========================================\n');

  try {
    // Step 1: Generate HMAC authentication
    console.log('📝 Step 1: Generating HMAC Authentication...');
    const auth = generateHMACAuth();
    console.log('Generated Auth:', JSON.stringify(auth, null, 2));
    console.log('HMAC String (for verification):', `${CLIENT_SECRET}${CLIENT_ID}${auth.ts}`);
    console.log('');

    // Step 2: Prepare request
    console.log('📤 Step 2: Preparing API Request...');
    const requestBody = {
      auth_set: {
        client_id: auth.client_id,
        hmac: auth.hmac,
        ts: String(auth.ts),
      },
    };
    const payload = JSON.stringify(requestBody);
    console.log('API URL:', API_URL);
    console.log('Request Method: GET (with body)');
    console.log('Request Body:', JSON.stringify(requestBody, null, 2));
    console.log('');

    // Step 3: Make API call via https.request
    console.log('🌐 Step 3: Making API Call with https.request (GET + body)...\n');

    const url = new URL(API_URL);
    const options = {
      hostname: url.hostname,
      path: url.pathname,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        Accept: 'application/json',
      },
      timeout: 10_000,
    };

    const responseData = await new Promise((resolve, reject) => {
      const startTime = Date.now();
      const req = https.request(options, (res) => {
        let rawData = '';

        console.log('Response Status:', res.statusCode);
        console.log('Response Headers:', res.headers);

        res.on('data', (chunk) => {
          rawData += chunk;
        });

        res.on('end', () => {
          const duration = Date.now() - startTime;
          console.log('Request Duration:', `${duration}ms`);
          console.log('');

          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            try {
              const parsed = JSON.parse(rawData);
              resolve(parsed);
            } catch (parseError) {
              reject(parseError);
            }
          } else {
            reject(
              new Error(
                `HTTP ${res.statusCode} ${res.statusMessage ?? ''} - Body: ${rawData}`,
              ),
            );
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.write(payload);
      req.end();
    });

    // Step 4: Parse and log response
    console.log('📥 Step 4: Parsing Response...');
    
    console.log('✅ API Response Received:');
    console.log('========================================');
    console.log(JSON.stringify(responseData, null, 2));
    console.log('========================================\n');

    // Step 5: Analyze response structure
    console.log('📊 Step 5: Response Analysis...');
    console.log('Status:', responseData.status);
    console.log('Code:', responseData.code);
    console.log('Message:', responseData.message);
    console.log('Request ID:', responseData.request_id);
    console.log('DateTime:', responseData.datetime);
    console.log('Last Updated:', responseData.data?.last_updated);
    console.log('Stats Count:', responseData.data?.stats?.length || 0);
    console.log('');

    // Step 6: Sample data preview
    if (responseData.data?.stats && responseData.data.stats.length > 0) {
      console.log('📋 Step 6: Sample Data Preview (first 3 records):');
      console.log(JSON.stringify(responseData.data.stats.slice(0, 3), null, 2));
      console.log('');

      // Check date formats
      const dateFormats = new Set();
      responseData.data.stats.forEach((stat) => {
        if (stat.exam_date.includes('/')) {
          dateFormats.add('DD/MM/YYYY');
        } else if (stat.exam_date.includes('-')) {
          dateFormats.add('DD-MM-YYYY');
        }
      });
      console.log('📅 Date Formats Found:', Array.from(dateFormats));
      console.log('');

      // Check verification modes
      const verificationModes = new Set(
        responseData.data.stats.map((stat) => stat.verification_mode),
      );
      console.log('🔐 Verification Modes Found:', Array.from(verificationModes));
      console.log('');

      // Summary statistics
      const totalAdmits = responseData.data.stats.reduce((sum, stat) => sum + stat.admit_count, 0);
      const automatedCount = responseData.data.stats
        .filter((stat) => stat.verification_mode === 'A')
        .reduce((sum, stat) => sum + stat.admit_count, 0);
      const manualCount = responseData.data.stats
        .filter((stat) => stat.verification_mode === 'M')
        .reduce((sum, stat) => sum + stat.admit_count, 0);

      console.log('📈 Summary Statistics:');
      console.log('Total Admits:', totalAdmits);
      console.log('Automated Logins:', automatedCount);
      console.log('Manual Logins:', manualCount);
      console.log('');
    }

    console.log('========================================');
    console.log('✅ TEST COMPLETED SUCCESSFULLY!');
    console.log('========================================');
  } catch (error) {
    console.error('========================================');
    console.error('❌ TEST FAILED!');
    console.error('========================================');
    console.error('Error:', error);
    if (error instanceof Error) {
      console.error('Error Message:', error.message);
      console.error('Error Stack:', error.stack);
    }
    console.error('========================================');
    process.exit(1);
  }
}

// Run the test
testDashboardStatsAPI();

