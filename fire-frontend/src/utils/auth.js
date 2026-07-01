export const setToken = (token) => {
  localStorage.setItem("access_token", token);
};

export const getToken = () => {
  return localStorage.getItem("access_token");
};

export const removeToken = () => {
  localStorage.clear();
};


export const setRole = (role) => {
  localStorage.setItem("role", role.toLowerCase());
};

export const getRole = () => {
  const role = localStorage.getItem("role");
  return role ? role.toLowerCase().trim() : null;
};

export const setNombre = (nombre) => {
  localStorage.setItem("userName", nombre);
};

export const getNombre = () => {
  const nombre = localStorage.getItem("userName");
  if (nombre && nombre !== "undefined" && nombre !== "null") {
    return nombre;
  }
  return "Usuario"; 
};

export const setUser = (userData) => {
  
  localStorage.setItem("userData", JSON.stringify(userData));
  if (userData.nombre) {
    localStorage.setItem("userName", userData.nombre);
  }
};

export const getUser = () => {
  const user = localStorage.getItem("userData");
  return user ? JSON.parse(user) : null;
};

export const setLocationId = (locationId) => {
    localStorage.setItem("location_id", locationId || "");
};

export const getLocationId = () => {
    return localStorage.getItem("location_id");
};
