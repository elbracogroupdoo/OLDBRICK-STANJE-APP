import httpClient from "./httpClient";

// Svi endpointi traze prijavljenog korisnika (token se dodaje u httpClient-u).

export async function getInventoryPeriods() {
  const { data } = await httpClient.get("/api/analytics/inventory-periods");
  return data;
}

export async function getAnalyticsSummary({ from, to, compareFrom, compareTo }) {
  const params = { from, to };
  if (compareFrom && compareTo) {
    params.compareFrom = compareFrom;
    params.compareTo = compareTo;
  }
  const { data } = await httpClient.get("/api/analytics/summary", { params });
  return data;
}

export async function getAnalyticsBeers(from, to) {
  const { data } = await httpClient.get("/api/analytics/beers", {
    params: { from, to },
  });
  return data;
}

export async function getAnalyticsTrend(from, to, bucket) {
  const { data } = await httpClient.get("/api/analytics/trend", {
    params: { from, to, bucket },
  });
  return data;
}

export async function getSuspiciousDays(from, to) {
  const { data } = await httpClient.get("/api/analytics/suspicious-days", {
    params: { from, to },
  });
  return data;
}

export async function getWeekdays(from, to) {
  const { data } = await httpClient.get("/api/analytics/weekdays", { params: { from, to } });
  return data;
}

export async function getRestocks(from, to) {
  const { data } = await httpClient.get("/api/analytics/restocks", { params: { from, to } });
  return data;
}

// Trenutna zaliha (ne zavisi od izabranog perioda)
export async function getStock() {
  const { data } = await httpClient.get("/api/analytics/stock");
  return data;
}

export async function getInventoryDifferences(datum) {
  const { data } = await httpClient.get("/api/analytics/inventory-differences", {
    params: { datum },
  });
  return data;
}
