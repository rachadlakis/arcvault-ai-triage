// Copy this file to config.js (same folder) and fill in your values.
// config.js is git-ignored, so your key never goes to GitHub.
// Keep this for local use only: anyone who can open the page can read config.js.
window.ARCVAULT_CONFIG = {
  // Claude API key for the support guide chat (https://console.anthropic.com)
  ANTHROPIC_API_KEY: 'sk-ant-your-key-here',

  // Model for the chat
  CLAUDE_MODEL: 'claude-haiku-5-5',

  // n8n webhook that receives support requests.
  // Use /webhook/ when the workflow is active, or /webhook-test/ while testing in the editor.
  N8N_WEBHOOK_URL: 'https://rachadlakis.app.n8n.cloud/webhook/arcvault-intake',

  // How long the portal waits for n8n before showing a timeout message (milliseconds)
  SUBMIT_TIMEOUT_MS: 60000,
};
