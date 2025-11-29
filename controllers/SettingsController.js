import { nanoid } from "nanoid";

function getDb(req) {
  return req.app.locals.db;
}

const REDIRECT_URI = "http://localhost:4000/api/oauth/callback";

export const getSettings = async (req, res) => {
  const db = getDb(req);
  await db.read();
  const settings = db.data.settings || {};
  const sf = settings.salesforce || {};

  res.json({
    connected: !!sf.accessToken,
    clientId: sf.clientId || "",
    instanceUrl: sf.instanceUrl || "",
    isSandbox: sf.isSandbox || false,
  });
};

export const connect = async (req, res) => {
  const { clientId, clientSecret, isSandbox } = req.body;
  const db = getDb(req);
  await db.read();

  if (!db.data.settings) db.data.settings = {};
  db.data.settings.salesforce = {
    ...db.data.settings.salesforce,
    clientId,
    clientSecret,
    isSandbox,
  };
  await db.write();

  const loginUrl = isSandbox
    ? "https://test.salesforce.com"
    : "https://login.salesforce.com";
  const authUrl = `${loginUrl}/services/oauth2/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(
    REDIRECT_URI
  )}`;

  res.json({ authUrl });
};

export const callback = async (req, res) => {
  const { code } = req.query;
  const db = getDb(req);
  await db.read();

  const sf = db.data.settings?.salesforce;
  if (!sf || !sf.clientId || !sf.clientSecret) {
    return res.status(400).send("Missing Salesforce configuration");
  }

  const loginUrl = sf.isSandbox
    ? "https://test.salesforce.com"
    : "https://login.salesforce.com";

  try {
    const params = new URLSearchParams();
    params.append("grant_type", "authorization_code");
    params.append("code", code);
    params.append("client_id", sf.clientId);
    params.append("client_secret", sf.clientSecret);
    params.append("redirect_uri", REDIRECT_URI);

    const response = await fetch(`${loginUrl}/services/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(text);
    }

    const data = await response.json();

    db.data.settings.salesforce = {
      ...sf,
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      instanceUrl: data.instance_url,
      issuedAt: data.issued_at,
    };
    await db.write();

    res.redirect("http://localhost:3000?status=success");
  } catch (err) {
    console.error("OAuth Error:", err);
    res.status(500).send("Authentication failed: " + err.message);
  }
};

export const disconnect = async (req, res) => {
  const db = getDb(req);
  await db.read();

  if (db.data.settings && db.data.settings.salesforce) {
    delete db.data.settings.salesforce;
    await db.write();
  }

  res.json({ success: true });
};
