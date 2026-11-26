
const API = (
  import.meta.env.VITE_API_URL ||
  "https://pawhaven-server.onrender.com"
).replace(/\/$/, "");

export default API;
