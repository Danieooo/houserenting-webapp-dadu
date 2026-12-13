import axios from 'axios';
import useAuthStore from '../store/authStore';

const API = axios.create({
  baseURL: import.meta.env.MODE === 'development' ? 'http://127.0.0.1:5001/api' : (import.meta.env.VITE_API_URL || 'http://localhost:5000/api'),
  timeout: 60000,
});

// A reload restores only the refresh token. Share the request across all protected queries.
let sessionVersion = 0;
useAuthStore.subscribe((state, previous) => {
  if (state.refreshToken !== previous.refreshToken) sessionVersion++;
});
let refreshing;
function refreshSession(session) {
  if (refreshing?.session === session) return refreshing.promise;
  const promise = axios.post(`${API.defaults.baseURL}/auth/refresh`, { refreshToken: session }, {
    timeout: API.defaults.timeout,
  }).then(({ data }) => {
    const auth = useAuthStore.getState();
    if (auth.refreshToken !== session) throw new axios.CanceledError('Phiên đã thay đổi');
    auth.setAccessToken(data.accessToken);
    return data.accessToken;
  }).catch(error => {
    const auth = useAuthStore.getState();
    if (auth.refreshToken === session && error.response?.status === 401) auth.logout();
    throw error;
  }).finally(() => {
    if (refreshing?.promise === promise) refreshing = null;
  });
  refreshing = { session, promise };
  return promise;
}

const isPublic = url => ['/auth/login', '/auth/register', '/auth/logout', '/auth/refresh', '/health'].includes(url);
API.interceptors.request.use(async config => {
  if (isPublic(config.url)) return config;
  const { accessToken, refreshToken } = useAuthStore.getState();
  if (!refreshToken) throw new axios.CanceledError('Chưa đăng nhập');
  if (config.sessionVersion !== undefined && config.sessionVersion !== sessionVersion) {
    throw new axios.CanceledError('Phiên đã thay đổi');
  }
  config.sessionVersion = sessionVersion;
  const token = accessToken || await refreshSession(refreshToken);
  config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  response => response,
  async error => {
    const original = error.config;
    if (error.response?.status !== 401 || !original || original._retry || isPublic(original.url)) throw error;
    const { refreshToken, accessToken } = useAuthStore.getState();
    if (!refreshToken || original.sessionVersion !== sessionVersion) throw error;
    original._retry = true;
    // A concurrent request may have already renewed the same session.
    if (original.headers.Authorization === `Bearer ${accessToken}`) await refreshSession(refreshToken);
    return API(original);
  }
);

// Auth
export const loginApi = (data) => API.post('/auth/login', data);
export const registerApi = (data) => API.post('/auth/register', data);
export const logoutApi = (data) => API.post('/auth/logout', data);
export const getMeApi = () => API.get('/auth/me');

// Rooms
export const getRoomsApi = ({ month, year } = {}) => API.get('/rooms', { params: { month, year } });
export const getRoomApi = (id) => API.get(`/rooms/${id}`);
export const createRoomApi = (data) => API.post('/rooms', data);
export const updateRoomApi = (id, data) => API.put(`/rooms/${id}`, data);
export const deleteRoomApi = (id) => API.delete(`/rooms/${id}`);

// Tenants
export const getTenantsApi = (params) => API.get('/tenants', { params });
export const getTenantApi = (id) => API.get(`/tenants/${id}`);
export const createTenantApi = (data) => API.post('/tenants', data);
export const updateTenantApi = (id, data) => API.put(`/tenants/${id}`, data);
export const moveBackTenantApi = (id, occupantIds) => API.put(`/tenants/${id}/move-back`, { occupantIds });
export const moveOutTenantApi = (id) => API.put(`/tenants/${id}/move-out`);
export const deleteTenantApi = (id) => API.delete(`/tenants/${id}`);
export const setTenantRepresentativeApi = (id) => API.put(`/tenants/${id}/representative`);
export const uploadTenantFileApi = (id, formData) => API.post(`/tenants/${id}/files`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const deleteTenantFileApi = (tenantId, fileId) => API.delete(`/tenants/${tenantId}/files/${fileId}`);

// Invoices
export const getInvoicesApi = (params) => API.get('/invoices', { params });
export const getInvoiceApi = (id) => API.get(`/invoices/${id}`);
export const createInvoiceApi = (data) => API.post('/invoices', data);
export const previewInvoicesApi = (data) => API.post('/invoices/bulk-preview', data);
export const bulkCreateInvoicesApi = (data) => API.post('/invoices/bulk-create', data);
export const updateInvoiceApi = (id, data) => API.put(`/invoices/${id}`, data);
export const deleteInvoiceApi = (id) => API.delete(`/invoices/${id}`);
export const markInvoicePaidApi = (id, data) => API.put(`/invoices/${id}/pay`, data);
export const getInvoicePdfApi = (id) => API.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
export const notifyInvoiceApi = (id) => API.post(`/invoices/${id}/notify`);

// Dashboard
export const getDashboardSummaryApi = () => API.get('/dashboard/summary');
export const getUnpaidInvoicesApi = () => API.get('/dashboard/unpaid');
export const getExpiringTenantsApi = () => API.get('/dashboard/expiring');
export const getRevenueChartApi = () => API.get('/dashboard/revenue-chart');
export const getOccupancyChartApi = () => API.get('/dashboard/occupancy-chart');

// Settings
export const getSettingsApi = () => API.get('/settings');
export const updateSettingsApi = (data) => API.put('/settings', data);

// Export
export const exportInvoicesCsvApi = (year) => API.get(`/export/invoices?year=${year}`, { responseType: 'blob' });

export default API;

export const getArchiveApi = () => API.get('/settings/archive');
export const restoreApi = ({ type, id, asDeparted = false }) => API.put(`/settings/archive/${type}/${id}`, { asDeparted });
