const { Client } = require('pg');
const { google } = require('googleapis');
const { selectAuthMethod } = require('./backup-auth');

async function runBackup() {
  console.log('[GDrive Backup] Starting self-contained backup process...');

  const dbUrl = process.env.DATABASE_URL;
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  const serviceAccountKey = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!dbUrl) {
    console.error('[GDrive Backup] Error: DATABASE_URL is missing!');
    process.exit(1);
  }

  if (!folderId) {
    console.error('[GDrive Backup] Error: GOOGLE_DRIVE_FOLDER_ID is missing!');
    process.exit(1);
  }

  const authMethod = selectAuthMethod({
    clientId,
    clientSecret,
    refreshToken,
    serviceAccountKey,
  });

  if (!authMethod) {
    console.error('[GDrive Backup] Error: Configure either complete OAuth2 credentials or GOOGLE_SERVICE_ACCOUNT_KEY for a Shared Drive.');
    process.exit(1);
  }

  // Clean the database URL (strip leading/trailing double quotes)
  const cleanDbUrl = dbUrl.replace(/^"/, '').replace(/"$/, '');

  let credentials;
  if (authMethod === 'service-account') {
    try {
      credentials = JSON.parse(serviceAccountKey);
    } catch (err) {
      console.error('[GDrive Backup] Error parsing GOOGLE_SERVICE_ACCOUNT_KEY JSON:', err.message);
      process.exit(1);
    }
  }

  const backupData = {
    timestamp: new Date().toISOString(),
    version: '1.5.2',
    tables: {}
  };

  const tables = ['User', 'RefreshToken', 'Settings', 'Room', 'Tenant', 'TenantFile', 'Invoice'];

  console.log('[GDrive Backup] Connecting to Neon PostgreSQL database...');
  const client = new Client({
    connectionString: cleanDbUrl,
    ssl: { rejectUnauthorized: false } // Required for Neon secure connection
  });

  try {
    await client.connect();
    console.log('[GDrive Backup] Connected successfully!');
    
    // Print all existing tables in public schema for debugging
    const tablesCheck = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public'");
    console.log('[GDrive Backup] Debug - Tables found in public schema:', tablesCheck.rows.map(r => r.table_name).join(', ') || 'NONE');

    console.log('[GDrive Backup] Fetching table data...');

    for (const table of tables) {
      console.log(`[GDrive Backup] Fetching table "${table}"...`);
      const res = await client.query(`SELECT * FROM "public"."${table}"`);
      backupData.tables[table] = res.rows;
      console.log(`[GDrive Backup] -> Fetched ${res.rows.length} rows from "${table}"`);
    }

    console.log('[GDrive Backup] ✅ All tables fetched successfully!');
  } catch (error) {
    console.error('[GDrive Backup] ❌ Database extraction failed:', error.message);
    process.exit(1);
  } finally {
    try {
      await client.end();
    } catch (e) {}
  }

  // Now, upload to Google Drive
  try {
    let auth;
    let drive;

    if (authMethod === 'oauth2') {
      console.log('[GDrive Backup] Authenticating with Google Drive API via OAuth2 (User Account)...');
      const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
      oauth2Client.setCredentials({ refresh_token: refreshToken });
      await oauth2Client.getAccessToken();
      auth = oauth2Client;
      drive = google.drive({ version: 'v3', auth });
      await drive.about.get({ fields: 'user' });
      console.log('[GDrive Backup] OAuth2 authentication verified successfully!');
    } else {
      console.log('[GDrive Backup] Authenticating with Google Drive API via Service Account (Shared Drive only)...');
      const privateKey = credentials.private_key.replace(/\\n/g, '\n');
      auth = new google.auth.GoogleAuth({
        credentials: {
          client_email: credentials.client_email,
          private_key: privateKey,
        },
        scopes: [
          'https://www.googleapis.com/auth/drive.file',
          'https://www.googleapis.com/auth/drive'
        ],
      });
      drive = google.drive({ version: 'v3', auth });
      await drive.about.get({ fields: 'user' });
      console.log('[GDrive Backup] Service Account authentication verified successfully!');
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const fileName = `house-renting-backup-${todayStr}.json`;

    console.log(`[GDrive Backup] Uploading file '${fileName}' to GDrive folder '${folderId}'...`);

    const fileMetadata = {
      name: fileName,
      parents: [folderId],
    };

    // Serialize data to JSON string buffer
    const jsonString = JSON.stringify(backupData, null, 2);
    const bufferStream = require('stream').Readable.from([jsonString]);

    const media = {
      mimeType: 'application/json',
      body: bufferStream,
    };

    const response = await drive.files.create({
      resource: fileMetadata,
      media: media,
      fields: 'id, name, webViewLink',
      supportsAllDrives: true // Bật để hỗ trợ tải lên các thư mục thuộc Shared Drives nếu có
    });

    console.log(`[GDrive Backup] ✅ Success! Database backup saved to Google Drive.`);
    console.log(`[GDrive Backup] GDrive File ID: ${response.data.id}`);
    console.log(`[GDrive Backup] WebView Link: ${response.data.webViewLink}`);
  } catch (error) {
    if (authMethod === 'oauth2' && error.message.includes('invalid_grant')) {
      console.error('\n======================================================');
      console.error('⚠️ GOOGLE DRIVE AUTHENTICATION ERROR:');
      console.error('The OAuth2 Refresh Token has expired or is invalid (invalid_grant).');
      console.error('Generate a new offline refresh token and update GOOGLE_REFRESH_TOKEN in GitHub repository secrets.');
      console.error('======================================================\n');
    }
    if (
      authMethod === 'service-account'
      && error.message.includes('Service Accounts do not have storage quota')
    ) {
      console.error('[GDrive Backup] Service Account uploads require a Google Shared Drive. Configure OAuth2 for personal My Drive.');
    }
    console.error('[GDrive Backup] ❌ Google Drive upload failed:', error.message);
    process.exit(1);
  }
}

runBackup();
