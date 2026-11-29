
import axios from "axios";

export const apiClient = axios.create({
  baseURL: "/api",
  timeout: 15000,
});


// import axios from "axios";

// export const apiClient = axios.create({
//   baseURL: "/api",
//   headers: { Accept: "application/json" },
//   timeout: 10_000,
// });
