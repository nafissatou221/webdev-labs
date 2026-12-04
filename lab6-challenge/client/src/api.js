let accessToken = null;

export function setAccessToken(token) {
  accessToken = token;
}

async function refreshAccessToken() {
  const res = await fetch("/api/auth/refresh", {
    method: "POST",
    credentials: "include"
  });

  if (!res.ok) {
    accessToken = null;
    return false;
  }

  const data = await res.json();
  accessToken = data.token;
  return true;
}

export async function api(path, { method = "GET", body } = {}) {
  async function sendRequest() {
    return fetch(path, {
      method,
      credentials: "include",
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
  }

  let res = await sendRequest();

  if (res.status === 401 && path !== "/api/auth/refresh") {
    const refreshed = await refreshAccessToken();

    if (refreshed) {
      res = await sendRequest();
    }
  }

  if (res.status === 204) return null;

  const data = await res.json();

  if (!res.ok) {
    const error = new Error(data.error?.message ?? "Request failed.");
    error.status = res.status;
    error.details = data.error?.details;
    throw error;
  }

  return data;
}