import axios from 'axios';

const API = axios.create({ baseURL: '/api' });

export const getDashboard   = () => API.get('/dashboard').then(r => r.data);
export const getCustomers   = (params) => API.get('/customers', { params }).then(r => r.data);
export const getCustomer    = (id) => API.get(`/customers/${id}`).then(r => r.data);
export const sendChat       = (payload) => API.post('/chat', payload).then(r => r.data);
export const getKnowledge   = () => API.get('/knowledge').then(r => r.data);
export const rebuildIndex   = (force) => API.post('/knowledge/rebuild', { force }).then(r => r.data);
export const getHealth      = () => API.get('/health').then(r => r.data);

export default API;
