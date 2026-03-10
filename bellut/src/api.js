// To powinno być w Twoim pliku api.js lub tam gdzie konfigurujesz axios
import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:5001', // Upewnij się, że port to 5001!
});

// Dodaj to, żeby token był zawsze wysyłany
api.interceptors.request.use(config => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export default api;