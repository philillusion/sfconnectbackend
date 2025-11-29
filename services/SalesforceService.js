async function refreshToken(db) {
  const sf = db.data.settings?.salesforce;
  if (!sf || !sf.refreshToken) throw new Error("No refresh token available");

  const loginUrl = sf.isSandbox
    ? "https://test.salesforce.com"
    : "https://login.salesforce.com";
  const params = new URLSearchParams();
  params.append("grant_type", "refresh_token");
  params.append("client_id", sf.clientId);
  params.append("client_secret", sf.clientSecret);
  params.append("refresh_token", sf.refreshToken);

  const res = await fetch(`${loginUrl}/services/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Token refresh failed: ${text}`);
  }

  const data = await res.json();

  // Update DB with new access token
  db.data.settings.salesforce.accessToken = data.access_token;
  await db.write();

  return data.access_token;
}

async function fetchWithRetry(db, url, options) {
  const sf = db.data.settings?.salesforce;
  if (!sf || !sf.accessToken) throw new Error("Not connected to Salesforce");

  // First attempt
  let res = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${sf.accessToken}`,
    },
  });

  // If 401, try refresh
  if (res.status === 401) {
    console.log("Salesforce token expired, refreshing...");
    try {
      const newToken = await refreshToken(db);
      // Retry with new token
      res = await fetch(url, {
        ...options,
        headers: {
          ...options.headers,
          Authorization: `Bearer ${newToken}`,
        },
      });
    } catch (err) {
      console.error("Failed to refresh token:", err);
      // Throw original 401 error text if refresh fails
      const text = await res.text();
      throw new Error(text);
    }
  }

  if (!res.ok) {
    const text = await res.text();
    // Parse Salesforce error array if possible
    try {
      const errs = JSON.parse(text);
      if (Array.isArray(errs) && errs[0]?.message) {
        throw new Error(errs[0].message);
      }
    } catch (e) {
      // ignore json parse error
    }
    throw new Error(text);
  }

  // Return json if content-type is json, else null (for delete)
  const contentType = res.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    return res.json();
  }
  return null;
}

export const createAccount = async (db, data) => {
  const sf = db.data.settings?.salesforce;
  if (!sf) return null;

  const url = `${sf.instanceUrl}/services/data/v58.0/sobjects/Account/`;
  const body = {
    Name: data.name,
    Industry: data.industry,
    Phone: data.phone,
    Website: data.website,
    Type: data.type,
    AnnualRevenue: data.annualRevenue,
  };

  const result = await fetchWithRetry(db, url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return result.id;
};

export const updateAccount = async (db, sfId, data) => {
  const sf = db.data.settings?.salesforce;
  if (!sf) return;

  const url = `${sf.instanceUrl}/services/data/v58.0/sobjects/Account/${sfId}`;
  const body = {};
  if (data.name) body.Name = data.name;
  if (data.industry) body.Industry = data.industry;
  if (data.phone) body.Phone = data.phone;
  if (data.website) body.Website = data.website;
  if (data.type) body.Type = data.type;
  if (data.annualRevenue) body.AnnualRevenue = data.annualRevenue;

  await fetchWithRetry(db, url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
};

export const deleteAccount = async (db, sfId) => {
  const sf = db.data.settings?.salesforce;
  if (!sf) return;

  const url = `${sf.instanceUrl}/services/data/v58.0/sobjects/Account/${sfId}`;

  await fetchWithRetry(db, url, {
    method: "DELETE",
    headers: {},
  });
};
