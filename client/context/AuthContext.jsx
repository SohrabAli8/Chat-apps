import { createContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { io } from "socket.io-client";

const backendUrl = import.meta.env.VITE_BACKEND_URL;
axios.defaults.baseURL = backendUrl;

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [authUser, setAuthUser] = useState(null);
  const [socket, setSocket] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);

  const connectSocket = (jwtToken) => {
    if (!jwtToken) return;

    const newSocket = io(backendUrl, {
      auth: { token: jwtToken },
    });

    setSocket(newSocket);

    newSocket.on("connect", () => console.log("✅ Socket connected", newSocket.id));
    newSocket.on("disconnect", () => console.log("❌ Socket disconnected"));
    newSocket.on("getOnlineUser", (users) => setOnlineUsers(users));
  };

  const checkAuth = async () => {
    try {
      if (!token) return;
      axios.defaults.headers.common["token"] = token;
      const { data } = await axios.get("/api/auth/check");
      if (data.success && data.user) {
        setAuthUser(data.user);
        connectSocket(token);
      } else {
        logout();
      }
    } catch {
      logout();
    }
  };

  const login = async (state, credentials) => {
    try {
      const { data } = await axios.post(`/api/auth/${state}`, credentials);
      if (data.success) {
        setAuthUser(data.userData);
        setToken(data.token);
        localStorage.setItem("token", data.token);
        axios.defaults.headers.common["token"] = data.token;
        connectSocket(data.token);
        toast.success(data.message || "Login successful");
      } else {
        toast.error(data.message || "Login failed");
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setAuthUser(null);
    setOnlineUsers([]);
    socket?.disconnect();
    setSocket(null);
    axios.defaults.headers.common["token"] = null;
    toast.success("Logout successfully");
  };

  const updateProfile = async (body) => {
    try {
      const { data } = await axios.put("/api/auth/update-profile", body);
      if (data.success && data.user) {
        setAuthUser(data.user);
        toast.success("Profile updated successfully");
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  useEffect(() => {
    checkAuth();
  }, [token]);

  return (
    <AuthContext.Provider
      value={{ authUser, token, login, logout, updateProfile, socket, onlineUsers, axios }}
    >
      {children}
    </AuthContext.Provider>
  );
};
