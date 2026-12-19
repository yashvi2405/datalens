// Every call to the backend lives here. Components never use axios directly.
import axios from 'axios';

const REPORTS_URL = '/api/reports';

// Creates a report from a CSV file chosen by the user.
export async function uploadReport(file) {
  const form = new FormData();
  form.append('file', file); // The backend expects the field name "file".
  const { data } = await axios.post(REPORTS_URL, form);
  return data;
}

// Returns { items, total }.
export async function fetchReports() {
  const { data } = await axios.get(REPORTS_URL);
  return data;
}

export async function fetchStats() {
  const { data } = await axios.get(`${REPORTS_URL}/stats`);
  return data;
}

export async function fetchReport(id) {
  const { data } = await axios.get(`${REPORTS_URL}/${encodeURIComponent(id)}`);
  return data;
}

export async function deleteReport(id) {
  const { data } = await axios.delete(`${REPORTS_URL}/${encodeURIComponent(id)}`);
  return data;
}

// The address of a download, for use in a normal link. format is "json" or "csv".
export function exportUrl(id, format) {
  return `${REPORTS_URL}/${encodeURIComponent(id)}/export?format=${format}`;
}

// What to show the user when a call fails: { message, errors }.
// Without a message from the API, the request most likely never reached the backend.
export function getApiError(error) {
  const data = error.response?.data;
  return {
    message:
      data?.message || 'Could not reach the server. Check that it is running, then try again.',
    errors: data?.errors || [],
  };
}
