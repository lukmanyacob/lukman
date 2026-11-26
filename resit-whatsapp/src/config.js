import "dotenv/config";

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Environment variable ${name} belum diset (lihat .env.example)`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT || 3000),

  whatsapp: {
    token: () => required("WHATSAPP_TOKEN"),
    phoneNumberId: () => required("WHATSAPP_PHONE_NUMBER_ID"),
    verifyToken: () => required("WHATSAPP_VERIFY_TOKEN"),
    // Optional: when set, every webhook POST must carry a valid X-Hub-Signature-256.
    appSecret: process.env.WHATSAPP_APP_SECRET || "",
    graphVersion: process.env.WHATSAPP_GRAPH_VERSION || "v21.0",
    // Optional comma-separated list of phone numbers (e.g. 60123456789) allowed to use the bot.
    allowedNumbers: (process.env.ALLOWED_NUMBERS || "")
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean),
  },

  google: {
    clientId: () => required("GOOGLE_CLIENT_ID"),
    clientSecret: () => required("GOOGLE_CLIENT_SECRET"),
    refreshToken: () => required("GOOGLE_REFRESH_TOKEN"),
    driveFolderId: () => required("GOOGLE_DRIVE_FOLDER_ID"),
    spreadsheetId: () => required("GOOGLE_SHEET_ID"),
    sheetName: process.env.GOOGLE_SHEET_NAME || "Sheet1",
  },

  claude: {
    model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
  },
};
