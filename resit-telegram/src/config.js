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

  // Public HTTPS address of this server. Render sets RENDER_EXTERNAL_URL automatically.
  // When empty, the bot uses polling instead of a webhook (handy for testing on a laptop).
  publicUrl: (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, ""),

  telegram: {
    token: () => required("TELEGRAM_BOT_TOKEN"),
    // Telegram user ids allowed to use the bot, comma-separated. Empty = anyone.
    allowedUserIds: (process.env.ALLOWED_USER_IDS || "")
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean),
  },

  gemini: {
    apiKey: () => required("GEMINI_API_KEY"),
    model: process.env.GEMINI_MODEL || "gemini-flash-latest",
  },

  google: {
    clientId: () => required("GOOGLE_CLIENT_ID"),
    clientSecret: () => required("GOOGLE_CLIENT_SECRET"),
    refreshToken: () => required("GOOGLE_REFRESH_TOKEN"),
    driveFolderId: () => required("GOOGLE_DRIVE_FOLDER_ID"),
    spreadsheetId: () => required("GOOGLE_SHEET_ID"),
    sheetName: process.env.GOOGLE_SHEET_NAME || "Sheet1",
  },
};
