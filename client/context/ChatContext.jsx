import { createContext, useContext, useEffect, useState } from "react";
import { AuthContext } from "./AuthContext";
import toast from "react-hot-toast";

export const ChatContext = createContext();

export const ChatProvider = ({ children }) => {
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [unseenMessages, setUnseenMessages] = useState({});

  const { socket, axios } = useContext(AuthContext);

  // Get all users
  const getUsers = async () => {
    try {
      const { data } = await axios.get("/api/messages/users");
      if (data.success) {
        setUsers(data.users || []);
        setUnseenMessages(data.unseenMessages || {});
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  // Get messages for selected user
  const getMessages = async (userId) => {
    try {
      const { data } = await axios.get(`/api/messages/${userId}`);
      if (data.success) {
        setMessages(Array.isArray(data.messages) ? data.messages : []);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  // Send message to selected user
  const sendMessage = async (messageData) => {
    if (!selectedUser) return;
    try {
      const { data } = await axios.post(
        `/api/messages/send/${selectedUser._id}`,
        messageData
      );
      if (data.success) {
        // Ensure prevMessages is always an array
        setMessages((prevMessages = []) => [...prevMessages, data.newMessage]);
      } else {
        toast.error(data.message || "Failed to send message");
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  // Subscribe to socket messages
  const subscribeToMessages = () => {
    if (!socket) return;

   socket.on("newMessage", (newMessage) => {
  try {
    // normalize senderId
    const incomingSenderId = (newMessage && (newMessage.senderId || newMessage.sender || (newMessage.senderId && newMessage.senderId.toString && newMessage.senderId.toString())))?.toString?.() || null;

    if (selectedUser && incomingSenderId === (selectedUser._id || selectedUser.id).toString()) {
      // message belongs to currently open chat
      newMessage.seen = true;
      setMessages((prevMessages = []) => [...prevMessages, newMessage]);
      // mark as seen on server
      if (newMessage._id) {
        axios.put(`/api/messages/mark/${newMessage._id}`).catch(() => {});
      }
    } else {
      // increment unseen count
      if (!incomingSenderId) return;
      setUnseenMessages((prev = {}) => ({
        ...prev,
        [incomingSenderId]: prev[incomingSenderId] ? prev[incomingSenderId] + 1 : 1,
      }));
    }
  } catch (e) {
    console.error("newMessage handler error", e);
  }
});

  };

  const unsubscribeFromMessages = () => {
    if (socket) socket.off("newMessage");
  };

  useEffect(() => {
    subscribeToMessages();
    return () => unsubscribeFromMessages();
  }, [socket, selectedUser]);

  const value = {
    messages,
    users,
    selectedUser,
    getUsers,
    getMessages,
    sendMessage,
    setSelectedUser,
    unseenMessages,
    setUnseenMessages,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};
