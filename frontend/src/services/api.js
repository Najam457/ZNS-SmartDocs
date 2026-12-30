import axios from "axios";

const api = axios.create({
    baseURL: "/api",
    withCredentials: true,
    timeout: 620000
});

export default api;
