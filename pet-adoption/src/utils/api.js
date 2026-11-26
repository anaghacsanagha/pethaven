
const API = (
  import.meta.env.VITE_API_URL ||
  "https://pawhaven-backend-q810.onrender.com/"
).replace(/\/$/, "");

export default API;
